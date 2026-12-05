import { expect, test } from '@playwright/test'
import axe from 'axe-core'

declare global {
  interface Window {
    axe: typeof axe
  }
}

for (const colorScheme of ['dark', 'light'] as const) {
  test(`production keeps readable light surfaces with a ${colorScheme} system preference`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme })
    await page.goto('http://127.0.0.1:4181/pudelkowo/app/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByRole('button', { name: 'EN' })).toBeVisible()
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await page.addScriptTag({ content: axe.source })
    const findings = await page.evaluate(async () => {
      const { violations, incomplete } = await window.axe.run(document, {
        runOnly: ['color-contrast'],
      })
      return [...violations, ...incomplete].flatMap((rule) =>
        rule.nodes.map((node) => ({
          rule: rule.id,
          target: node.target,
          summary: node.failureSummary,
        })),
      )
    })
    expect(findings).toEqual([])
    await expect(page.locator('body')).toHaveCSS(
      'background-color',
      'rgb(250, 247, 239)',
    )
    await expect(page.locator('body')).toHaveCSS('color', 'rgb(35, 55, 80)')
  })
}
