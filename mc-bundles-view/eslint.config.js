process.env.ENABLE_NEW_JSX_TRANSFORM = 'true';

const graphqlPlugin = require('@graphql-eslint/eslint-plugin');
const mcAppConfig = require('@commercetools-frontend/eslint-config-mc-app');

module.exports = [
  {
    ignores: [
      'public/**',
      'dist/**',
      'coverage/**',
      'src/shared/**',
      'cypress/**',
      'cypress.config.ts',
    ],
  },
  ...mcAppConfig,
  {
    files: ['**/*.ctp.graphql'],
    plugins: { '@graphql-eslint': graphqlPlugin },
    languageOptions: {
      parser: graphqlPlugin,
      parserOptions: {
        graphQLConfig: {
          schema: './schemas/ctp.json',
        },
      },
    },
    rules: {
      '@graphql-eslint/known-type-names': 'error',
      '@graphql-eslint/known-argument-names': 'error',
      '@graphql-eslint/known-directives': 'error',
      '@graphql-eslint/scalar-leafs': 'error',
    },
  },
  {
    // The bundled schema snapshot predates the Product Search API (`productsSearch`,
    // `SearchQueryInput`); the Merchant Center's live schema has them, as the Looks app uses.
    files: ['**/search-products.ctp.graphql'],
    rules: {
      '@graphql-eslint/known-type-names': 'off',
      '@graphql-eslint/known-argument-names': 'off',
      '@graphql-eslint/scalar-leafs': 'off',
    },
  },
  {
    files: ['eslint.config.js'],
    rules: { 'import/extensions': 'off' },
  },
];
