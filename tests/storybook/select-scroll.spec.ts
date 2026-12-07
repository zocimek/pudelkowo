import { expect, test } from '@playwright/test'
import { catalog } from './deployment'

test('keyboard users can reach and select an offscreen operation on a short phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 280 })
  await page.goto(
    catalog +
      'iframe.html?id=base-select--long-option&viewMode=story&globals=locale:en;theme:dark',
  )
  const trigger = page.getByRole('combobox', { name: 'Instruction' })
  await trigger.focus()
  await page.keyboard.press('Enter')
  const list = page.getByRole('listbox')
  const viewport = list.locator('[data-select-viewport]')
  await expect(list).toBeVisible()
  expect(
    await viewport.evaluate((el) => el.scrollHeight > el.clientHeight),
  ).toBe(true)
  await page.keyboard.press('End')
  const last = list.getByRole('option', { name: 'Jeżeli' })
  await expect(last).toBeFocused()
  await expect(last).toBeInViewport({ ratio: 1 })
  expect(await viewport.evaluate((el) => el.scrollTop)).toBeGreaterThan(0)
  await page.keyboard.press('Enter')
  await expect(list).toHaveCount(0)
  await expect(trigger).toHaveText('Jeżeli')
  await expect(trigger).toBeFocused()
})

test.describe('touch option list', () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 568 } })

  test('a tap opens the themed list and another chooses the operand', async ({
    page,
  }) => {
    await page.goto(
      catalog +
        'iframe.html?id=base-select--long-option&viewMode=story&globals=locale:pl;theme:light',
    )
    const trigger = page.getByRole('combobox')
    await trigger.tap()
    const option = page.getByRole('option', { name: 'Ustaw', exact: true })
    await expect(option).toBeVisible()
    await option.tap()
    await expect(page.getByRole('listbox')).toHaveCount(0)
    await expect(trigger).toHaveText('Ustaw')
    await trigger.tap()
    await expect(
      page.getByRole('option', { name: 'Ustaw', exact: true }),
    ).toHaveAttribute('data-state', 'checked')
  })
})
