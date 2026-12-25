import { test as base, expect, type Page } from '@playwright/test'
import { addCoverageReport } from 'monocart-reporter'

// The page is server-rendered, so its buttons and inputs are there before React handles their
// events, and anything a test does in between is lost. The dev server hydrates after the load
// event, so `goto` alone is not enough. React marks the DOM nodes it has taken over; the language
// selector is on every page (and missing from plain assets, which have nothing to wait for).
const waitForHydration = (page: Page) =>
  page.waitForFunction(() => {
    const button = document.querySelector('button[aria-label="Select language"]')
    return !button || Object.keys(button).some((key) => key.startsWith('__reactProps'))
  })

// Extend the base test with coverage collection using automatic fixtures
export const test = base.extend<{ autoTestFixture: string }>({
  page: async ({ page }, provide) => {
    const goto = page.goto.bind(page)
    page.goto = async (...args) => {
      const response = await goto(...args)
      await waitForHydration(page)
      return response
    }
    const reload = page.reload.bind(page)
    page.reload = async (...args) => {
      const response = await reload(...args)
      await waitForHydration(page)
      return response
    }
    await provide(page)
  },
  autoTestFixture: [
    async ({ page }, use, testInfo) => {
      // Coverage API is chromium only
      const isChromium = testInfo.project.name === 'chromium'

      // Start coverage collection
      if (process.env.COVERAGE && isChromium) {
        await page.coverage.startJSCoverage({
          resetOnNavigation: false,
        })
      }

      await use('autoTestFixture')

      // Stop and add coverage to monocart global report
      if (process.env.COVERAGE && isChromium) {
        const jsCoverage = await page.coverage.stopJSCoverage()
        // Use monocart's addCoverageReport API
        await addCoverageReport(jsCoverage, testInfo)
      }
    },
    {
      scope: 'test',
      auto: true,
    },
  ],
})

export { expect }
