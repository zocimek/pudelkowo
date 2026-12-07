import { expect, test } from '@playwright/test'
import { catalog } from './deployment'

test('the language toolbar and learner shell preserve the edited program and both jump destinations', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1100 })
  await page.goto(
    catalog +
      '?path=/story/screens-laboratory--build&globals=locale:en;theme:light&args=preset:branchTrue;saveState:saved',
  )
  const frame = page.frameLocator('#storybook-preview-iframe')
  const program = frame.locator('[data-labor-program]')
  const palette = frame.locator('[data-instruction-palette]')
  await expect(palette.getByRole('button')).toHaveText([
    'Read into',
    'Print box',
    'Print text',
    'Start a new line',
    'Set',
    'Increase',
    'Decrease',
    'Jump to',
    'If',
  ])
  const opcode = program.getByRole('combobox', {
    name: 'Instruction · Line 02',
  })
  await opcode.click()
  await expect(frame.getByRole('listbox').getByRole('option')).toHaveText([
    'Read into',
    'Print box',
    'Print text',
    'Start a new line',
    'Set',
    'Increase',
    'Decrease',
    'Jump to',
    'If',
  ])
  await page.keyboard.press('Escape')
  const comparison = program.getByRole('combobox', {
    name: 'Comparison · Line 02',
  })
  await comparison.click()
  for (const name of [
    'Equal to',
    'Not equal to',
    'Less than',
    'Greater than',
    'Less than or equal to',
    'Greater than or equal to',
  ]) {
    await expect(frame.getByRole('option', { name, exact: true })).toBeVisible()
  }
  await page.keyboard.press('Escape')
  await palette.getByRole('button', { name: 'Print text', exact: true }).click()
  const draftRow = program.locator('li[data-selected="true"]')
  const originalId = await draftRow
    .locator('[data-row-selector]')
    .getAttribute('data-row-selector')
  expect(originalId).toBeTruthy()
  const literal = '  skocz do końca / Jump to the end  '
  await draftRow.getByRole('textbox').fill(literal)
  const number = program.getByRole('textbox', { name: 'Operand · Line 02' })
  await number.fill('-007')
  const jump = program.getByRole('combobox', { name: 'Otherwise · Line 02' })
  await jump.click()
  await frame.getByRole('option', { name: 'line 5', exact: true }).click()

  await page.getByRole('button', { name: 'en en', exact: true }).click()
  await page.getByRole('option', { name: 'pl', exact: true }).click()
  await expect(palette.getByRole('button')).toHaveText([
    'Wczytaj do',
    'Wypisz pudełko',
    'Wypisz napis',
    'Przejdź do nowej linii',
    'Ustaw',
    'Zwiększ',
    'Zmniejsz',
    'Skocz do',
    'Jeżeli',
  ])
  await expect(
    program.getByRole('textbox', { name: 'Argument · Linia 02' }),
  ).toHaveValue('-007')
  await expect(
    program.getByRole('combobox', { name: 'Jeśli tak · Linia 02' }),
  ).toHaveText('4')
  await expect(
    program.getByRole('combobox', { name: 'W przeciwnym razie · Linia 02' }),
  ).toHaveText('5')
  await expect(frame.locator('[data-labor-save] summary')).toHaveText(
    'Szkic w pamięci',
  )
  await expect(
    program.getByRole('button', { name: 'Linia 02', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')
  const original = program.locator(
    'li:has([data-row-selector="' + originalId + '"])',
  )
  await expect(original.getByRole('textbox')).toHaveValue(literal)
  await original
    .getByRole('button', { name: 'Przenieś wyżej · Linia 05' })
    .click()
  await frame.getByRole('button', { name: 'EN', exact: true }).click()
  await expect(
    page.getByRole('button', { name: 'en en', exact: true }),
  ).toBeVisible()
  await expect(
    program.getByRole('combobox', { name: 'If true · Line 02' }),
  ).toHaveText('line 5')
  await expect(
    program.getByRole('combobox', { name: 'Otherwise · Line 02' }),
  ).toHaveText('line 4')
  await expect(
    original.getByRole('button', { name: 'Line 04', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(original.getByRole('textbox')).toHaveValue(literal)
})

test('switching languages preserves a replay, its exact output and the previous local verdict after an edit', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto(
    catalog +
      'iframe.html?id=screens-laboratory--check&viewMode=story&globals=locale:en;theme:dark',
  )
  const caseValues = page.locator('[data-labor-cases] pre')
  const replay = page.getByRole('button', { name: 'Replay this case · 2' })
  await expect(replay).toBeEnabled()
  const before = await caseValues.allTextContents()
  expect(before.length).toBeGreaterThan(0)
  await replay.click()
  const step = page.getByRole('button', { name: 'Step', exact: true })
  await step.click()
  await step.click()
  const effect = page.locator('[data-step-effect]')
  await expect(effect.getByRole('heading')).toContainText('Increase')
  await expect(effect).toContainText('B 0 → 2')
  await page.getByRole('button', { name: 'PL', exact: true }).click()
  await expect(effect.getByRole('heading')).toContainText('Zwiększ')
  await expect(effect).toContainText('B 0 → 2')
  await expect(page.locator('[data-labor-input]')).toContainText(
    'Aktywne wejście testowe · "2"',
  )
  await expect(page.locator('[data-labor-next]')).toContainText(
    'Linia 3 · Zwiększ',
  )
  const krok = page.getByRole('button', { name: 'Krok', exact: true })
  await krok.click()
  await krok.click()
  await expect(
    page.locator('[data-labor-anatomy=io] pre[data-output]'),
  ).toHaveText('4')
  await page.getByRole('button', { name: 'EN', exact: true }).click()
  await expect(effect.getByRole('heading')).toContainText('Print box')
  await page.getByRole('tab', { name: 'Results', exact: true }).click()
  await expect(replay).toBeEnabled()
  expect(await caseValues.allTextContents()).toEqual(before)
  await page
    .getByRole('button', { name: 'Return to editing', exact: true })
    .click()
  await page
    .locator('[data-instruction-palette]')
    .getByRole('button', { name: 'Increase', exact: true })
    .click()
  await page.getByRole('tab', { name: 'Results', exact: true }).click()
  await expect(replay).toBeDisabled()
  await page.getByRole('button', { name: 'PL', exact: true }).click()
  await expect(
    page.getByRole('button', { name: 'Odtwórz ten przypadek · 2' }),
  ).toBeDisabled()
  await expect(
    page.getByRole('status').filter({ hasText: 'Program się zmienił' }),
  ).toBeVisible()
  expect(await caseValues.allTextContents()).toEqual(before)
})
