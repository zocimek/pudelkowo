import { expect, test } from '@playwright/test'
import { catalog } from './deployment'

function story(locale: 'en' | 'pl', preset: string) {
  return (
    catalog +
    'iframe.html?' +
    new URLSearchParams({
      id: 'screens-laboratory--build',
      viewMode: 'story',
      globals:
        'locale:' + locale + ';theme:' + (locale === 'pl' ? 'light' : 'dark'),
      args: 'preset:' + preset,
    })
  )
}

test('choose a recorded input, edit several numbers and correct the format on a small phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto(story('pl', 'error'))
  const area = page.locator('[data-labor-input]')
  const field = area.getByRole('textbox', { name: 'Dane wejściowe' })
  await expect(field).toHaveAccessibleDescription(
    'Oddziel liczby całkowite spacjami.',
  )
  const examples = area.getByRole('group', { name: 'Przykładowe wartości' })
  await expect(examples.getByRole('button')).toHaveText(['4', '4 2'])
  await field.fill('2x')
  await expect(field).toHaveAttribute('aria-invalid', 'true')
  await expect(field).toHaveAccessibleDescription(
    /Oddziel liczby.*Wpisz każdą liczbę cyframi/,
  )
  await examples.getByRole('button', { name: '4 2', exact: true }).click()
  await expect(field).toHaveValue('4 2')
  await expect(field).toHaveAttribute('aria-invalid', 'false')
  await expect(area.getByRole('alert')).toHaveCount(0)
  await field.fill('   4    2  ')
  await page.getByRole('button', { name: 'Krok', exact: true }).click()
  await page.getByRole('button', { name: 'Krok', exact: true }).click()
  await expect(
    page.getByText('Użyte liczby z danych: 2 z 2', { exact: true }),
  ).toBeVisible()
  await expect(field).toHaveValue('   4    2  ')
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%'
  })
  await field.fill('  -91  '.repeat(24))
  await expect(field).toHaveAttribute('aria-invalid', 'false')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  )
})

test('changing from an active failed case restores the exact manual input and focuses its field', async ({
  page,
}) => {
  await page.goto(story('en', 'beforeRepair'))
  const area = page.locator('[data-labor-input]')
  const field = area.getByRole('textbox', { name: 'Input data' })
  await expect(
    area.getByRole('group', { name: 'Sample inputs' }).getByRole('button'),
  ).toHaveText(['1', '2', '4', '9'])
  await field.fill('  9  ')
  await page.getByRole('button', { name: 'Check', exact: true }).click()
  await page.getByRole('button', { name: 'Replay this case · 2' }).click()
  await expect(
    area.getByText('Active test input · "2"', { exact: true }),
  ).toBeVisible()
  await expect(field).toHaveCount(0)
  await expect(area.getByRole('group')).toHaveCount(0)
  await area.getByRole('button', { name: 'Use my input' }).click()
  await expect(field).toHaveValue('  9  ')
  await expect(field).toBeFocused()
})

test('only show examples that the current task can replay, and distinguish an empty test input', async ({
  page,
}) => {
  await page.goto(story('en', 'branchTrue'))
  const area = page.locator('[data-labor-input]')
  await expect(area.getByRole('button')).toHaveText(['2', '4'])
  await page.goto(story('en', 'whitespace'))
  const field = area.getByRole('textbox', { name: 'Input data' })
  await expect(field).toHaveValue('')
  await expect(field).toHaveAccessibleDescription(
    'This program reads no input. You can leave this field empty.',
  )
  await expect(area.getByRole('group')).toHaveCount(0)
  await field.fill('   ')
  await page.getByRole('button', { name: 'Check', exact: true }).click()
  await page.getByRole('button', { name: 'Replay this case · 1' }).click()
  await expect(
    area.getByText('Active test input · Empty input', { exact: true }),
  ).toBeVisible()
  await area.getByRole('button', { name: 'Use my input' }).click()
  await expect(field).toHaveValue('   ')
})

test('choosing the current sample preserves the observed step', async ({
  page,
}) => {
  await page.goto(story('en', 'repaired'))
  await page.getByRole('button', { name: 'Step', exact: true }).click()
  const read = page.getByText(/^Input numbers used: 1( of \d+)?$/)
  await expect(read).toBeVisible()
  const examples = page.getByRole('group', { name: 'Sample inputs' })
  await examples.getByRole('button', { name: '4', exact: true }).click()
  await expect(read).toBeVisible()
  await examples.getByRole('button', { name: '2', exact: true }).click()
  await expect(
    page.getByText(/^Input numbers used: 0( of \d+)?$/),
  ).toBeVisible()
})
