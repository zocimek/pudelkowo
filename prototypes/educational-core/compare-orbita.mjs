import { chromium, expect } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
const evidence = fileURLToPath(new URL('./.qa/', import.meta.url))
const reference = process.env.ORBITA_CATALOG_URL ?? 'http://127.0.0.1:4318/'
await mkdir(evidence, { recursive: true })
const browser = await chromium.launch()
try {
  for (const width of [1440, 320]) {
    const context = await browser.newContext({
      viewport: { width, height: width === 320 ? 568 : 900 },
      colorScheme: 'light',
      reducedMotion: 'reduce',
    })
    const catalog = await context.newPage(),
      prototype = await context.newPage()
    const s = prototype.locator('.screen.is-current')
    const iframe = (id, args = '') =>
      reference +
      'iframe.html?viewMode=story&id=' +
      id +
      '&globals=locale:pl;theme:light' +
      (args ? '&args=' + args : '')
    async function capture(page, side, state) {
      await page.evaluate(async () => {
        await document.fonts.ready
        if (document.activeElement instanceof HTMLElement)
          document.activeElement.blur()
      })
      await page.screenshot({
        path: evidence + side + '-' + state + '-' + width + '.png',
        animations: 'disabled',
      })
    }
    await prototype.addInitScript(() =>
      localStorage.setItem('pudelkowo-theme', 'light'),
    )
    await prototype.goto('http://127.0.0.1:4177/#s06')
    await catalog.goto(iframe('screens-learning--home'))
    for (const p of [prototype, catalog])
      await expect(p.getByText('A = 2', { exact: true }).first()).toBeVisible()
    await capture(catalog, 'catalog', 'home')
    await capture(prototype, 'prototype', 'home')
    await s.getByRole('link', { name: 'Otwórz laboratorium' }).click()
    await catalog.goto(
      iframe('screens-laboratory--build', 'preset:beforeRepair'),
    )
    await expect(catalog.locator('[data-row-selector]')).toHaveCount(4)
    await catalog.locator('[data-labor-input] input').fill('4')
    const lab = catalog.locator('[data-laboratory]')
    for (const [p, scope] of [
      [catalog, lab],
      [prototype, s],
    ]) {
      await expect(scope.locator('[data-row-selector]')).toHaveCount(4)
      await scope.locator('[data-task-instructions] summary').click()
      const editor = scope.locator('[data-labor-anatomy=editor]')
      if (width === 320)
        await editor.evaluate((el) => el.scrollIntoView({ block: 'start' }))
      else await p.evaluate(() => scrollTo(0, 0))
    }
    await capture(catalog, 'catalog', 'build')
    await capture(prototype, 'prototype', 'build')
    for (const [p, scope] of [
      [catalog, lab],
      [prototype, s],
    ]) {
      await scope.getByRole('button', { name: 'Sprawdź', exact: true }).click()
      const item = scope.locator('[data-labor-cases] li').nth(1)
      await expect(item.locator('dd')).toHaveText(['"2"', '6', '4'])
      await expect(scope.locator('[data-view-heading]')).toBeFocused()
    }
    const panels = [
      { page: catalog, scope: lab, side: 'catalog' },
      { page: prototype, scope: s, side: 'prototype' },
    ]
    if (width === 320) {
      // Both documents must be able to scroll the failed case to the same viewport row.
      const limits = await Promise.all(
        panels.map(({ scope }) =>
          scope
            .locator('[data-labor-cases] li')
            .nth(1)
            .evaluate((el) => {
              const root = document.scrollingElement
              return (
                el.getBoundingClientRect().top +
                root.scrollTop -
                (root.scrollHeight - innerHeight)
              )
            }),
        ),
      )
      const offset = Math.ceil(Math.max(32, ...limits))
      for (const { page, scope, side } of panels) {
        const failed = scope.locator('[data-labor-cases] li').nth(1)
        await failed.evaluate((el, y) => {
          window.scrollBy({
            top: el.getBoundingClientRect().top - y,
            behavior: 'instant',
          })
        }, offset)
        await expect(failed).toBeInViewport()
        await expect
          .poll(async () => Math.abs((await failed.boundingBox()).y - offset))
          .toBeLessThan(2)
        await capture(page, side, 'results')
      }
    } else {
      for (const { page, side } of panels) {
        await page.evaluate(() =>
          window.scrollTo({ top: 0, behavior: 'instant' }),
        )
        await capture(page, side, 'results')
      }
    }
    await context.close()
    console.log('Captured home, collapsed editing, failed input 2 at', width)
  }
} finally {
  await browser.close()
}
