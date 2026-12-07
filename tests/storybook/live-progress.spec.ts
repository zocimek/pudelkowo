import { expect, test, type Locator } from '@playwright/test'
import { catalog } from './deployment'

// Observe descendants of the registered live region, as distinct from the
// static, already populated replacement that a reader can inspect on demand.
async function observe(region: Locator) {
  return region.evaluateHandle((node) => {
    let changes = 0
    const observer = new MutationObserver((records) => {
      changes += records.length
    })
    observer.observe(node, {
      subtree: true,
      childList: true,
      characterData: true,
    })
    return {
      connected: () => node.isConnected,
      changes: () => changes,
      close: () => observer.disconnect(),
    }
  })
}

for (const example of [
  {
    story: 'screens-laboratory--build',
    region: '[data-step-effect]',
    step: 'Step',
    localized: 'Wczytaj do A',
    next: 'Krok',
    after: 'Zwiększ B o A',
  },
  {
    story: 'patterns-lab--ready',
    region: '[role="status"][aria-atomic]',
    step: 'Step',
    localized: 'Wczytaj do A',
    next: 'Krok',
    after: 'A 3 → 4',
  },
  {
    story: 'screens-learning--home',
    region: '[data-first-step]',
    step: 'Take one step',
    localized: 'Instrukcja dodała 1.',
    next: 'Zacznij od nowa',
    after: 'A = 2',
  },
]) {
  test(
    example.story +
      ' translates visible progress silently and announces the next action',
    async ({ page }) => {
      await page.goto(
        catalog +
          'iframe.html?id=' +
          example.story +
          '&viewMode=story&globals=locale:en;theme:light',
      )
      await page
        .getByRole('button', { name: example.step, exact: true })
        .click()
      const live = page.locator(example.region)
      await expect(live).toBeVisible()
      const previous = await observe(live)
      await page.getByRole('button', { name: 'PL', exact: true }).click()
      await expect(live).toContainText(example.localized)
      expect(
        await previous.evaluate((entry) => [
          entry.connected(),
          entry.changes(),
        ]),
      ).toEqual([false, 0])
      await previous.evaluate((entry) => entry.close())
      const current = await observe(live)
      await page
        .getByRole('button', { name: example.next, exact: true })
        .click()
      await expect(live).toContainText(example.after)
      expect(await current.evaluate((entry) => entry.connected())).toBe(true)
      expect(
        await current.evaluate((entry) => entry.changes()),
      ).toBeGreaterThan(0)
      await current.evaluate((entry) => entry.close())
    },
  )
}
