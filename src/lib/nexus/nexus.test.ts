import axios from 'axios';
import { afterEach, beforeEach, describe, expect, jest, it } from '@jest/globals';
import fs from 'fs';
import Nexus from './nexus';
import { INexusOptions } from './nexus.options';

jest.mock('axios');

describe('Nexus Client', () => {
    it('should instantiate with default values', () => {
        const nx = new Nexus();
        expect(nx.host).toEqual('localhost');
        expect(nx.options).toMatchSnapshot();
    });

    it('should work with override values', () => {
        const nx = new Nexus('some-host', {
            retryStrategy: (number) => {
                return number;
            },
        } as INexusOptions);
        expect(nx.host).toEqual('some-host');
        expect(nx.options.retryStrategy?.(1)).toEqual(1);
        expect(nx.options).toMatchSnapshot();
    });

    it('should return correct retry strategy', () => {
        const nx = new Nexus();
        expect(nx.options.retryStrategy?.(2)).toEqual(100);
    });
    describe('upload to nexus', () => {
        const mockedAxios = axios as jest.Mocked<typeof axios>;
        beforeEach(() => {
            mockedAxios.post.mockReturnValue(Promise.resolve({ success: true }));
        });

        afterEach(() => {
            jest.restoreAllMocks();
            jest.clearAllMocks();
        });
        it('should upload', async () => {
            const fsMock = jest.spyOn(fs, 'createReadStream');
            const postMock = jest.spyOn(axios, 'post').mockImplementation(() => Promise.resolve({ data: {} }));

            const nx = new Nexus();
            await nx.deploy('some-repo', 'some-artifact-name', '/some/path/to/artifact.zip');

            expect(fsMock).toHaveBeenCalledWith('/some/path/to/artifact.zip');
            expect(postMock).toHaveBeenCalledWith(
                'localhost/service/rest/v1/components?repository=raw',
                expect.any(Object),
                expect.objectContaining({
                    headers: {
                        'content-type': expect.stringMatching(/^multipart\/form-data; boundary=\S+$/),
                    },
                }),
            );
        });
        it('should upload w/ auth', async () => {
            const fsMock = jest.spyOn(fs, 'createReadStream');
            const postMock = jest.spyOn(axios, 'post').mockImplementation(() => Promise.resolve({ data: {} }));

            const nx = new Nexus('http://url-user:url-password@localhost', {
                username: 'some-user',
                password: 'some-password',
            });
            await nx.deploy('some-repo', 'some-artifact-name', '/some/path/to/artifact.zip');

            expect(fsMock).toHaveBeenCalledWith('/some/path/to/artifact.zip');

            expect(postMock).toHaveBeenCalledWith(
                'http://localhost/service/rest/v1/components?repository=raw',
                expect.any(Object),
                expect.objectContaining({
                    headers: {
                        'content-type': expect.stringMatching(/^multipart\/form-data; boundary=\S+$/),
                        Authorization: 'Basic c29tZS11c2VyOnNvbWUtcGFzc3dvcmQ=',
                    },
                }),
            );
        });
        it('should catch error and raise', async () => {
            const postMock = jest
                .spyOn(axios, 'post')
                .mockImplementation(() => Promise.reject(new Error('Some strange error')));
            const nx = new Nexus();
            await expect(nx.deploy('some-repo', 'some-artifact-name', '/some/path/to/artifact.zip')).rejects.toThrow();

            expect(postMock).toHaveBeenCalled();
        });
    });
});
