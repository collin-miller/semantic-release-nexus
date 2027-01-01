import { afterAll, beforeAll, expect, test } from '@jest/globals';
import axios from 'axios';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { gzipSync } from 'zlib';
import { publish, verifyConditions } from '../../src';

const url = process.env.TEST_NEXUS_URL;
const password = process.env.TEST_NEXUS_PASSWORD;
if (!url || !password) throw new Error('Run pnpm test:integration to start Nexus');

const admin = { username: 'admin', password };
const credentials = { NX_USER: admin.username, NX_PASSWORD: admin.password };
const context = (env: Record<string, string>) => ({ env, logger: { log() {}, error() {} } });
const directory = mkdtempSync(join(tmpdir(), 'nexus-assets-'));
const binary = gzipSync(Buffer.from([0, 1, 127, 128, 254, 255]));
const notes = Buffer.from('release notes\n');
const artifact = { path: join(directory, 'app.gz') };
const readme = { path: join(directory, 'notes.txt') };

beforeAll(() => {
    writeFileSync(artifact.path, binary);
    writeFileSync(readme.path, notes);
});

afterAll(() => rmSync(directory, { recursive: true, force: true }));

// Always inspect the repository as admin, even when the publisher is unauthenticated.
async function download(path: string) {
    return axios.get(`${url}/repository/raw/${path}`, {
        auth: admin,
        responseType: 'arraybuffer',
        validateStatus: (status) => status === 200 || status === 404,
    });
}

async function expectArtifact(path: string, bytes: Buffer) {
    const response = await download(path);
    expect(response.status).toBe(200);
    expect(response.data).toEqual(bytes);
}

test.each(['NX', 'NEXUS'])('publishes using only %s environment settings', async (prefix) => {
    const ctx = context({
        [`${prefix}_HOST`]: url,
        [`${prefix}_PATH`]: `env/${prefix}`,
        [`${prefix}_USER`]: 'admin',
        [`${prefix}_PASSWORD`]: password,
    });
    const config = { assets: [artifact] };
    await verifyConditions(config, ctx);
    await publish(config, ctx);
    await expectArtifact(`env/${prefix}/app.gz`, binary);
});

test('publishes multiple assets under the configured path using a glob and a custom name', async () => {
    const ctx = context({ ...credentials, NX_HOST: 'http://127.0.0.1:1', NX_PATH: 'ignored' });
    const config = {
        nexusHost: url,
        nexusPath: 'releases/v1/linux',
        assets: [{ path: join(directory, '*.gz') }, { ...readme, name: 'release.txt' }],
    };
    await verifyConditions(config, ctx);
    await publish(config, ctx);
    await expectArtifact('releases/v1/linux/app.gz', binary);
    await expectArtifact('releases/v1/linux/release.txt', notes);
    expect((await download('releases/v1/linux/notes.txt')).status).toBe(404);
    expect((await download('ignored/app.gz')).status).toBe(404);
});

test('ignores a directory even when the same name is a file in another glob root', async () => {
    const first = join(directory, 'first');
    const second = join(directory, 'second');
    mkdirSync(join(first, 'two.txt'), { recursive: true });
    mkdirSync(join(second, 'one.txt'), { recursive: true });
    writeFileSync(join(first, 'one.txt'), 'one');
    writeFileSync(join(second, 'two.txt'), 'two');

    const ctx = context(credentials);
    const config = {
        nexusHost: url,
        nexusPath: 'separate-roots',
        assets: [{ path: join(first, '*.txt') }, { path: join(second, '*.txt') }],
    };
    await verifyConditions(config, ctx);
    await publish(config, ctx);
    await expectArtifact('separate-roots/one.txt', Buffer.from('one'));
    await expectArtifact('separate-roots/two.txt', Buffer.from('two'));
});

test('replaces the bytes at the same destination on redeployment', async () => {
    const ctx = context(credentials);
    const path = join(directory, 'latest.txt');
    const config = { nexusHost: url, nexusPath: 'replace', assets: [{ path }] };
    await verifyConditions(config, ctx);
    for (const version of ['v1', 'v2']) {
        writeFileSync(path, version);
        await publish(config, ctx);
        await expectArtifact('replace/latest.txt', Buffer.from(version));
    }
});

test.each([
    ['invalid', { ...credentials, NX_PASSWORD: 'wrong' }],
    ['missing', {}],
] as const)('rejects %s credentials without storing the artifact', async (kind, env) => {
    const ctx = context(env);
    const config = { nexusHost: url, nexusPath: `auth/${kind}`, assets: [artifact] };
    await verifyConditions(config, ctx);
    await expect(publish(config, ctx)).rejects.toThrow(/status code (401|403)/);
    expect((await download(`auth/${kind}/app.gz`)).status).toBe(404);
});

test.each([
    ['missing', '*.zip', 'No asset was found'],
    ['ambiguous', '*.*', 'Only one file supported'],
])('rejects the whole batch before upload when a pattern is %s', async (kind, pattern, message) => {
    const ctx = context(credentials);
    const config = {
        nexusHost: url,
        nexusPath: `invalid/${kind}`,
        assets: [artifact, { path: join(directory, pattern), name: 'other.bin' }],
    };
    await verifyConditions(config, ctx);
    await expect(publish(config, ctx)).rejects.toThrow(message);
    expect((await download(`invalid/${kind}/app.gz`)).status).toBe(404);
    expect((await download(`invalid/${kind}/other.bin`)).status).toBe(404);
});

test('rejects an empty asset list during verification', async () => {
    const config = { nexusHost: url, nexusPath: 'empty', assets: [] };
    await expect(verifyConditions(config, context(credentials))).rejects.toThrow(/must NOT have fewer than 1 items/);
});
