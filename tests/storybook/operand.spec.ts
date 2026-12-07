import { expect, test } from '@playwright/test'
import { catalog } from './deployment'

function build(
  locale: 'en' | 'pl',
  theme: 'light' | 'dark',
  preset = 'repaired',
) {
  return (
    catalog +
    'iframe.html?' +
    new URLSearchParams({
      id: 'screens-laboratory--build',
      viewMode: 'story',
      globals: 'locale:' + locale + ';theme:' + theme,
      args: 'preset:' + preset,
    })
  )
}

for (const [locale, theme] of [
  ['en', 'light'],
  ['pl', 'dark'],
] as const) {
  test(
    'discover and edit an operand without losing an observed step in ' + locale,
    async ({ page }) => {
      const pl = locale === 'pl'
      await page.goto(build(locale, theme))
      await page
        .getByRole('button', { name: pl ? 'Krok' : 'Step', exact: true })
        .click()
      const effect = page.locator('[data-step-effect]')
      await expect(effect.getByRole('heading')).toContainText(
        pl ? 'Wczytaj do' : 'Read into',
      )
      const observed = await effect.innerText()
      const tabs = page.getByRole('tab')
      await tabs.nth(0).click()
      const row = page.locator('[data-labor-program] li').nth(1)
      const source = row.getByRole('combobox', {
        name: pl ? /Źródło argumentu/ : /Operand source/,
      })
      await source.press('Enter')
      const list = page.getByRole('listbox')
      await expect(list.getByRole('option')).toHaveCount(5)
      for (const letter of ['A', 'B', 'C', 'D']) {
        await expect(
          list.getByRole('option', {
            name: (pl ? 'Pudełko ' : 'Box ') + letter,
            exact: true,
          }),
        ).toBeVisible()
      }
      await expect(list.getByRole('textbox')).toHaveCount(0)
      await page.keyboard.press('Escape')
      await expect(source).toBeFocused()
      await tabs.nth(1).click()
      await expect(effect).toBeVisible()
      expect(await effect.innerText()).toBe(observed)
      await tabs.nth(0).click()
      await source.press('Enter')
      await page.keyboard.press('End')
      const custom = page.getByRole('option', {
        name: pl ? /Wpisz liczbę/ : /Enter a number/,
      })
      await expect(custom).toBeFocused()
      await page.keyboard.press('Enter')
      const number = row.getByRole('textbox')
      await expect(number).toBeFocused()
      await expect(number).toHaveValue('')
      await expect(number).toHaveAccessibleDescription(
        pl
          ? /Wpisz liczbę całkowitą lub wybierz pudełko \(A–D\) z listy\./
          : /Enter a whole number or choose a box \(A–D\) from the list\./,
      )
      for (const draft of ['-', '-0007', '0', '4x', 'A', '-999999']) {
        await number.fill(draft)
        await number.press('Tab')
        await expect(number).toHaveValue(draft)
        if (['-', '4x', 'A'].includes(draft))
          await expect(number).toHaveAttribute('aria-invalid', 'true')
      }
      await source.click()
      await page
        .getByRole('option', { name: pl ? 'Pudełko D' : 'Box D', exact: true })
        .click()
      await expect(source).toHaveText('D')
      await expect(source).toBeFocused()
      await expect(number).toHaveCount(0)
      await expect(
        page.getByText(pl ? /Program został zmieniony/ : /Program changed/),
      ).toBeVisible()
    },
  )
}

