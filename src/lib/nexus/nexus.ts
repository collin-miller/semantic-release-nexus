import axios, { AxiosRequestConfig } from 'axios';
import Debug from 'debug';
import FormData from 'form-data';
import fs from 'fs';
import { INexusOptions, DEFAULT_NEXUS_OPTIONS } from './nexus.options';

const debug = Debug('nexus');

export default class Nexus {
    /**
     * options getter
     */
    public get options(): INexusOptions {
        return this.nexusOptions;
    }

    /**
     * options setter
     */
    public set options(options: INexusOptions) {
        this.nexusOptions = Object.assign({} as INexusOptions, DEFAULT_NEXUS_OPTIONS, options);
    }

    /**
     * constructor
     */
    constructor(public host: string = 'localhost', private nexusOptions: INexusOptions = {} as INexusOptions) {
        this.options = nexusOptions;
    }

    /**
     * deploy
     */
    public async deploy(pathPrefix: string, artifactName: string, artifactPath: string): Promise<void> {
        const form = new FormData();

        form.append('raw.directory', pathPrefix);
        form.append('raw.asset1', fs.createReadStream(artifactPath));
        form.append('raw.asset1.filename', `${artifactName}`);

        let endpoint = `${this.host}/service/rest/v1/components?repository=raw`;
        const headers = form.getHeaders();
        const { username, password } = this.options;
        if (username && password) {
            const url = new URL(endpoint);
            if (url.username || url.password) {
                url.username = '';
                url.password = '';
                endpoint = url.href;
            }
            // Axios strips Authorization on origin changes and clears config.auth on every redirect.
            headers.Authorization = `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`;
        }
        const config: AxiosRequestConfig = { headers };
        try {
            await axios.post(endpoint, form, config);
        } catch (error) {
            debug('%o', error);
            throw error;
        }
    }
}
