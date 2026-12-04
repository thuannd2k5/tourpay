import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import nextVitals from 'eslint-config-next/core-web-vitals';
export default [
  { ignores: ['**/node_modules/**', '**/dist/**', '**/.next/**', '**/generated/**', 'target/**', '.local/**', '.superpowers/**', '**/next-env.d.ts'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...nextVitals.map(config => ({ ...config, files: ['fe/**/*.{ts,tsx,js,mjs}'] })),
  { settings: { next: { rootDir: 'fe/' } } },
  { files: ['**/*.{js,mjs}'], languageOptions: { globals: { process: 'readonly' } } }
];
