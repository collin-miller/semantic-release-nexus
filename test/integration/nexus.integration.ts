import { expect, test } from '@jest/globals';
import { readFileSync } from 'fs';
import axios from 'axios';
import Nexus from '../../src/lib/nexus';

test('deploys an artifact under the requested directory and filename without changing its bytes', async () => {
    const url = process.env.TEST_NEXUS_URL;
    const password = process.env.TEST_NEXUS_PASSWORD;
    if (!url || !password) throw new Error('Run pnpm test:integration to start Nexus');

    const auth = { username: 'admin', password };
    const client = new Nexus(url, auth);
    await client.deploy('integration', 'artifact.md', 'README.md');

    const response = await axios.get(`${url}/repository/raw/integration/artifact.md`, {
        auth,
        responseType: 'arraybuffer',
    });
    expect(response.status).toBe(200);
    expect(response.data).toEqual(readFileSync('README.md'));
});
