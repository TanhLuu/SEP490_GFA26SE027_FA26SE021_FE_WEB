import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

const httpOnlyInApi = ['@/core/api', '@/core/api/httpClient', '@/core/api/serviceRoutes'].map(
  (name) => ({
    name,
    importNames: [
      'apiRequest',
      'apiStream',
      'apiDownload',
      'iamPath',
      'platformTenantPath',
      'billingPath',
      'communityEventPath',
      'b2bPath',
      'insightsPath',
      'notificationPath',
    ],
    message: 'Call the backend through the feature api/ module, not from UI, model or shared code.',
  }),
);

/** Another feature is reached only through its public `@/features/<name>` (index.ts). */
const featureBoundary = {
  group: ['@/features/*/**'],
  message:
    'Import another feature from its index (`@/features/<name>`); inside a feature use relative paths.',
};

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'node_modules'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.strict],
    languageOptions: {
      ecmaVersion: 2022,
      globals: { ...globals.browser },
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      '@typescript-eslint/no-explicit-any': 'error',
      'no-console': ['error', { allow: ['warn', 'error'] }],
    },
  },
  {
    // Architecture: backend endpoints and HTTP calls live only in src/core/api and in each
    // feature's api/ folder. Pages, components, hooks, models, layouts and shared code call those.
    // Features are used only through their index.ts; the app router also imports route modules.
    files: ['src/**/*.{ts,tsx}'],
    // BrandImage only loads image URLs the backend returned (logoUrl, faviconUrl); it builds no endpoint.
    ignores: ['src/core/**', 'src/features/*/api/**', 'src/shared/ui/BrandImage.tsx', 'src/app/**'],
    rules: {
      'no-restricted-imports': ['error', { paths: httpOnlyInApi, patterns: [featureBoundary] }],
    },
  },
  {
    files: [
      'src/core/**/*.{ts,tsx}',
      'src/features/*/api/**/*.{ts,tsx}',
      'src/shared/ui/BrandImage.tsx',
    ],
    rules: { 'no-restricted-imports': ['error', { patterns: [featureBoundary] }] },
  },
  {
    files: ['src/app/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: httpOnlyInApi,
          patterns: [
            {
              ...featureBoundary,
              group: ['@/features/*/**', '!@/features/*/routes', '!@/features/*/eventRoutes'],
            },
          ],
        },
      ],
    },
  },
);
