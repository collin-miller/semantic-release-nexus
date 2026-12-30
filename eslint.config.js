const { fixupConfigRules } = require('@eslint/compat');
const { FlatCompat } = require('@eslint/eslintrc');
const { defineConfig, globalIgnores } = require('eslint/config');

const compat = new FlatCompat({ baseDirectory: __dirname });

module.exports = defineConfig(globalIgnores(['.github/**', 'dist/**']), {
    files: ['src/**/*.ts'],
    extends: [
        // Preserve the TypeScript resolver's priority over Airbnb's Node resolver.
        { settings: { 'import/resolver': { typescript: {} } } },
        // Keep Airbnb's legacy preset and adapt its plugins to ESLint 10's rule API.
        ...fixupConfigRules(
            compat.config({
                env: {
                    browser: false,
                    es6: true,
                },
                extends: ['airbnb-base', 'eslint-config-prettier', 'plugin:prettier/recommended'],
                parser: '@typescript-eslint/parser',
                parserOptions: {
                    ecmaVersion: 12,
                    sourceType: 'module',
                },
                plugins: ['@typescript-eslint'],
            }),
        ),
    ],
    linterOptions: { reportUnusedDisableDirectives: 'off' },
    rules: {
        'import/prefer-default-export': 'off',
        // Use the TypeScript-aware rules instead of their core counterparts.
        'no-shadow': 'off',
        '@typescript-eslint/no-shadow': ['error', { hoist: 'functions' }],
        'no-unused-vars': 'off',
        '@typescript-eslint/no-unused-vars': ['error', { caughtErrors: 'none' }],
        'import/no-extraneous-dependencies': ['error', { devDependencies: true }],
        'import/extensions': [
            'error',
            'ignorePackages',
            {
                js: 'never',
                jsx: 'never',
                ts: 'never',
                tsx: 'never',
            },
        ],
        // Keep the original behavior where core rule defaults have changed.
        'class-methods-use-this': ['error', { enforceForClassFields: false }],
        'no-constant-condition': ['warn', { checkLoops: 'all' }],
        'no-inner-declarations': ['error', 'functions', { blockScopedFunctions: 'disallow' }],
        'no-shadow-restricted-names': ['error', { reportGlobalThis: false }],
        'no-useless-computed-key': ['error', { enforceForClassMembers: false }],
    },
});
