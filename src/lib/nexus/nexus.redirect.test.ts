import { describe, expect, it } from '@jest/globals';
import { once } from 'events';
import { createServer, RequestListener, Server } from 'http';
import { AddressInfo } from 'net';
import path from 'path';
import Nexus from './nexus';

async function listenOnLoopback(server: Server): Promise<string> {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

describe('Nexus upload redirects', () => {
    const explicitCredentials = { username: 'user', password: 'password' };
    const explicitAuthorization = 'Basic dXNlcjpwYXNzd29yZA==';
    const urlAuthorization = `Basic ${Buffer.from('url-user:p@ssword').toString('base64')}`;
    const uploadPath = '/service/rest/v1/components?repository=raw';
    const redirectedPath = '/upload';

    it.each([
        ['keeps explicit auth on a same-origin redirect', explicitCredentials, false, false, explicitAuthorization],
        ['keeps URL auth on a same-origin redirect', undefined, true, false, urlAuthorization],
        ['prefers explicit auth over URL auth', explicitCredentials, true, false, explicitAuthorization],
        [
            'omits explicit auth when the redirect changes ports',
            explicitCredentials,
            false,
            true,
            explicitAuthorization,
        ],
        ['omits URL auth when the redirect changes ports', undefined, true, true, urlAuthorization],
    ])('%s', async (_description, options, useUrlAuth, differentPort, expectedAuthorization) => {
        const requests: { url?: string; method?: string; authorization?: string; body: string }[] = [];
        let location = redirectedPath;
        const receiveUpload: RequestListener = (request, response) => {
            const chunks: Buffer[] = [];
            request.on('data', (chunk) => chunks.push(chunk));
            request.on('end', () => {
                requests.push({
                    url: request.url,
                    method: request.method,
                    authorization: request.headers.authorization,
                    body: Buffer.concat(chunks).toString(),
                });
                if (request.url === uploadPath) {
                    response.writeHead(307, { location });
                } else {
                    response.writeHead(204);
                }
                response.end();
            });
        };
        const server = createServer(receiveUpload);
        const destination = differentPort ? createServer(receiveUpload) : undefined;
        const previousNoProxy = process.env.npm_config_no_proxy;
        process.env.npm_config_no_proxy = '127.0.0.1';
        try {
            const origin = await listenOnLoopback(server);
            if (destination) {
                location = `${await listenOnLoopback(destination)}${redirectedPath}`;
            }
            const host = useUrlAuth ? origin.replace('://', '://url-user:p%40ssword@') : origin;
            const nexus = new Nexus(host, options);
            await nexus.deploy('releases', 'package.json', path.resolve(__dirname, '../../../package.json'));

            expect(requests).toEqual([
                { url: uploadPath, method: 'POST', authorization: expectedAuthorization, body: expect.any(String) },
                {
                    url: redirectedPath,
                    method: 'POST',
                    authorization: differentPort ? undefined : expectedAuthorization,
                    body: requests[0]?.body,
                },
            ]);
            expect(requests[1].body).toContain('name="raw.asset1"; filename="package.json"');
        } finally {
            server.close();
            destination?.close();
            if (previousNoProxy === undefined) {
                delete process.env.npm_config_no_proxy;
            } else {
                process.env.npm_config_no_proxy = previousNoProxy;
            }
        }
    });
});
