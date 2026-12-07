import { chromium, expect } from '@playwright/test'
import { fileURLToPath } from 'node:url'
import { mkdir } from 'node:fs/promises'
const dir = fileURLToPath(new URL('./.qa/', import.meta.url))
await mkdir(dir, { recursive: true })
const browser = await chromium.launch()
const url =
  'http://127.0.0.1:4177/?material=exercise/demo-program&layout=blocks#s05'
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  })
  page.setDefaultTimeout(4500)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const s = page.locator('#s05'),
    editor = s.locator('.editor'),
    palette = editor.locator('.palette-options')
  const line = (n) => editor.locator('[data-line="' + (n - 1) + '"]')
  const number = (n) => line(n).locator('.line-number')
  const pal = (op) => palette.getByRole('button', { name: op, exact: true })
  const btn = (name) => s.getByRole('button', { name, exact: true })
  const press = (name) => btn(name).click()
  async function shot(name, element) {
    await element.screenshot({ path: dir + 'blocks-' + name + '.png' })
  }
  async function field(n, label) {
    if (await btn('Wróć do edycji').isVisible()) await press('Wróć do edycji')
    await line(n)
      .getByRole('button', { name: new RegExp('^' + label + ' ' + n + ' ·') })
      .click()
  }
  async function choose(n, label, v) {
    await field(n, label)
    await line(n).getByRole('combobox').selectOption(v)
  }
  async function value(n, v) {
    await field(n, 'Źródło')
    const input = line(n).getByRole('textbox')
    await input.fill(v)
    await input.press('Enter')
  }
  const review = page.locator('.review'),
    toolbar = page.locator('.doc-toolbar')
  async function preset(card) {
    if (!(await review.evaluate((el) => el.open)))
      await review.locator('summary').click()
    await toolbar
      .getByLabel('Simulation', { exact: true })
      .selectOption({ label: card })
    await review.locator('summary').click()
  }
  await page.goto(url)
  await expect(editor).toHaveClass(/blocks/)
  await expect(palette.getByRole('button')).toHaveCount(7)
  const programX = (await line(1).boundingBox()).x,
    paletteX = (await palette.boundingBox()).x
  expect(programX).toBeLessThan(paletteX)
  await shot('desktop', s.locator('.frame'))
  await expect(line(1)).toContainText('▶ Następna')
  await number(2).click()
  await pal('Ustaw').click()
  await expect(number(3)).toBeFocused()
  await expect(line(3)).toContainText('✓ Zaznaczony')
  await expect(editor.locator('[data-line]')).toHaveCount(5)
  await shot('added', editor)
  await choose(3, 'Instrukcja', 'Zmniejsz')
  await shot('palette-swap', editor)
  await line(3)
    .locator('.block-handle')
    .dragTo(editor.locator('[data-gap="0"]'))
  await expect(number(1)).toBeFocused()
  await expect(line(1)).toContainText('Zmniejsz')
  await expect(editor.locator('[data-line]')).toHaveCount(5)
  await shot('palette-move', editor)
  await pal('Skocz do').dragTo(editor.locator('[data-gap="0"]'))
  await expect(line(1)).toContainText('Skocz do')
  await expect(number(1)).toBeFocused()
  await expect(editor.locator('[data-line]')).toHaveCount(6)
  await pal('Wypisz pudełko').dragTo(editor.locator('[data-gap="6"]'))
  await expect(line(7)).toContainText('Wypisz pudełko')
  // Start from three new rows, so a jump can point to the arithmetic instruction being edited.
  while (await editor.locator('[data-line]').count()) {
    await editor.locator('.row-tools button').last().click()
  }
  await pal('Ustaw').click()
  await value(1, '10')
  await pal('Skocz do').click()
  await pal('Zwiększ').click()
  await value(3, '7')
  await choose(2, 'Cel', '3')
  await press('Krok')
  await press('Krok')
  await expect(s.locator('[data-box=B] strong')).toHaveText('10')
  await expect(line(3)).toHaveAttribute('aria-current', 'step')
  await choose(3, 'Instrukcja', 'Zmniejsz')
  await expect(line(3)).toContainText('Zmniejsz')
  await expect(number(3)).toBeFocused()
  await shot('replaced', editor)
  await press('Przebieg')
  await expect(s.locator('[data-box=B] strong')).toHaveText('10')
  await expect(line(3)).toHaveAttribute('aria-current', 'step')
  await press('Krok')
  await expect(s.locator('[data-box=B] strong')).toHaveText('3')
  await preset('F3')
  await line(6)
    .locator('.block-handle')
    .dragTo(editor.locator('[data-gap="3"]'))
  await expect(editor.locator('[data-line]')).toHaveCount(6)
  await expect(number(4)).toBeFocused()
  await expect(line(4)).toContainText('Wypisz pudełko')
  await field(2, 'Gdy tak, linia')
  await expect(line(2).getByRole('combobox')).toHaveValue('4')
  await line(2).getByRole('combobox').press('Escape')
  await press('Krok')
  await press('Krok')
  await expect(line(4)).toHaveAttribute('aria-current', 'step')
  await shot('moved', editor)
  await press('Wróć do edycji')
  await number(4).click()
  await press('Usuń linię 4')
  await expect(line(2)).toContainText('Brak celu')
  await press('Krok')
  await press('Krok')
  await expect(s.getByRole('status')).toContainText('cel skoku')
  await choose(2, 'Gdy tak, linia', 'end')
  await pal('Ustaw').click()
  await press('Uruchom')
  await expect(s.getByRole('status')).toHaveText('Program zakończony.')
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto(url)
  await expect(palette).toBeHidden()
  await editor.evaluate((e) => e.scrollIntoView({ block: 'start' }))
  await page.screenshot({ path: dir + 'blocks-mobile.png' })
  for (const method of ['keyboard', 'touch']) {
    const touch =
      method === 'touch'
        ? await browser.newContext({
            hasTouch: true,
            viewport: { width: 320, height: 568 },
          })
        : null
    const p = touch ? await touch.newPage() : page
    await p.goto(url)
    const frame = p.locator('#s05'),
      stack = frame.locator('.editor.blocks'),
      l = (n) => stack.locator('[data-line="' + (n - 1) + '"]')
    const activate = async (el) => {
      if (touch) await el.tap()
      else await el.press('Enter')
    }
    await activate(stack.locator('.palette-toggle'))
    await activate(
      stack
        .locator('.palette-options')
        .getByRole('button', { name: 'Ustaw', exact: true }),
    )
    await expect(l(5)).toContainText('Ustaw')
    await activate(l(5).getByRole('button', { name: /Instrukcja 5 ·/ }))
    const choice = l(5).getByRole('combobox')
    if (touch) await choice.selectOption('Zmniejsz')
    else await choice.press('j')
    await expect(
      l(5).getByRole('button', {
        name: touch ? /Instrukcja 5 · Zmniejsz/ : /Instrukcja 5 · Jeżeli/,
      }),
    ).toBeVisible()
    if (touch)
      await activate(l(5).getByRole('button', { name: 'Przesuń wyżej' }))
    else await l(5).locator('.line-number').press('Alt+ArrowUp')
    await expect(l(4)).toContainText(touch ? 'Zmniejsz' : 'Jeżeli')
    await expect(l(4).locator('.line-number')).toBeFocused()
    await activate(frame.getByRole('button', { name: 'Krok', exact: true }))
    await expect(frame.locator('[data-box=A] strong')).toHaveText('4')
    if (touch) {
      await frame
        .locator('.box-step')
        .evaluate((e) => e.scrollIntoView({ block: 'center' }))
      await p.screenshot({ path: dir + 'blocks-mobile-step.png' })
    }
    const tools = p.locator('.review')
    await activate(tools.locator('summary'))
    await tools.getByLabel('Editor layout').selectOption('sentence')
    await expect(frame.locator('[data-line="3"]')).toContainText(
      touch ? 'Zmniejsz' : 'Jeżeli',
    )
    await expect(frame.locator('[data-line="1"]')).toHaveAttribute(
      'aria-current',
      'step',
    )
    await expect(frame.locator('[data-box=A] strong')).toHaveText('4')
    if (touch) await touch.close()
  }
  await page.goto(url)
  await preset('F3')
  await shot('mobile-condition', line(2))
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  await review.locator('summary').click()
  await toolbar.getByLabel('Language', { exact: true }).selectOption('en')
  await toolbar.getByLabel('Theme', { exact: true }).selectOption('dark')
  await review.locator('summary').click()
  await expect(line(2)).toContainText('Otherwise go to')
  await editor.locator('.palette-toggle').click()
  await expect(
    palette.getByRole('heading', { name: 'Instructions' }),
  ).toBeVisible()
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  expect(errors).toEqual([])
  console.log(
    'Passed blocks: seven palette items, click and end drops, stable 10−7 target, reorder and deletion, touch and keyboard at 320px, layout continuity.',
  )
} finally {
  await browser.close()
}
