import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import type { FullConfig } from '@playwright/test'
import { addCoverageReport } from 'monocart-reporter'
import { CDPClient } from 'monocart-coverage-reports'
import { isServerBundle, SERVER_INSPECTOR_PORT, SERVER_V8_COVERAGE_DIR } from '../playwright.config'

// Collects the Next.js server's coverage (API routes, server components, SSR)
// and adds it to the same report as the browser coverage.
export default async function globalTeardown(config: FullConfig) {
  const client = await CDPClient({ port: SERVER_INSPECTOR_PORT })
  if (!client) {
    throw new Error(`Could not reach the Next.js server inspector on port ${SERVER_INSPECTOR_PORT}`)
  }
  // Flushes the coverage started by NODE_V8_COVERAGE to disk
  const dir = await client.writeCoverage()
  await client.close()

  const coverageDir = dir || SERVER_V8_COVERAGE_DIR
  for (const filename of fs.readdirSync(coverageDir)) {
    const json = JSON.parse(fs.readFileSync(path.join(coverageDir, filename), 'utf8'))
    const coverageList = (json.result as { url: string; source?: string }[]).filter(
      (entry) => entry.url.startsWith('file:') && isServerBundle(entry.url),
    )
    for (const entry of coverageList) {
      entry.source = fs.readFileSync(fileURLToPath(entry.url), 'utf8')
    }
    // There is no test info on teardown; monocart only needs the config
    await addCoverageReport(coverageList, { config } as never)
  }
  // Don't let this run's files leak into the next one
  fs.rmSync(coverageDir, { recursive: true, force: true })
}
