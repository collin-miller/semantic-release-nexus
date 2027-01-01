# semantic-release-nexus

[![Release](https://github.com/collin-miller/semanic-release-nexus/actions/workflows/publish.yaml/badge.svg)](https://github.com/collin-miller/semanic-release-nexus/actions/workflows/publish.yaml) [![semantic-release](https://img.shields.io/badge/semantic-release-e10079.svg?logo=semantic-release)](https://github.com/semantic-release/semantic-release)

Semantic Release Nexus Plugin

## Description

This project is a plugin for the [Semantic Release](https://semantic-release.gitbook.io/semantic-release/) framework which will allow you to publish an arbitrary file type to a raw Nexus repository. This is great for pushing binaries, tars, zips, etc. to your Nexus instance for usage throughout your environment.

## Install

```bash
pnpm add -D semantic-release-nexus
# or, with Yarn Classic:
yarn add semantic-release-nexus --dev
```

## Maintainer workflow

Use Node.js 22 or 24 and the pnpm version pinned in `package.json`.

```bash
pnpm install --frozen-lockfile
pnpm test
pnpm run build
```

`pnpm install` enables the versioned Git hooks in local clones. CI and production installs skip hook setup. Set `HUSKY=0` to opt out, or use `pnpm run commit` for the interactive commit prompt.

The release workflow builds `dist/` and uses the locked `semantic-release` and `npm` CLIs to publish via GitHub Actions trusted publishing. The direct `npm` dev dependency makes the CLI available to `@semantic-release/npm` without relying on hoisting.

### Nexus integration test

With Docker running and Docker Compose supporting `up --wait --wait-timeout`, run:

```sh
pnpm test:integration
```

The first run builds a local image from checksum-verified [Nexus Repository Core](https://github.com/sonatype/nexus-public) 3.98.1-01 artifacts on Maven Central. It can take a few minutes. This uses the open-source Core distribution, not Community Edition. Core is no longer maintained; use this image only for isolated tests.

The runner starts Nexus on a random loopback port and provisions a hosted `raw` repository. Tests call the plugin’s `verifyConditions` and `publish` hooks, then download artifacts to check their paths and contents. They also check redeployment and confirm that invalid credentials and invalid asset selections leave no files behind.

The runner removes the container and test data even if a test fails. Docker keeps the image for reuse. CI runs the same command in a separate job; `pnpm test` does not require Docker.

## Usage

```json
{
    "branches": ["main"],
    "plugins": [
        "@semantic-release/commit-analyzer",
        "@semantic-release/release-notes-generator",
        [
            "semantic-release-nexus",
            {
                "nexusHost": "https://some-host.yourdomain.com",
                "nexusPath": "your-super-cool-project",
                "assets": [
                    {
                        "path": "dist/your-super-cool-project-*-darwin.tar.gz"
                    },
                    {
                        "path": "dist/your-super-cool-project-*-linux.tar.gz"
                    },
                    {
                        "path": "dist/your-super-cool-project-*-windows.zip"
                    }
                ]
            }
        ]
    ]
}
```

## Configuration

Authentication is not required but basic auth is supported via environment variables. You may set `NEXUS_USER` and `NEXUS_PASSWORD` (alternatively replacing `NX` for `NEXUS`) environment variables for basic auth.

### Environment Variables

| Variable                       | Description                                              |
| ------------------------------ | -------------------------------------------------------- |
| `NEXUS_USER`/`NX_USER`         | The Username of the service account used for basic auth. |
| `NEXUS_PASSWORD`/`NX_PASSWORD` | The Password of the service account used for basic auth. |
| `NEXUS_HOST`/`NX_HOST`         | The hostname or CNAME of the Nexus instance.             |
| `NEXUS_PATH`/`NX_PATH`         | The Path/Directory/Group to host your assets.            |

### Proxy configuration

Uploads use Axios's proxy environment settings. In addition to `HTTP_PROXY` and `HTTPS_PROXY`, Axios can select `ALL_PROXY` or npm proxy settings (`npm_config_http_proxy`, `npm_config_https_proxy`, or `npm_config_proxy`), so an upload that previously connected directly may now use a proxy. Only HTTP and HTTPS proxies are supported. If Axios selects a SOCKS proxy, the upload fails rather than connecting directly. Configure an approved HTTP(S) proxy, or, if your network policy permits a direct connection, explicitly list the Nexus hostname in `NO_PROXY` (or `npm_config_no_proxy` if set).

### Options

| Option      | Description                                                        | Default                                         |
| ----------- | ------------------------------------------------------------------ | ----------------------------------------------- |
| `nexusHost` | The URL of the Nexus Host.                                         | `NX_HOST` or `NEXUS_HOST` environment variable. |
| `nexusPath` | The group or path prefix to host the packages in Nexus.            | `NX_PATH` or `NEXUS_PATH` environment variable. |
| `assets`    | An array of files to upload to the release. See [assets](#assets). | -                                               |

#### assets

Provide an array of objects. Each `path` must match exactly one file. If any path matches no files or multiple files, the plugin rejects the entire batch before starting any uploads.

| Property | Description                                                                                              | Default                              |
| -------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| `path`   | **Required.** A [glob](https://github.com/isaacs/node-glob#glob-primer) to identify the files to upload. | -                                    |
| `name`   | The filename to store in Nexus.                                                                          | File name extracted from the `path`. |
