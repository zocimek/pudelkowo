import { chromium, expect } from '@playwright/test'

const base = 'http://127.0.0.1:4177/'
const browser = await chromium.launch()
try {
  for (const width of [390, 1440]) {
    for (const theme of ['light', 'dark']) {
      const page = await browser.newPage({
        viewport: { width, height: 900 },
        colorScheme: theme,
      })
      const screen = page.locator('.screen.is-current')
      const box = async (control) => {
        await expect(control).toBeVisible()
        return control.boundingBox()
      }
      await page.goto(base + '?material=scenario%2Fdemo-trays#s02')
      const choices = screen.locator('[data-learning-list] a')
      await expect(choices).toHaveCount(4)
      for (const choice of await choices.all()) {
        const label = await box(choice.locator('small'))
        const title = await box(choice.locator('strong'))
        expect(title.y).toBeGreaterThan(label.y + label.height)
      }
      await choices.first().press('Enter')
      await expect(screen).toHaveAttribute('id', 's03')
      const panel = await box(screen.locator('[data-learning-panel]'))
      const answer = screen.getByRole('textbox')
      await answer.fill('11')
      await answer.press('Enter')
      const status = screen.getByRole('status')
      await expect(status).toHaveText('Spróbuj jeszcze raz.')
      for (const item of [screen.locator('h2'), answer, status]) {
        const bounds = await box(item)
        expect(bounds.x - panel.x).toBeGreaterThanOrEqual(16)
        expect(
          panel.x + panel.width - bounds.x - bounds.width,
        ).toBeGreaterThanOrEqual(16)
      }
      await answer.fill('12')
      await answer.press('Enter')
      await expect(status).toHaveText('Dobrze!')
      await page.goto(base + '?material=instructions#s08')
      for (const disclosure of await screen.locator('details').all()) {
        const summary = disclosure.locator('summary')
        await summary.press('Enter')
        await expect(summary).toBeFocused()
        const heading = await box(summary)
        const example = await box(disclosure.locator('code'))
        const explanation = await box(disclosure.locator('p'))
        expect(example.y).toBeGreaterThan(heading.y + heading.height)
        expect(explanation.y).toBeGreaterThan(example.y + example.height)
      }
      await page.goto(base + '#s07')
      await screen
        .getByRole('button', { name: 'Opróżnij pierwszą tacę do pudełka B' })
        .press('Enter')
      await expect(answer).toBeFocused()
      await answer.fill('7')
      await screen
        .getByRole('button', { name: 'Sprawdź' })
        .press('Enter')
      const error = screen.getByRole('status')
      const retryColor = await error.evaluate(
        (el) => getComputedStyle(el).color,
      )
      await expect(error).toHaveText('Na razie zebrano 4 żetony. Dolicz jeszcze jedną tacę.')
      await expect(answer).toBeFocused()
      await answer.fill('')
      await screen.getByRole('button', { name: 'Sprawdź' }).press('Enter')
      await expect(error).toHaveText('Wpisz odpowiedź i sprawdź ją.')
      await expect(answer).toBeFocused()
      await answer.fill('osiem')
      await screen.getByRole('button', { name: 'Sprawdź' }).press('Enter')
      await expect(error).toHaveText('Wpisz wynik jako liczbę całkowitą.')
      await expect(answer).toBeFocused()
      const hint = screen.getByRole('button', { name: 'Podpowiedź' })
      await hint.press('Enter')
      await hint.press('Enter')
      await expect(screen.getByText('Dodaj jeszcze cztery.')).toBeFocused()
      await answer.fill('8')
      await screen.getByRole('button', { name: 'Sprawdź' }).press('Enter')
      await expect(error).toHaveText('Dobrze')
      expect(await error.evaluate((el) => getComputedStyle(el).color)).not.toBe(
        retryColor,
      )
      await expect(
        screen.getByText('Cztery żetony i jeszcze cztery to osiem.'),
      ).toBeFocused()
      await page.close()
      console.log(
        'Scenario choices, exercise card, disclosures, Academy focus and feedback:',
        width,
        theme,
      )
    }
  }
} finally {
  await browser.close()
}
