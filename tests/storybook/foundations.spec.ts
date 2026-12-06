import { expect, test } from '@playwright/test'
import { app, observeDeployment } from './deployment'

const catalog = 'http://127.0.0.1:4182/pudelkowo/catalog/'
function story(name: string, theme: string) {
  return (
    catalog +
    'iframe.html?' +
    new URLSearchParams({
      id: 'foundations-' + name + '--specimen',
      viewMode: 'story',
      globals: 'theme:' + theme + ';locale:pl',
    })
  )
}
// Independently transcribed from the owner-approved contrast contract.
const backgrounds = {
  'surface-canvas': ['faf7ef', '141b2a'],
  'surface-panel': ['fffefa', '202a3a'],
  'box-a': ['e1e8fa', '303f61'],
  'box-b': ['d7e9f4', '294352'],
  'box-c': ['e8e0f3', '413854'],
  'box-d': ['e2e5eb', '384150'],
  'action-primary': ['005e66', '83dce1'],
} as const
const surfaces = ['surface-canvas', 'surface-panel'] as const
const boxes = ['box-a', 'box-b', 'box-c', 'box-d'] as const
const pairs = [
  ['text-primary', '233750', 'f3f2eb', [...surfaces, ...boxes], 4.5],
  ['text-secondary', '47576b', 'c2cbd8', surfaces, 4.5],
  ['action-primary', '005e66', '83dce1', surfaces, 3],
  ['text-on-action', 'ffffff', '102c30', ['action-primary'], 4.5],
  ['border-control', '617084', 'a8b5c7', [...surfaces, ...boxes], 3],
  ['focus-ring', '964509', 'ffc17d', surfaces, 3],
  ['feedback-success', '176044', '88dcaa', ['surface-panel'], 4.5],
  ['feedback-warning', '785000', 'ffd074', ['surface-panel'], 4.5],
  ['feedback-error', '982f38', 'ffa1a6', ['surface-panel'], 4.5],
  ['execution-executed', '47576b', 'c2cbd8', ['surface-panel'], 4.5],
  ['execution-next', '005e66', '83dce1', ['surface-panel'], 4.5],
] as const
function channels(hex: string) {
  return hex.match(/../g)!.map((x) => parseInt(x, 16))
}
function luminance(bytes: number[]) {
  return bytes.reduce(
    (sum, c, i) =>
      sum +
      [0.2126, 0.7152, 0.0722][i]! *
        (c / 255 <= 0.04045
          ? c / 255 / 12.92
          : ((c / 255 + 0.055) / 1.055) ** 2.4),
    0,
  )
}
for (const theme of ['light', 'dark'] as const) {
  test('rendered contrast contract in ' + theme, async ({ page }) => {
    const failures = await observeDeployment(page, catalog)
    await page.goto(story('surfaces-and-roles', theme))
    for (const [role, light, dark, targets, min] of pairs) {
      for (const bg of targets) {
        const surface = page
          .locator('[data-surface="' + bg + '"]')
          .filter({ has: page.locator('[data-role="' + role + '"]') })
        const fgColor = channels(theme === 'light' ? light : dark)
        const bgColor = channels(backgrounds[bg][theme === 'light' ? 0 : 1])
        await expect(surface).toHaveCSS(
          'background-color',
          'rgb(' + bgColor.join(', ') + ')',
        )
        await expect(surface.locator('dd')).toHaveCSS(
          min === 3 ? 'border-inline-start-color' : 'color',
          'rgb(' + fgColor.join(', ') + ')',
        )
        const [low, high] = [luminance(fgColor), luminance(bgColor)].sort(
          (a, b) => a - b,
        )
        expect((high! + 0.05) / (low! + 0.05)).toBeGreaterThanOrEqual(min)
      }
    }
    expect(failures).toEqual([])
  })
}
for (const fonts of ['local', 'blocked']) {
  for (const [width, height] of [
    [320, 568],
    [768, 900],
    [1440, 900],
  ] as const) {
    test(
      fonts + ' typography and layout at ' + width,
      async ({ page }, testInfo) => {
        const failures = await observeDeployment(page, catalog)
        const responses = new Set<string>()
        page.on('response', (r) => {
          if (
            r.url().includes('atkinson-') &&
            r.url().includes('.woff2') &&
            r.ok()
          )
            responses.add(r.url())
        })
        if (fonts === 'blocked')
          await page.route('**/*atkinson-*.woff2', (r) => r.abort())
        await page.setViewportSize({ width, height })
        await page.goto(story('typography', 'dark'))
        await expect(page.locator('.type-specimen pre')).toHaveText(
          '  1  2 \n\n3\n',
          {
            useInnerText: false,
          },
        )
        expect(await page.locator('.type-specimen pre').textContent()).toBe(
          '  1  2 \n\n3\n',
        )
        await expect(page.locator('.type-specimen pre')).toHaveCSS(
          'white-space',
          'pre',
        )
        await expect(page.locator('.type-specimen code')).toContainText(
          '≤ ≥ ≠ √ →',
        )
        for (const [role, size, leading, weight, family] of [
          ['title', 32, 40, 700, 'Next'],
          ['section', 24, 32, 700, 'Next'],
          ['body', 18, 28, 400, 'Next'],
          ['label', 16, 24, 650, 'Next'],
          ['code', 16, 24, 400, 'Mono'],
          ['box-value', 24, 32, 650, 'Mono'],
        ] as const) {
          const el = page.locator('[data-type="' + role + '"]').first()
          await expect(el).toHaveCSS('font-size', size + 'px')
          await expect(el).toHaveCSS('line-height', leading + 'px')
          await expect(el).toHaveCSS('font-weight', String(weight))
          await expect(el).toHaveCSS(
            'font-family',
            new RegExp('Atkinson Hyperlegible ' + family),
          )
        }
        const faces = await page.evaluate(async () => {
          await document.fonts.ready
          return [...document.fonts]
            .filter((f) => f.family.includes('Atkinson'))
            .map((f) => f.status)
        })
        expect(faces).toHaveLength(4)
        if (fonts === 'local') expect(faces).toEqual(Array(4).fill('loaded'))
        else {
          expect(faces).toContain('error')
          expect(
            faces.every(
              (status) => status === 'error' || status === 'unloaded',
            ),
          ).toBe(true)
        }
        if (testInfo.project.name === 'chromium' && width === 320) {
          const session = await page.context().newCDPSession(page)
          await session.send('DOM.enable')
          await session.send('CSS.enable')
          const { root } = await session.send('DOM.getDocument')
          for (const [role, family] of [
            ['body', 'Next'],
            ['code', 'Mono'],
          ]) {
            const { nodeId } = await session.send('DOM.querySelector', {
              nodeId: root.nodeId,
              selector: '[data-type="' + role + '"]',
            })
            const rendered = await session.send('CSS.getPlatformFontsForNode', {
              nodeId,
            })
            const used = rendered.fonts.filter((f) => f.glyphCount > 0)
            expect(
              used.some(
                (f) => f.isCustomFont && f.familyName.includes(family!),
              ),
            ).toBe(fonts === 'local')
            if (role === 'code')
              expect(used.some((f) => !f.isCustomFont)).toBe(true)
          }
          await session.detach()
        }
        expect(responses.size).toBe(fonts === 'local' ? 4 : 0)
        for (const url of responses) expect(url.startsWith(catalog)).toBe(true)
        await expect(page.getByText('-999999', { exact: true })).toHaveCount(2)
        for (const el of await page
          .getByText('-999999', { exact: true })
          .all()) {
          expect(
            await el.evaluate((e) => {
              const r = document.createRange()
              r.selectNodeContents(e)
              return (
                r.getClientRects().length === 1 &&
                r.getBoundingClientRect().right <=
                  e.getBoundingClientRect().right + 1
              )
            }),
          ).toBe(true)
        }
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width)
        if (fonts === 'local' && testInfo.project.name === 'chromium')
          await testInfo.attach('typography-' + width, {
            body: await page.screenshot(),
            contentType: 'image/png',
          })
        await page.goto(story('layout', 'light'))
        await expect(
          page.locator('.learning-activity p.text-text-secondary'),
        ).toHaveCSS('color', 'rgb(71, 87, 107)')
        for (const [selector, gap] of [
          ['learning-activity', 24],
          ['learning-sections', 32],
          ['lab-group', 8],
          ['lab-subgroups', 12],
          ['lab-sections', 16],
          ['lab-regions', 24],
        ] as const) {
          await expect(page.locator('.' + selector).first()).toHaveCSS(
            'gap',
            gap + 'px',
          )
        }
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width)
        expect(failures).toEqual([])
      },
    )
  }
}
test('Step glyph keeps a two CSS pixel stroke at its rendered control size', async ({
  page,
}, testInfo) => {
  await page.goto(story('layout', 'light'))
  const icon = page.locator('.lab-action-label svg')
  await expect(icon).toBeVisible()
  expect(await icon.boundingBox()).toMatchObject({ width: 20, height: 20 })
  const paths = icon.locator('path')
  expect(await paths.count()).toBeGreaterThan(0)
  for (const path of await paths.all()) {
    await expect(path).toHaveCSS('stroke-width', '2px')
    await expect(path).toHaveCSS('vector-effect', 'non-scaling-stroke')
  }
  if (testInfo.project.name === 'chromium')
    await testInfo.attach('step-control-glyph', {
      body: await page.locator('.lab-action-label').screenshot(),
      contentType: 'image/png',
    })
})

test('production loads its local Polish sans face under the nested app path', async ({
  page,
}) => {
  const failures = await observeDeployment(page, app)
  await page.goto(app)
  await expect(page.getByRole('heading', { name: 'Pracownia' })).toBeVisible()
  expect(
    await page.evaluate(async () => {
      await document.fonts.ready
      return [...document.fonts].filter(
        (f) => f.family.includes('Next') && f.status === 'loaded',
      ).length
    }),
  ).toBe(2)
  expect(failures).toEqual([])
})
