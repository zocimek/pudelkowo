import type { Page } from '@playwright/test'

export const catalog = 'http://127.0.0.1:4182/pudelkowo/catalog/'
export const app = 'http://127.0.0.1:4181/pudelkowo/app/'
export const exercise = app + '#/exercise/mineral-label'

export async function observeDeployment(page: Page, base: string) {
  const failures: string[] = []
  await page.route(/^https?:/, async (route) => {
    const url = route.request().url()
    if (url.startsWith(base)) return route.continue()
    failures.push('Outside deployment: ' + url)
    await route.abort()
  })
  page.on('response', (response) => {
    if (response.status() >= 400)
      failures.push(response.status() + ' ' + response.url())
  })
  page.on('pageerror', (error) => failures.push(error.message))
  return failures
}
