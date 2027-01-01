module.exports = {
    testEnvironment: 'node',
    transform: { '\\.[jt]sx?$': 'babel-jest' },
    testMatch: ['<rootDir>/test/integration/**/*.integration.ts'],
    testTimeout: 30000,
};
