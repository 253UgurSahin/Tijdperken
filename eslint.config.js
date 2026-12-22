import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
  { ignores: ['dist/**', 'dist-artifact/**', 'dist-server/**', 'node_modules/**'] },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    languageOptions: { ecmaVersion: 2022, sourceType: 'module', globals: { ...globals.browser } },
    rules: {
      // De spelcode is compact geschreven; lint let vooral op echte fouten.
      'no-empty': 'off',
      'no-cond-assign': 'off',
      'no-sparse-arrays': 'off',
      'no-useless-assignment': 'off',
      'prefer-const': 'warn',
      '@typescript-eslint/no-unused-expressions': 'off',
      '@typescript-eslint/no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }],
    },
  },
  {
    files: ['server/**/*.ts', 'tests/**/*.ts', '*.config.*'],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    // De spelregels draaien ook op de server, dus zonder scherm, geluid of browser. Wat een speler moet zien of
    // horen, melden ze via src/game/signals.ts; wat een speler doet, komt binnen via src/game/commands.
    files: ['src/game/**/*.ts', 'src/world/**/*.ts', 'src/data/**/*.ts', 'src/util/**/*.ts'],
    ignores: ['src/util/dom.ts'],
    languageOptions: { globals: { ...globals.node } },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '(^|/)(ui|render|input|audio)/',
              message: 'Spelregels mogen niets van het scherm, de invoer of het geluid gebruiken.',
            },
            {
              regex: '(core/(settings|profile|tips|errors|sel)|util/dom)$',
              message: 'Dit hoort bij de browser van één speler, niet bij de spelregels.',
            },
          ],
        },
      ],
      'no-restricted-globals': ['error', 'document', 'window', 'localStorage', 'matchMedia'],
    },
  },
);
