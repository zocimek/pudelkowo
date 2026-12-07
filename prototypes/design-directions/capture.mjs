// Comparable A/B screenshots of the learner frame, reached through the UI.
// Usage: npm run storybook, then node prototypes/design-directions/capture.mjs
import { chromium } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const base = process.env.STORYBOOK_URL ?? 'http://127.0.0.1:6006/'
const dir = fileURLToPath(new URL('./.qa/compare/', import.meta.url))
await mkdir(dir, { recursive: true })
const directions = {
  A: 'proposals-a-box-table',
  B: 'proposals-b-programmer-notebook',
}
const theme = process.env.THEME ?? 'light'
const browser = await chromium.launch()
async function open(page, id, scene) {
  await page.goto(
    base +
      'iframe.html?viewMode=story&id=' +
      id +
      '--' +
      scene +
      '&globals=locale:pl;theme:' +
      theme,
  )
  await page.waitForSelector('.dd')
  await page.waitForTimeout(2500)
}
const button = (page, name) =>
  page.getByRole('button', { name, exact: true }).first()
async function shot(page, name, grey = false) {
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: dir + name + '.png' })
  if (grey) {
    await page.addStyleTag({ content: 'html{filter:grayscale(1)}' })
    await page.screenshot({ path: dir + name + '-grey.png' })
  }
}
try {
  for (const [key, id] of Object.entries(directions)) {
    for (const [width, height] of [
      [390, 844],
      [320, 568],
    ]) {
      const page = await browser.newPage({
        viewport: { width, height },
        hasTouch: true,
        isMobile: true,
      })
      // Before the first click.
      await open(page, id, 'workshop-editing')
      await shot(page, `${width}-workshop-before-${key}`, width === 390)
      // After Zwiększ B o 7, then one more step prints 9.
      await open(page, id, 'workshop-after-step')
      await shot(page, `${width}-workshop-after-step2-${key}`, width === 390)
      await button(page, 'Krok').click()
      await shot(page, `${width}-workshop-printed-${key}`)
      // Editing a number with a finger: tap the number of line 2.
      await open(page, id, 'workshop-editing')
      await page.getByRole('button', { name: 'Liczba, linia 2: 7' }).tap()
      await shot(page, `${width}-workshop-number-${key}`)
      // Adding an instruction on a phone.
      await open(page, id, 'workshop-editing')
      await page.locator('.dd-add').click()
      await page.locator('.dd-palette').scrollIntoViewIfNeeded()
      await page.screenshot({ path: dir + `${width}-workshop-add-${key}.png` })
      await open(page, id, 'home')
      await shot(page, `${width}-home-before-${key}`)
      await button(page, 'Wykonaj krok').click()
      await shot(page, `${width}-home-after-${key}`)
      await page.close()
    }
    const desk = await browser.newPage({
      viewport: { width: 1440, height: 900 },
    })
    await open(desk, id, 'workshop-after-step')
    await desk.locator('.dd-number').nth(1).click()
    await shot(desk, `1440-workshop-${key}`)
    await open(desk, id, 'home')
    await shot(desk, `1440-home-${key}`)
    await open(desk, id, 'palette')
    await desk.screenshot({
      path: dir + `1440-palette-${key}.png`,
      fullPage: true,
    })
    await desk.close()
  }
} finally {
  await browser.close()
}
console.log('Saved comparison screenshots to ' + dir)
