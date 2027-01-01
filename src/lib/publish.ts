import AggregateError from 'aggregate-error';
import { Context } from 'semantic-release';
import glob from 'tiny-glob';
import Nexus, { INexusOptions } from './nexus';
import { IPluginAssets, IPluginConfig, resolveOptions } from './plugin';
import { getFilename } from './get-filename';

const resolveAssets = async (assets: IPluginAssets[], context: Context) => {
    const errors: string[] = [];
    const resolved: { filePath: string; artifactName: string }[] = [];
    // tiny-glob shares a cache keyed by relative names across roots. Flush between lookups, not concurrently.
    for (let index = 0; index < assets.length; index += 1) {
        const element = assets[index];
        // eslint-disable-next-line no-await-in-loop
        const files = await glob(element.path, { filesOnly: true, flush: true });
        if (files.length === 0) {
            errors.push(`No asset was found at path ${element.path}`);
        } else if (files.length > 1) {
            errors.push(`Only one file supported per asset declaration. Files found ${files.join(' ')}`);
        } else {
            const [filePath] = files;
            context.logger.log(`Found file ${filePath} from path ${element.path}`);
            resolved.push({ filePath, artifactName: element.name || getFilename(filePath) });
        }
    }
    if (errors.length > 0) throw new AggregateError(errors);
    return resolved;
};

export const publish = async (pluginConfig: IPluginConfig, context: Context) => {
    const { logger } = context;
    const options = resolveOptions(pluginConfig, context);
    const assets = await resolveAssets(options.assets, context);
    const nxOptions = {} as INexusOptions;
    if (options.auth.password && options.auth.username) {
        nxOptions.password = options.auth.password;
        nxOptions.username = options.auth.username;
    }
    const nexusClient = new Nexus(options.nexusHost, nxOptions);

    const promises = assets.map(({ filePath, artifactName }) => {
        logger.log(`Deploying ${filePath} as ${artifactName} to ${options.nexusHost}`);
        return nexusClient.deploy(options.nexusPath, artifactName, filePath);
    });

    await Promise.all(promises).catch((err) => {
        logger.error(err.message);
        throw new AggregateError([err.message]);
    });
};
