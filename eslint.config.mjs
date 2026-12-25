import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    'src/generated/**',
    // Test output
    'coverage/**',
    '.v8-coverage/**',
    'playwright-report/**',
    'test-results/**',
    // Local git worktrees live here, each with its own copy of the code
    '.claude/**',
  ]),
])
