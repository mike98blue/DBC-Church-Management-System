import next from '@next/eslint-plugin-next';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/.next/**',
      '**/next-env.d.ts',
      '**/node_modules/**',
      '**/*.config.js',
    ],
  },
  ...tseslint.configs.recommended,
  {
    plugins: { '@next/next': next },
  },
  ...['admin', 'web'].map((app) => ({
    files: [`apps/${app}/**/*.{js,jsx,ts,tsx}`],
    settings: { next: { rootDir: `${import.meta.dirname}/apps/${app}` } },
    rules: next.configs.recommended.rules,
  })),
  {
    // Nest reads constructor and @Body() classes at runtime, so they must not be type-only imports.
    files: ['apps/api/**/*.ts'],
    languageOptions: {
      parserOptions: { emitDecoratorMetadata: true, experimentalDecorators: true },
    },
  },
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
);
