import { test, expect, type Locator } from '@playwright/test'
import { contrast } from './contrast'
import { catalog } from './deployment'

const comparisonStory =
  catalog +
  'iframe.html?id=product-memorybox--comparison&viewMode=story&globals='

async function physicalFaces(box: Locator) {
  return box.evaluate((node) => {
    const top = node.querySelector('[data-box-top]')!
    const front = node.querySelector('[data-box-front]')!
    const side = node.querySelector('[data-box-side]')!
    const value = node.querySelector('strong')!
    const ctx = document.createElement('canvas').getContext('2d')!
    function rgb(paint: string) {
      ctx.clearRect(0, 0, 1, 1)
      ctx.fillStyle = paint
      ctx.fillRect(0, 0, 1, 1)
      const pixel = [...ctx.getImageData(0, 0, 1, 1).data]
      if (pixel.pop() !== 255)
        throw new Error('Memory face paint must be opaque')
      return pixel
    }
    function bounds(el: Element) {
      return el.getBoundingClientRect().toJSON() as DOMRect
    }
    function face(el: Element) {
      const css = getComputedStyle(el)
      return {
        bounds: bounds(el),
        fill: rgb(css.fill),
        edge: rgb(css.stroke),
        width: css.strokeWidth,
      }
    }
    return {
      top: face(top),
      front: face(front),
      side: face(side),
      text: rgb(getComputedStyle(value).color),
      paintedText: bounds(value),
      textSurface: rgb(getComputedStyle(value).backgroundColor),
    }
  })
}

for (const theme of ['light', 'dark']) {
  for (const width of [320, 768]) {
    test(
      'matched box states in ' + theme + ' at ' + width,
      async ({ page }, testInfo) => {
        await page.setViewportSize({ width, height: width === 320 ? 568 : 900 })
        await page.goto(comparisonStory + 'locale:pl;theme:' + theme)
        const comparison = page.getByRole('main')
        await expect(comparison.getByText('-999999')).toHaveCount(2)
        await page.evaluate(() => document.fonts.ready)
        for (const section of await comparison.getByRole('region').all()) {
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
        const flat = comparison.locator('[data-appearance="flat"] [data-box]')
        for (const box of await flat.all()) {
          await expect(box.locator('svg')).toBeHidden()
          await expect(box).toHaveCSS('border-bottom-width', '1px')
        }
        const physical = comparison.locator(
          '[data-appearance="physical"] [data-box]',
        )
        for (const box of await physical.all()) {
          const { front, top, side, text, textSurface, paintedText } =
            await physicalFaces(box)
          expect(top.bounds.top).toBeLessThan(front.bounds.top)
          expect(side.bounds.right).toBeGreaterThan(front.bounds.right)
          for (const face of [front, top, side]) {
            expect(face.bounds.width).toBeGreaterThan(0)
            expect(face.bounds.height).toBeGreaterThan(0)
            expect(contrast(face.edge, face.fill)).toBeGreaterThanOrEqual(3)
          }
          expect(side.fill).not.toEqual(front.fill)
          expect(textSurface).toEqual(front.fill)
          expect(paintedText.left).toBeGreaterThan(front.bounds.left)
          expect(paintedText.right).toBeLessThan(front.bounds.right)
          expect(contrast(text, front.fill)).toBeGreaterThanOrEqual(4.5)
          const letter = await box.getAttribute('data-box')
          expect(front.width).toBe(
            letter === 'A' || letter === 'D' ? '3px' : '1px',
          )
        }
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
      'matched box grids reflow with text size in ' + theme + ' ' + locale,
      async ({ page }, testInfo) => {
        await page.setViewportSize({ width: 320, height: 568 })
        await page.goto(
          comparisonStory + 'locale:' + locale + ';theme:' + theme,
        )
        const grids = page.getByRole('region')
        await expect(grids).toHaveCount(2)
        await page.evaluate(() => document.fonts.ready)
        for (const scale of [1, 2]) {
          if (scale === 2)
            await page.addStyleTag({ content: 'html {font-size:200%}' })
          for (const grid of await grids.all()) {
            await expect(grid.getByRole('term').first()).toHaveText(
              locale === 'pl' ? 'Pudełko A' : 'Box A',
            )
            const appearance = await grid.getAttribute('data-appearance')
            const physical = appearance === 'physical'
            const panels = grid.locator(
              physical ? '[data-box-front]' : '[data-box]',
            )
            const boxes = await panels.evaluateAll((nodes) =>
              nodes.map((node) => {
                const r = node.getBoundingClientRect()
                return [r.x, r.y]
              }),
            )
            expect(new Set(boxes.map((p) => p[0])).size).toBe(
              scale === 1 ? 2 : 1,
            )
            expect(new Set(boxes.map((p) => p[1])).size).toBe(
              scale === 1 ? 2 : 4,
            )
            const number = grid.getByText('-999999', { exact: true })
            await expect(number).toHaveCSS(
              'font-size',
              scale === 1 ? '24px' : '48px',
            )
            const metrics = await number.evaluate((node, physical) => {
              const range = document.createRange()
              range.selectNodeContents(node)
              const text = range.getBoundingClientRect()
              const cell = node.closest('[data-box]')!
              const face = (
                physical ? cell.querySelector('[data-box-front]')! : cell
              ).getBoundingClientRect()
              return {
                fits:
                  text.left >= face.left &&
                  text.right <= face.right &&
                  text.top >= face.top &&
                  text.bottom <= face.bottom,
                text: text.toJSON(),
                face: face.toJSON(),
                lines: range.getClientRects().length,
                width: text.width,
                available: face.width,
              }
            }, physical)
            expect(metrics.fits, JSON.stringify(metrics)).toBe(true)
            expect(metrics.lines).toBe(1)
            await testInfo.attach('value-metrics-' + appearance + '-' + scale, {
              body: JSON.stringify(metrics),
              contentType: 'application/json',
            })
          }
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
          ).toBe(320)
        }
      },
    )
  }
