import { execFile, execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { promisify } from 'node:util';

const project = `nexus-test-${randomUUID()}`;
const docker = promisify(execFile);
const controller = new AbortController();
const { signal } = controller;
for (const event of ['SIGINT', 'SIGTERM']) {
    process.once(event, () => controller.abort());
}

async function compose(...args) {
    const options = args[0] === 'down' ? {} : { signal };
    const { stdout } = await docker('docker', ['compose', '-f', 'compose.yaml', '-p', project, ...args], options);
    return stdout.trim();
}

try {
    console.log('Starting Nexus and waiting for writable storage...');
    await compose('up', '-d', '--wait', '--wait-timeout', '300');
    const url = `http://${await compose('port', 'nexus', '8081')}`;
    const password = await compose('exec', '-T', 'nexus', 'cat', '/opt/sonatype-work/nexus3/admin.password');
    const response = await fetch(`${url}/service/rest/v1/repositories/raw/hosted`, {
        method: 'POST',
        signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
        headers: {
            Authorization: `Basic ${Buffer.from(`admin:${password}`).toString('base64')}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            name: 'raw',
            online: true,
            storage: { blobStoreName: 'default', strictContentTypeValidation: true, writePolicy: 'ALLOW' },
        }),
    });
    if (!response.ok) throw new Error(`Creating raw repository failed (${response.status}): ${await response.text()}`);

    execFileSync('jest', ['--config', 'jest.integration.config.js', '--runInBand'], {
        stdio: 'inherit',
        env: { ...process.env, TEST_NEXUS_URL: url, TEST_NEXUS_PASSWORD: password },
    });
} finally {
    await compose('down', '-v');
}
