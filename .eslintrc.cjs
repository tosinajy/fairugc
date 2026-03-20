module.exports = {
  root: true,
  env: {
    browser: true,
    node: true,
    es2021: true
  },
  extends: ['eslint:recommended'],
  parserOptions: {
    ecmaVersion: 'latest',
    sourceType: 'script'
  },
  globals: {
    $: 'readonly',
    TomSelect: 'readonly',
    FairUGC: 'writable'
  },
  ignorePatterns: ['_site/', 'node_modules/'],
  overrides: [
    {
      files: ['tests/**/*.js'],
      env: {
        node: true
      },
      globals: {
        describe: 'readonly',
        it: 'readonly',
        expect: 'readonly'
      }
    }
  ]
};
