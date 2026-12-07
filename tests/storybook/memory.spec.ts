import { test, expect } from '@playwright/test'
for (const theme of ['light', 'dark']) {
  for (const width of [320, 768]) {
    test(
      'matched box states in ' + theme + ' at ' + width,
      async ({ page }, testInfo) => {
        await page.setViewportSize({ width, height: width === 320 ? 568 : 900 })
        await page.goto(
          'http://127.0.0.1:4182/pudelkowo/catalog/iframe.html?id=product-memorybox--comparison&viewMode=story&globals=locale:pl;theme:' +
            theme,
        )
        const comparison = page.getByRole('main')
        await expect(comparison.getByText('-999999')).toHaveCount(2)
        await page.evaluate(() => document.fonts.ready)
        for (const section of await comparison.locator('section').all()) {
          await expect(section.getByRole('term')).toHaveText([
            'Pudełko A',
            'Pudełko B',
            'Pudełko C',
            'Pudełko D',
          ])
          await expect(section.getByRole('definition')).toHaveText([
            '-999999Poprzednio 0',
            '3',
            '0',
            '12Poprzednio 11',
          ])
          for (const value of await section.locator('strong').all()) {
            expect(
              await value.evaluate(
                (node) => node.scrollWidth <= node.clientWidth,
              ),
            ).toBe(true)
          }
        }
        await expect(
          comparison.locator('[data-appearance="physical"] [data-box]').first(),
        ).toHaveCSS('border-bottom-width', '3px')
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width)
        const name = 'memory-' + theme + '-' + width
        const path = testInfo.outputPath(name + '.png')
        await comparison.screenshot({ path })
        await testInfo.attach(name, { path, contentType: 'image/png' })
      },
    )
  }
}

for (const theme of ['light', 'dark'])
  for (const locale of ['pl', 'en']) {
    test(
      'selected box grid reflows with text size in ' + theme + ' ' + locale,
      async ({ page }, testInfo) => {
        await page.setViewportSize({ width: 320, height: 568 })
        await page.goto(
          'http://127.0.0.1:4182/pudelkowo/catalog/iframe.html?id=product-memorybox--comparison&viewMode=story&globals=locale:' +
            locale +
            ';theme:' +
            theme,
        )
        const grid = page.locator('[data-appearance="physical"] dl')
        await expect(grid.getByRole('term').first()).toHaveText(
          locale === 'pl' ? 'Pudełko A' : 'Box A',
        )
        await page.evaluate(() => document.fonts.ready)
        for (const scale of [1, 2]) {
          if (scale === 2)
            await page.addStyleTag({ content: 'html {font-size:200%}' })
          const boxes = await grid.locator('[data-box]').evaluateAll((nodes) =>
            nodes.map((node) => {
              const r = node.getBoundingClientRect()
              return [r.x, r.y]
            }),
          )
          expect(new Set(boxes.map((p) => p[0])).size).toBe(scale === 1 ? 2 : 1)
          expect(new Set(boxes.map((p) => p[1])).size).toBe(scale === 1 ? 2 : 4)
          const number = grid.getByText('-999999', { exact: true })
          await expect(number).toHaveCSS(
            'font-size',
            scale === 1 ? '24px' : '48px',
          )
          const metrics = await number.evaluate((node) => {
            const range = document.createRange()
            range.selectNodeContents(node)
            const rect = range.getBoundingClientRect()
            const cell = node.getBoundingClientRect()
            return {
              fits: rect.left >= cell.left && rect.right <= cell.right,
              lines: range.getClientRects().length,
              width: rect.width,
              available: cell.width,
            }
          })
          expect(metrics.fits).toBe(true)
          expect(metrics.lines).toBe(1)
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
          ).toBe(320)
          await testInfo.attach('value-metrics-' + scale, {
            body: JSON.stringify(metrics),
            contentType: 'application/json',
          })
        }
      },
    )
  }
