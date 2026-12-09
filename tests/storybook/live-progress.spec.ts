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
    story: 'screens-learning--lesson',
    region: '[data-prediction]',
    answers: ['12', '8'],
    step: 'Check',
    localized: 'Na razie zebrano 4 żetony.',
    next: 'Sprawdź',
    after: 'Tak! 4 + 4 = 8.',
  },
  {
    story: 'screens-learning--lesson',
    region: '[data-material-hint] [aria-live]',
    step: 'Show a hint',
    localized: 'Zacznij od liczby żetonów na jednej tacy.',
    next: 'Pokaż podpowiedź',
    after: 'Dodaj 4 z pierwszej tacy i 4 z drugiej.',
  },
  {
    story: 'screens-practice--timed-set',
    region: '[data-prediction]',
    args: 'state:active',
    answers: ['7', '12'],
    step: 'Check answer',
    localized: 'Do poprawy',
    next: 'Sprawdź odpowiedź',
    after: 'Ukończone',
  },
  {
    story: 'patterns-learning--question',
    region: '[data-feedback] [role="status"]',
    step: 'Check',
    localized: 'Spróbuj ponownie',
    next: 'Spróbuj ponownie',
    after: 'Wpisz odpowiedź i ją sprawdź.',
  },
  {
    story: 'screens-learning--home',
    region: '[data-first-step]',
    step: 'Take one step',
    localized: 'Instrukcja dodała 1 do pudełka A.',
    next: 'Zacznij od nowa',
    after: 'Pudełko A',
  },
]) {
  test(
    example.story +
      ' ' +
      example.step +
      ' translates visible progress silently and announces the next action',
    async ({ page }) => {
      await page.goto(
        catalog +
          'iframe.html?id=' +
          example.story +
          '&viewMode=story&globals=locale:en;theme:light' +
          (example.args ? '&args=' + example.args : ''),
      )
      if (example.answers)
        await page.getByRole('textbox').fill(example.answers[0]!)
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
      if (example.answers)
        await page.getByRole('textbox').fill(example.answers[1]!)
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
