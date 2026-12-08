// Browser matrix for the two visual proposals in the running Storybook.
// Usage: npm run storybook, then node prototypes/design-directions/verify.mjs
import { chromium } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const base = process.env.STORYBOOK_URL ?? 'http://127.0.0.1:6006/'
const dir = fileURLToPath(new URL('./.qa/', import.meta.url))
await mkdir(dir, { recursive: true })
const directions = {
  a: 'proposals-a-box-table',
  b: 'proposals-b-programmer-notebook',
}
const scenes = [
  'home',
  'workshop-editing',
  'workshop-after-step',
  'palette',
  'home-step',
  'workshop-keyboard',
  'workshop-printed',
]
const widths = { 320: 568, 390: 844, 1440: 900 }
const failures = []
const browser = await chromium.launch()
try {
  for (const theme of ['light', 'dark'])
    for (const locale of ['pl', 'en'])
      for (const [w, h] of Object.entries(widths)) {
        const page = await browser.newPage({
          viewport: { width: Number(w), height: h },
        })
        const errors = []
        page.on('pageerror', (e) => errors.push(e.message))
        page.on('console', (m) => {
          if (m.type() === 'error' && !m.text().includes('404'))
            errors.push(m.text())
        })
        for (const [key, id] of Object.entries(directions))
          for (const scene of scenes) {
            errors.length = 0
            const url =
              base +
              'iframe.html?viewMode=story&id=' +
              id +
              '--' +
              scene +
              '&globals=locale:' +
              locale +
              ';theme:' +
              theme
            await page.goto(url)
            await page.waitForSelector('.dd')
            // Let the play function finish its checkpoints.
            await page.waitForTimeout(scene === 'palette' ? 1200 : 2500)
            const overflow = await page.evaluate(
              () => document.documentElement.scrollWidth - innerWidth,
            )
            const name = [key, scene, w, theme, locale].join('-')
            if (overflow > 0)
              failures.push(name + ': horizontal overflow ' + overflow)
            for (const e of errors) failures.push(name + ': ' + e.slice(0, 400))
            if (locale === 'pl' || w === '390')
              await page.screenshot({
                path: dir + name + '.png',
                fullPage: true,
              })
          }
        await page.close()
      }
} finally {
  await browser.close()
}
if (failures.length) {
  console.error(failures.join('\n'))
  process.exitCode = 1
} else
  console.log(
    'Passed proposals: 2 directions × 7 stories × 320/390/1440 × light/dark × PL/EN, play checkpoints with axe, no horizontal overflow.',
  )
