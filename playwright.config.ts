import fs from 'fs'
import path from 'path'
import { defineConfig, devices } from '@playwright/test'

const isCI = !!process.env.CI
const collectCoverage = !!process.env.COVERAGE

// Where the Next.js server process writes its raw V8 coverage (see e2e/global-teardown.ts)
export const SERVER_V8_COVERAGE_DIR = path.resolve(__dirname, '.v8-coverage/server')
export const SERVER_INSPECTOR_PORT = 9229

// Our sources appear in the source maps as "webpack://_N_E/./src/..." (browser) or
// "webpack://playtomic-pc-ui/./src/..." (server). Next.js internals
// ("webpack://_N_E/../../src/client/...") and libraries ("./node_modules/d3-scale/src/...")
// also contain "src/", and monocart normalises them to look alike, so the raw URL
// is the only reliable signal. Ours become "src/..." (merging browser and server
// coverage of the same file); everything else is tagged and dropped by sourceFilter.
const OWN_SOURCE = /\/\.\/(src\/.*)$/
const toRepoPath = (sourcePath: string, info?: { url?: string }) => {
  // Files read from disk (the untested ones listed by `all`) already have a repo path
  if (!info?.url || info.url.startsWith('file:')) return sourcePath
  const match = info.url.match(OWN_SOURCE)
  return match ? match[1] : `external/${sourcePath}`
}

// Browser chunks without a .map (e.g. lazily loaded JSON) can't be traced back to
// src/ and would show up as raw bundles, so they are left out.
const hasSourceMap = (url: string) => {
  // Decode: app/[lng] chunks are requested as app/%5Blng%5D
  const chunk = decodeURIComponent(new URL(url).pathname).replace(/^\/_next\//, '')
  return fs.existsSync(path.join(__dirname, '.next', `${chunk}.map`))
}

// The *_client-reference-manifest.js files are data Next.js generates. They have no source map,
// so sourceFilter never sees them and they would be listed as files of ours.
export const isServerBundle = (url: string) =>
  url.includes('/.next/server/') && !url.endsWith('_client-reference-manifest.js')

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: 2,
  workers: isCI ? 1 : undefined,
  globalTeardown: collectCoverage ? './e2e/global-teardown.ts' : undefined,
  reporter: collectCoverage
    ? [
        ['monocart-reporter', {
          name: 'Playwright Coverage Report',
          outputFile: './coverage/report.html',
          coverage: {
            // Browser chunks served by Next, plus the compiled server bundles
            entryFilter: (entry: { url: string }) =>
              (entry.url.includes('localhost:3000/_next/static/') && hasSourceMap(entry.url)) ||
              isServerBundle(entry.url),
            // Keep only our own code once the source maps are unpacked. Webpack's virtual
            // modules (icon.png routes, CSS, "lazy ... namespace object") are not code we wrote.
            sourceFilter: (sourcePath: string) => /^src\/.+\.tsx?$/.test(sourcePath),
            sourcePath: toRepoPath,
            // List files no test touched too, at 0%, so the total is honest
            all: {
              dir: ['./src'],
              filter: (filePath: string) => /\.(ts|tsx)$/.test(filePath) && !filePath.includes('generated'),
            },
            reports: [
              // Keep the HTML report's scripts inside coverage/ (the default is ../assets)
              ['v8', { assetsPath: './assets' }],
              ['console-details'],
              ['lcov'],
              ['json-summary'],
              ['markdown-details', { color: 'unicode', outputFile: 'coverage-details.md' }],
            ],
            outputDir: './coverage',
          },
        }],
      ]
    : [['html', { open: 'never' }], ['line']],
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: collectCoverage
    ? {
        // Coverage runs against the production build (`npm run test:coverage` builds first):
        // its source maps map back to src/, while the dev server's eval bundles do not.
        // The inspector lets the global teardown ask the server for its V8 coverage.
        command: `node --inspect=${SERVER_INSPECTOR_PORT} node_modules/next/dist/bin/next start`,
        url: 'http://localhost:3000',
        reuseExistingServer: false,
        timeout: 120000,
        env: { NODE_V8_COVERAGE: SERVER_V8_COVERAGE_DIR },
      }
    : {
        command: 'npm run dev',
        url: 'http://localhost:3000',
        reuseExistingServer: !isCI,
        timeout: 120000,
      },
})
