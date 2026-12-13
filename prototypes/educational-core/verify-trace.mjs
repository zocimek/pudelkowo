import { chromium, expect } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
const dir = fileURLToPath(new URL('./.qa/', import.meta.url))
await mkdir(dir, { recursive: true })
const browser = await chromium.launch()
try {
  for (const width of [1440, 320]) {
    const page = await browser.newPage({
      viewport: { width, height: width === 320 ? 568 : 1000 },
    })
    const errors = []
    page.setDefaultTimeout(5000)
    page.on('pageerror', (e) => errors.push(e.message))
    const s = page.locator('#s05'),
      panel = s.locator('.trace-panel'),
      details = s.locator('details'),
      results = s.locator('.check-results')
    const btn = (name) => s.getByRole('button', { name, exact: true })
    const press = (name) => btn(name).click()
    const box = (b) => panel.locator('[data-box="' + b + '"] strong')
    const shot = (name, element) =>
      element.screenshot({ path: dir + 'trace-' + width + '-' + name + '.png' })
    const selected = s.getByRole('button', { name: 'Linia 2', exact: true })
    await page.goto(
      'http://127.0.0.1:4177/?material=exercise/demo-program&layout=blocks#s05',
    )
    await expect(
      s.getByText('4 żetony na tacy → program powinien wypisać 12'),
    ).toBeVisible()
    await details.locator('summary').press('Enter')
    await expect(details.getByText('Program wczytuje')).toBeVisible()
    await selected.click()
    await btn('Przebieg').press('Enter')
    await expect(panel.locator('.console-read')).toHaveText(
      'Jeszcze nic nie wczytano.',
    )
    await expect(panel.locator('.empty-output')).toBeVisible()
    await expect(s.locator('[aria-current=step]')).toHaveAttribute(
      'data-line',
      '0',
    )
    await press('Wróć do edycji')
    await expect(selected).toBeFocused()
    await btn('Krok').press('Enter')
    await expect(box('A')).toHaveText('4')
    await expect(s.locator('[aria-current=step]')).toHaveAttribute(
      'data-line',
      '1',
    )
    await press('Wróć do edycji')
    await press('Sprawdź program')
    await expect(results.locator('h2')).toHaveText('1 z 3 prób poprawna')
    for (const [input, output, expected] of [
      [0, 0, 0],
      [2, 4, 6],
      [4, 8, 12],
    ]) {
      const row = results.locator('[data-case="' + input + '"]')
      await expect(row.locator('td').nth(0)).toHaveText('Wypisano' + output)
      await expect(row.locator('td').nth(1)).toHaveText(
        'Powinien wypisać' + expected,
      )
      await expect(row.locator('strong')).toContainText(
        input === 0 ? 'Dobrze' : 'Do poprawy',
      )
    }
    await shot('01-check', results)
    // Checking all cases must leave the manual trace at line 2 with A=4.
    await press('Przebieg')
    await expect(box('A')).toHaveText('4')
    await expect(s.locator('[aria-current=step]')).toHaveAttribute(
      'data-line',
      '1',
    )
    await press('Wróć do edycji')
    await results.locator('[data-case="2"] button').press('Enter')
    await expect(s.locator('[aria-current=step]')).toHaveAttribute(
      'data-line',
      '0',
    )
    await expect(panel.locator('.console-read')).toHaveText(
      'Jeszcze nic nie wczytano.',
    )
    await expect(panel.locator('.empty-output')).toBeVisible()
    for (const b of 'ABCD') await expect(box(b)).toHaveText('0')
    await shot(
      '02-before-step',
      width === 1440 ? s.locator('.trace-grid') : panel,
    )
    await press('Krok')
    await expect(box('A')).toHaveText('2')
    await expect(panel.locator('.console-read')).toHaveText('Wczytano: 2')
    await expect(panel.locator('.empty-output')).toBeVisible()
    if (width === 320) {
      const active = await panel.locator('.trace-next').boundingBox()
      const step = await btn('Krok').boundingBox()
      const changed = await box('A').boundingBox()
      expect(
        Math.max(step.y + step.height, changed.y + changed.height) - active.y,
      ).toBeLessThan(400)
    }
    await press('Uruchom')
    await expect(panel.locator('[data-output]')).toHaveText('4')
    await shot('03-output', width === 1440 ? s.locator('.trace-grid') : panel)
    await press('Wróć do edycji')
    await expect(selected).toBeFocused()
    await expect(details).toHaveAttribute('open', '')
    if (width === 320) await s.locator('.palette-toggle').click()
    await s
      .locator('.palette-options')
      .getByRole('button', { name: 'Zwiększ', exact: true })
      .click()
    await expect(results.locator('.stale-notice')).toBeVisible()
    await expect(results.locator('[data-case="2"] button')).toBeDisabled()
    await shot('04-repaired', s.locator('.program-stack'))
    await shot('04-stale', results)
    await press('Sprawdź program')
    await expect(results.locator('h2')).toHaveText('3 z 3 prób poprawne')
    await expect(results.locator('button')).toHaveCount(0)
    await shot('05-pass', results)
    await s.locator('.run-input select').selectOption('0')
    await press('Uruchom')
    await expect(panel.locator('[data-output]')).toHaveText('0')
    await press('Od początku')
    await press('Uruchom')
    await press('Wróć do edycji')
    await press('Przebieg')
    const paused = await s
      .locator('[aria-current=step]')
      .getAttribute('data-line')
    await page.waitForTimeout(700)
    expect(
      await s.locator('[aria-current=step]').getAttribute('data-line'),
    ).toBe(paused)
    await s.getByRole('link', { name: 'Jak działają bloki?' }).click()
    await expect(page.locator('.screen.is-current')).toHaveAttribute(
      'id',
      's08',
    )
    await page.goto(
      'http://127.0.0.1:4177/?material=exercise/demo-program&layout=blocks#s05',
    )
    const review = page.locator('.review')
    if (!(await review.evaluate((e) => e.open)))
      await review.locator('summary').click()
    await review.getByLabel('Language', { exact: true }).selectOption('en')
    await review.getByLabel('Theme', { exact: true }).selectOption('dark')
    if (width === 320)
      await page.evaluate(
        () => (document.documentElement.style.fontSize = '200%'),
      )
    await s.getByRole('button', { name: 'Check program', exact: true }).click()
    await expect(results.locator('h2')).toHaveText('1 of 3 cases passed')
    await results.locator('[data-case="2"] button').press('Enter')
    for (const layout of ['sentence', 'listing', 'blocks']) {
      await review.getByLabel('Editor layout').selectOption(layout)
      await expect(panel.locator('.console-read')).toHaveText(
        'Nothing read yet.',
      )
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true)
    }
    await btn('Step').press('Enter')
    await expect(box('A')).toHaveText('2')
    expect(errors).toEqual([])
    await page.close()
  }
  console.log(
    'Passed both viewport journeys, isolated checking, zero-output handling, stale cases, selection, task disclosure, keyboard and paused Run.',
  )
} finally {
  await browser.close()
}
