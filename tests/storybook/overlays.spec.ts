import { expect, test, type Page } from '@playwright/test'
import axe from 'axe-core'
import { catalog } from './deployment'

async function verifyOpenLayer(
  page: Page,
  role: 'listbox' | 'menu' | 'alertdialog',
  theme: 'light' | 'dark',
) {
  const layer = page.getByRole(role)
  await expect(layer).toBeVisible()
  await expect(layer).toHaveCSS('color-scheme', theme)
  const bounds = await layer.boundingBox()
  const viewport = page.viewportSize()!
  expect(bounds!.x).toBeGreaterThanOrEqual(0)
  expect(bounds!.y).toBeGreaterThanOrEqual(0)
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(viewport.width + 1)
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(viewport.height + 1)
  await page.addScriptTag({ content: axe.source })
  const findings = await layer.evaluate(async (element) => {
    const { violations, incomplete } = await window.axe.run(element, {
      runOnly: {
        type: 'tag',
        values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
      },
    })
    return [...violations, ...incomplete].map((rule) => ({
      rule: rule.id,
      nodes: rule.nodes.map((node) => node.target),
    }))
  })
  expect(findings).toEqual([])
}
for (const theme of ['light', 'dark'] as const) {
  test(
    'open Orbita controls retain the chosen ' +
      theme +
      ' scheme at the phone edge',
    async ({ page }) => {
      await page.emulateMedia({
        colorScheme: theme === 'light' ? 'dark' : 'light',
        reducedMotion: 'reduce',
      })
      await page.setViewportSize({ width: 320, height: 568 })
      await page.goto(
        catalog +
          'iframe.html?' +
          new URLSearchParams({
            id: 'screens-practice--timed-set',
            viewMode: 'story',
            globals: 'locale:en;theme:' + theme,
            args: 'state:active',
          }),
      )
      const nav = page
        .getByRole('banner')
        .getByRole('button', { name: /Navigation/ })
      await nav.click()
      const select = page.getByRole('combobox', { name: 'Theme', exact: true })
      await select.press('Enter')
      await verifyOpenLayer(page, 'listbox', theme)
      await page.keyboard.press('Escape')
      await expect(select).toBeFocused()
      const more = page.getByRole('button', { name: 'More', exact: true })
      await more.press('Enter')
      await verifyOpenLayer(page, 'menu', theme)
      await page.keyboard.press('Escape')
      await expect(more).toBeFocused()
      await more.press('Escape')
      await expect(nav).toBeFocused()
      const finish = page.getByRole('button', {
        name: 'Finish practice',
        exact: true,
      })
      await finish.click()
      await verifyOpenLayer(page, 'alertdialog', theme)
      await page.keyboard.press('Escape')
      await expect(finish).toBeFocused()
    },
  )
}
