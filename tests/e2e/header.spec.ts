import { expect, test } from '@playwright/test'
for (const locale of ['pl', 'en']) {
  test(
    'short exercise header keyboard journey in ' + locale,
    async ({ page, browserName }) => {
      await page.setViewportSize({ width: 320, height: 568 })
      await page.goto('/#/exercise/boxes')
      const header = page.getByRole('banner')
      const menu = header.getByRole('button', { name: /Nawigacja|Navigation/ })
      await menu.focus()
      await page.keyboard.press('Enter')
      await expect(menu).toHaveAttribute('aria-expanded', 'true')
      if (locale === 'en')
        await header.getByRole('button', { name: 'EN' }).click()
      await page.reload()
      await expect(page.locator('html')).toHaveAttribute('lang', locale)
      await menu.focus()
      await page.keyboard.press('Space')
      await expect(header.locator('[aria-current="location"]')).toHaveAttribute(
        'href',
        '#/exercises',
      )
      const themeLabel = locale === 'pl' ? 'Motyw' : 'Theme'
      await expect(header.getByText(themeLabel, { exact: true })).toBeVisible()
      await expect(
        header.getByRole('combobox', { name: themeLabel }),
      ).toBeVisible()
      const controls = await header
        .locator('a:visible,button:visible,summary:visible,select:visible')
        .all()
      await controls[0]!.focus()
      for (const [index, target] of controls.entries()) {
        if (index)
          await page.keyboard.press(
            browserName === 'webkit' && process.platform === 'darwin'
              ? 'Alt+Tab'
              : 'Tab',
          )
        await expect(target).toBeFocused()
        await expect(target).toHaveCSS('outline-style', 'solid')
        const rect = await target.boundingBox()
        expect(rect!.width).toBeGreaterThanOrEqual(48)
        expect(
          rect!.height,
          await target.evaluate((el) => el.outerHTML),
        ).toBeGreaterThanOrEqual(48)
        expect(rect!.x + rect!.width).toBeLessThanOrEqual(320)
      }
      const en = header.getByRole('button', { name: 'EN' })
      await en.focus()
      await page.keyboard.press('Enter')
      await expect(en).toHaveAttribute('aria-pressed', 'true')
      await expect(page).toHaveURL(/#\/exercise\/boxes$/)
      await header.getByRole('link', { name: 'Progress' }).press('Enter')
      await expect(
        page.getByRole('heading', { name: 'Progress', exact: true }),
      ).toBeFocused()
      await expect(menu).toHaveAttribute('aria-expanded', 'false')
      await expect(menu).toHaveAccessibleName('Navigation · Progress')
    },
  )
}
