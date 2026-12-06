import { expect, test } from '@playwright/test'
for (const locale of ['pl', 'en']) {
  test(
    'short exercise header keyboard journey in ' + locale,
    async ({ page, browserName }) => {
      await page.setViewportSize({ width: 320, height: 568 })
      await page.goto('/#/exercise/boxes')
      if (locale === 'en')
        await page.getByRole('button', { name: 'EN' }).click()
      await page.reload()
      const header = page.getByRole('banner')
      await expect(header.locator('[aria-current="location"]')).toHaveAttribute(
        'href',
        '#/exercises',
      )
      await expect(page.locator('html')).toHaveAttribute('lang', locale)
      for (const target of await header.locator('a,button').all()) {
        // Safari on macOS uses Option-Tab to include links with default keyboard settings.
        await page.keyboard.press(
          browserName === 'webkit' && process.platform === 'darwin'
            ? 'Alt+Tab'
            : 'Tab',
        )
        await expect(target).toBeFocused()
        await expect(target).toHaveCSS('outline-style', 'solid')
        const rect = await target.boundingBox()
        expect(rect!.width).toBeGreaterThanOrEqual(48)
        expect(rect!.height).toBeGreaterThanOrEqual(48)
        expect(rect!.x + rect!.width).toBeLessThanOrEqual(320)
      }
      await page.keyboard.press('Enter')
      await expect(header.getByRole('button', { name: 'EN' })).toHaveAttribute(
        'aria-pressed',
        'true',
      )
      await expect(page).toHaveURL(/#\/exercise\/boxes$/)
    },
  )
}
