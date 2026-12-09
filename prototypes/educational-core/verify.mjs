import { chromium, expect } from '@playwright/test'
import { mkdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
const evidence = fileURLToPath(new URL('./.qa/', import.meta.url))
await mkdir(evidence, { recursive: true })
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  page.setDefaultTimeout(4000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const review = page.locator('.review'),
    current = page.locator('.screen.is-current')
  const button = (name) => page.getByRole('button', { name, exact: true })
  const preset = (label) =>
    page.getByLabel('Simulation', { exact: true }).selectOption({ label })
  const field = () => current.getByRole('textbox')
  const shot = (name) => page.screenshot({ path: evidence + name + '.png' })
  await page.goto('http://127.0.0.1:4177/?material=exercises#s01')
  await expect(current.locator('h1')).toBeFocused()
  // Tab order: title search, material filter, then the first material.
  for (let i = 0; i < 3; i++) await page.keyboard.press('Tab')
  await expect(current.getByRole('link').first()).toBeFocused()
  expect(
    await page.evaluate(
      () => getComputedStyle(document.activeElement).outlineStyle,
    ),
  ).toBe('solid')
  await page.keyboard.press('Enter')
  await expect(current).toHaveAttribute('id', 's02')
  await current.getByRole('link', { name: /Ile tac/ }).click()
  async function answer(raw, result) {
    await field().fill(raw)
    await current.locator('form button').click()
    await expect(current.getByRole('status')).toContainText(result)
  }
  await answer('', 'Wpisz')
  await answer('1+6', 'całkowitą')
  await answer('8', 'Spróbuj')
  await review.locator('summary').click()
  await page.locator('select[aria-label="Language"]').selectOption('en')
  await expect(field()).toHaveValue('8')
  await expect(current.getByRole('status')).toHaveText('Try again.')
  await expect(current.getByText('Content in Polish')).toBeVisible()
  await expect(current.getByText(/Policz po trzy/)).toHaveAttribute(
    'lang',
    'pl',
  )
  await current.getByText('Revisit the rules').focus()
  await page.keyboard.press('Space')
  await expect(current.locator('samp')).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(current.locator('summary')).toBeFocused()
  await answer(' +007 ', 'right')
  await current.getByRole('link', { name: 'Choose another question' }).click()
  await current.getByRole('link', { name: /How many counters/ }).click()
  await answer('12', 'right')
  await current.getByRole('link', { name: 'Exercise library' }).click()
  await current.getByRole('link', { name: /How many trays/ }).click()
  await expect(field()).toHaveValue(' +007 ')
  await expect(current.getByRole('status')).toContainText('right')
  await field().fill('9')
  await expect(current.getByRole('status')).toBeEmpty()
  await page.goBack()
  await expect(current).toHaveAttribute('id', 's01')
  await page.goForward()
  await expect(field()).toHaveValue('9')
  await page.reload()
  await expect(field()).toHaveValue('')
  await expect(
    current.getByRole('textbox', { name: 'Your answer' }),
  ).toBeVisible()
  await review.locator('summary').click()
  await page.locator('select[aria-label="Language"]').selectOption('pl')
  await preset('Direct inverse')
  await preset('Full scenario')
  await button('← Back').click()
  await expect(current.getByText('Przypomnij sobie zasady')).toBeVisible()
  await preset('Exact code')
  await answer('7', 'trzy cyfry')
  await answer('008', 'Spróbuj')
  await answer('007 ', 'pozycji 4')
  await answer('007', 'Dobrze')
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 900 })
    for (const lang of ['pl', 'en'])
      for (const theme of ['light', 'dark']) {
        await page.locator('select[aria-label="Language"]').selectOption(lang)
        await page.locator('select[aria-label="Theme"]').selectOption(theme)
        for (const [label, id] of [
          ['Populated library', 's01'],
          ['Empty library', 's01'],
          ['Full scenario', 's02'],
          ['Minimal scenario', 's02'],
          ['Direct inverse', 's03'],
          ['Shared standalone', 's03'],
          ['Exact code', 's03'],
          ['Missing link', 's04'],
        ]) {
          await preset(label)
          await expect(current).toHaveAttribute('id', id)
          const heading = current.locator('h1')
          await expect(heading).toBeFocused()
          if (label === 'Minimal scenario')
            await expect(current.locator('samp')).toHaveCount(0)
          if (label === 'Empty library')
            await expect(current.locator('li a')).toHaveCount(0)
          if (label === 'Missing link') {
            await current.getByRole('link').first().click()
            await expect(current).toHaveAttribute('id', 's01')
          }
          expect(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          ).toBeTruthy()
        }
      }
  }
  await preset('Exact code')
  await answer('008', 'Try again.')
  await shot('checked-dark')
  await page.setViewportSize({ width: 320, height: 568 })
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy()
  await page.evaluate(() => (document.documentElement.style.fontSize = ''))
  await page.locator('select[aria-label="Theme"]').selectOption('light')
  await page.locator('select[aria-label="Language"]').selectOption('pl')
  await preset('Populated library')
  await review.locator('summary').click()
  await shot('library-mobile')
  await page.setViewportSize({ width: 1440, height: 900 })
  await review.locator('summary').click()
  await button('Presentation').click()
  await expect(page.locator('.screen:visible')).toHaveCount(20)
  for (const id of ['s04', 's03', 's02', 's01']) {
    await page.locator('.screen-nav a[href="#' + id + '"]').click()
    await expect(current).toHaveAttribute('id', id)
  }
  await button('Presentation').click()
  await expect(page.locator('.screen:visible')).toHaveCount(1)
  await button('Show hotspots').click()
  expect(
    await current
      .locator('a')
      .first()
      .evaluate((e) => getComputedStyle(e).outlineStyle),
  ).toBe('dashed')
  await button('Hide hotspots').click()
  await button('Comment').click()
  await current.locator('h1').click()
  await page.getByLabel('New review comment').fill('Technical QA marker')
  await button('Add comment').click()
  await page.getByLabel('Reply to this review comment').fill('Checked locally')
  await button('Reply').click()
  await button('Resolve').click()
  const download = page.waitForEvent('download')
  await button('Export Markdown').click()
  const file = await download
  expect(file.suggestedFilename()).toBe('prototype-feedback.md')
  expect(await readFile(await file.path(), 'utf8')).toContain(
    'Technical QA marker',
  )
  await button('Close').click()
  await button('Clickable').click()
  await button('Hide pins').click()
  await button('Show pins').click()
  await button('Threads').click()
  await expect(
    page.getByText('Technical QA marker', { exact: true }),
  ).toBeVisible()
  await page.getByText('Technical QA marker', { exact: true }).click()
  await button('Reopen').click()
  const repositoryDownload = page.waitForEvent('download')
  await button('Export for repository').click()
  expect((await repositoryDownload).suggestedFilename()).toBe('comments.js')
  await button('Re-anchor').click()
  await current.locator('a').first().click()
  await expect(
    page.getByText('Technical QA marker', { exact: true }),
  ).toBeVisible()
  page.once('dialog', (dialog) => dialog.accept())
  await button('Delete').click()
  await expect(
    page.getByText('Technical QA marker', { exact: true }),
  ).toHaveCount(0)
  await button('Close').click()
  await button('Comment').click()
  await current.locator('h1').click()
  await button('Cancel').click()
  await button('Close').click()
  await button('Clickable').click()
  await button('Reset simulation').click()
  await preset('Exact code')
  await expect(field()).toHaveValue('')
  expect(errors).toEqual([])
  console.log(
    'Passed guest journey, 96 preset/viewport/appearance combinations, keyboard, history, text resize, review threads and export.',
  )
} finally {
  await browser.close()
}
