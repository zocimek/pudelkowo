import { expect, test } from '@playwright/test'
import axe from 'axe-core'
import { app, exercise, observeDeployment } from './deployment'

declare global {
  interface Window {
    axe: typeof axe
  }
}

for (const colorScheme of ['dark', 'light'] as const) {
  for (const locale of ['pl', 'en'] as const) {
    for (const [url, heading] of [
      [
        app + '#/home',
        locale === 'pl'
          ? 'Co zrobi ta instrukcja?'
          : 'What will this instruction do?',
      ],
      [app, locale === 'pl' ? 'Pracownia' : 'Playground'],
      [exercise, locale === 'pl' ? 'Zadanie' : 'Exercise'],
    ] as const) {
      test(`${heading} uses readable surfaces with a ${colorScheme} system preference`, async ({
        page,
      }) => {
        await page.emulateMedia({ colorScheme })
        const failures = await observeDeployment(page, app)
        await page.goto(url)
        await page
          .getByRole('button', { name: locale.toUpperCase(), exact: true })
          .click()
        await expect(page.locator('html')).toHaveAttribute('lang', locale)
        await expect(
          page.getByRole('heading', { level: 1, name: heading, exact: true }),
        ).toBeVisible()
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
          colorScheme === 'dark' ? 'rgb(23, 27, 40)' : 'rgb(244, 246, 251)',
        )
        await expect(page.locator('body')).toHaveCSS(
          'color',
          colorScheme === 'dark' ? 'rgb(239, 242, 252)' : 'rgb(29, 35, 58)',
        )
        const chrome = await page
          .locator('meta[name="theme-color"]')
          .evaluateAll((tags) =>
            tags
              .filter(
                (tag) => window.matchMedia(tag.getAttribute('media')!).matches,
              )
              .map((tag) => tag.getAttribute('content')),
          )
        expect(chrome).toEqual([colorScheme === 'dark' ? '#171b28' : '#f4f6fb'])
        expect(failures).toEqual([])
      })
    }
  }
}
