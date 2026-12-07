import { test, expect } from '@playwright/test'
const catalog =
  'http://127.0.0.1:4182/pudelkowo/catalog/iframe.html?viewMode=story&'
for (const locale of ['pl', 'en'])
  for (const theme of ['light', 'dark']) {
    for (const width of [320, 768, 1440]) {
      test(
        'Lab and Learning keyboard journeys ' +
          locale +
          ' ' +
          theme +
          ' ' +
          width,
        async ({ page }, testInfo) => {
          const pl = locale === 'pl'
          await page.setViewportSize({
            width,
            height: width === 320 ? 568 : 900,
          })
          await page.emulateMedia({ reducedMotion: 'reduce' })
          const url = (id: string) =>
            catalog +
            'id=' +
            id +
            '&globals=locale:' +
            locale +
            ';theme:' +
            theme
          await page.goto(url('patterns-lab--ready'))
          const header = page.getByRole('banner'),
            step = page.getByRole('button', {
              name: pl ? 'Krok' : 'Step',
              exact: true,
            })
          const editor = page.getByRole('region', {
            name: pl ? 'Program' : 'Program',
          })
          await expect(editor.getByRole('group')).toHaveCount(3)
          const input = page.getByRole('textbox', {
            name: pl ? 'Dane początkowe' : 'Starting input',
            exact: true,
          })
          await expect(input).toHaveValue('3')
          await page.evaluate(() => document.fonts.ready)
          await header
            .getByRole('button', {
              name: width === 320 ? (pl ? 'Nawigacja' : 'Navigation') : 'EN',
            })
            .focus()
          await page.keyboard.press('Tab')
          await expect(step).toBeFocused()
          await page.keyboard.press('Enter')
          const summary = page.getByRole('status', {
            name: pl ? 'Wynik kroku' : 'Step result',
          })
          await expect(summary).toContainText(pl ? 'Wczytaj do' : 'Read into')
          await expect(summary).toContainText('A 0 → 3')
          await expect(summary).toContainText(
            pl ? 'Następna · Linia 2 · Zwiększ' : 'Next · Line 2 · Increase',
          )
          const rect = await summary.boundingBox()
          expect(rect!.y).toBeGreaterThanOrEqual(0)
          expect(rect!.y + rect!.height).toBeLessThanOrEqual(
            width === 320 ? 568 : 900,
          )
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
          ).toBe(width)
          await page.keyboard.press('Tab')
          await expect(input).toBeFocused()
          await page.keyboard.press('Tab')
          await expect(editor.getByRole('combobox').first()).toBeFocused()
          await step.focus()
          await page.keyboard.press('Enter')
          await page.keyboard.press('Enter')
          await expect(summary).toContainText(
            pl ? 'Warunek prawdziwy → Linia 2' : 'Condition true → Line 2',
          )
          await expect(
            editor.locator('[aria-current="step"] legend'),
          ).toHaveText(pl ? 'Linia 02 · Następna' : 'Line 02 · Next')
          await testInfo.attach('keyboard-and-summary', {
            body: JSON.stringify({
              sequence: [
                width === 320 ? (pl ? 'Nawigacja' : 'Navigation') : 'EN',
                pl ? 'Krok' : 'Step',
                pl ? 'Dane początkowe' : 'Starting input',
                pl ? 'Wczytaj do' : 'Read into',
              ],
              rect,
            }),
            contentType: 'application/json',
          })
          await page.goto(url('patterns-learning--question'))
          const answer = page.getByRole('textbox')
          await header
            .getByRole('button', {
              name: width === 320 ? (pl ? 'Nawigacja' : 'Navigation') : 'EN',
            })
            .focus()
          await page.keyboard.press('Tab')
          await expect(answer).toBeFocused()
          await page.keyboard.type('0')
          await page.keyboard.press('Tab')
          await page.keyboard.press('Enter')
          await expect(page.getByRole('alert')).toBeVisible()
          await page.keyboard.press('Tab')
          await page.keyboard.press('Enter')
          await expect(answer).toBeFocused()
          await page.keyboard.type('3')
          await page.keyboard.press('Tab')
          await page.keyboard.press('Enter')
          await expect(page.getByRole('status')).toContainText(
            pl ? 'Dobrze' : 'Correct',
          )
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
          ).toBe(width)
        },
      )
    }
  }

test('keyboard focus survives removing a line and restoring the example', async ({
  page,
}) => {
  await page.goto(
    catalog + 'id=patterns-lab--ready&globals=locale:en;theme:light',
  )
  const editor = page.getByRole('region', { name: 'Program' })
  await editor.getByRole('button', { name: 'Remove line 01' }).press('Enter')
  const restore = editor.getByRole('button', {
    name: 'Restore example program',
  })
  await expect(restore).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(editor.getByRole('combobox').first()).toBeFocused()
  await expect(editor.getByRole('group')).toHaveCount(3)
})