test.describe('touch operand in a conditional instruction', () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 568 } })

  test('unselected operations keep whole words as the learner enlarges text', async ({
    page,
  }) => {
    await page.goto(build('pl', 'dark'))
    const program = page.locator('[data-labor-program]')
    const rows = program.getByRole('listitem')
    await expect(rows).toHaveCount(5)
    await page.evaluate(() => document.fonts.ready)
    const first = rows.first()
    const gutter = await first.locator('[data-row-gutter]').boundingBox()
    const sentence = await first.locator('[data-row-sentence]').boundingBox()
    expect(gutter!.y).toBeLessThan(sentence!.y + sentence!.height)
    expect(gutter!.y + gutter!.height).toBeGreaterThan(sentence!.y)
    await rows
      .nth(1)
      .getByRole('button', { name: 'Linia 02', exact: true })
      .click()
    await page.addStyleTag({ content: 'html {font-size:200% !important}' })
    const neighbor = rows.nth(2)
    await expect(neighbor).toHaveAttribute('data-selected', 'false')
    const verb = neighbor
      .getByRole('combobox', { name: 'Instrukcja · Linia 03' })
      .locator('[lang=pl]')
    await expect(verb).toHaveText('Zwiększ')
    const lines = await verb.evaluate((element) => {
      const range = document.createRange()
      range.selectNodeContents(element)
      return range.getClientRects().length
    })
    expect(lines).toBe(1)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(320)
  })

  test('change a number to a box and preserve a literal text instruction', async ({
    page,
  }) => {
    await page.goto(build('pl', 'dark', 'branchTrue'))
    const second = page.locator('[data-labor-program] li').nth(1)
    await expect(second.getByRole('textbox')).toHaveValue('2')
    const source = second.getByRole('combobox', { name: /Źródło argumentu/ })
    const enlarged = await page.addStyleTag({
      content: 'html {font-size:200%}',
    })
    await second.getByRole('textbox').fill('-123456789012345678901234567890')
    const bounds = await second
      .locator('[data-operand-field]')
      .evaluate((field) => {
        const area = field.getBoundingClientRect()
        return [...field.querySelectorAll('input,button')].map((control) => {
          const rect = control.getBoundingClientRect()
          return (
            rect.left >= area.left - 1 &&
            rect.right <= area.right + 1 &&
            rect.width >= 48 &&
            rect.height >= 48
          )
        })
      })
    expect(bounds).toEqual([true, true])
    await enlarged.evaluate((style) => style.parentNode?.removeChild(style))
    await source.tap()
    const option = page.getByRole('option', { name: 'Pudełko C', exact: true })
    await expect(option).toBeVisible()
    const target = await option.boundingBox()
    expect(target!.height).toBeGreaterThanOrEqual(48)
    await option.tap()
    await expect(source).toHaveText('C')
    await expect(
      second.getByRole('combobox', { name: /^Instrukcja/ }),
    ).toHaveText('Jeżeli')
    await page.goto(build('pl', 'light', 'whitespace'))
    const literalRow = page.locator('[data-labor-program] li').first()
    await expect(literalRow.getByRole('textbox')).toHaveValue('A B')
    await expect(
      literalRow.getByRole('combobox', { name: /Źródło argumentu/ }),
    ).toHaveCount(0)
    const text = '  A  B  ' + 'A B '.repeat(28)
    await literalRow.getByRole('textbox').fill(text)
    await literalRow.getByRole('textbox').press('Tab')
    await expect(literalRow.getByRole('textbox')).toHaveValue(text)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(320)
  })
})

test('standard and compact inputs, buttons and selects align side by side', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(
    catalog +
      'iframe.html?id=base-select--control-anatomy&viewMode=story&globals=locale:en;theme:light',
  )
  const examples = page.locator('[data-control-anatomy] fieldset')
  for (const [index, minimum] of [48, 24].entries()) {
    const controls = examples
      .nth(index)
      .locator(
        '[data-control=button],[data-select-trigger],input[data-control-input]',
      )
    await expect(controls).toHaveCount(3)
    const rects = await controls.evaluateAll((items) =>
      items.map((item) => {
        const r = item.getBoundingClientRect()
        return { height: r.height, bottom: r.bottom }
      }),
    )
    expect(rects[0]!.height).toBeGreaterThanOrEqual(minimum)
    for (const rect of rects.slice(1)) {
      expect(rect.height).toBeCloseTo(rects[0]!.height, 0)
      expect(rect.bottom).toBeCloseTo(rects[0]!.bottom, 0)
    }
  }
})

for (const locale of ['en', 'pl'] as const) {
  test(
    'choose a jump destination by its line number in ' + locale,
    async ({ page }) => {
      await page.goto(build(locale, 'light', 'branchTrue'))
      const en = locale === 'en'
      const target = page.getByRole('combobox', {
        name: en ? 'If true · Line 02' : 'Jeśli tak · Linia 02',
      })
      await expect(target).toHaveText(en ? 'line 4' : '4')
      await target.press('Enter')
      const third = page.getByRole('option', {
        name: en ? 'line 3' : '3',
        exact: true,
      })
      await expect(third).toBeVisible()
      await page.keyboard.press('3')
      await expect(third).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(target).toBeFocused()
      await expect(target).toHaveText(en ? 'line 3' : '3')
      await target.press('1')
      await expect(target).toHaveText(en ? 'line 1' : '1')
    },
  )
}
