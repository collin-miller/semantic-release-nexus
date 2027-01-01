module.exports = {
    testEnvironment: 'node',
    modulePathIgnorePatterns: ['<rootDir>/dist/'],
    transform: { '\\.[jt]sx?$': 'babel-jest' },
    testMatch: ['<rootDir>/test/integration/**/*.integration.ts'],
    testTimeout: 30000,
};
