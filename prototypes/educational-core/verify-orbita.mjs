import { chromium, expect } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
const evidence = fileURLToPath(new URL('./.qa/', import.meta.url))
await mkdir(evidence, { recursive: true })
const browser = await chromium.launch()
try {
  for (const width of [1440, 320]) {
    const page = await browser.newPage({
      viewport: { width, height: width === 320 ? 568 : 900 },
    })
    page.setDefaultTimeout(6000)
    page.on('pageerror', (e) => console.error(e.message))
    await page.goto('http://127.0.0.1:4177/')
    const s = page.locator('.screen.is-current')
    const button = (name) => s.getByRole('button', { name, exact: true })
    await expect(s).toHaveAttribute('id', 's06')
    await page.screenshot({ path: evidence + 'home-' + width + '.png' })
    await expect(
      s.getByRole('heading', { name: 'Odkryj, jak program zmienia liczby' }),
    ).toBeVisible()
    await expect(s.locator('[data-box=A] strong')).toHaveText('2')
    await button('Wykonaj krok').press('Enter')
    await expect(s.locator('[data-box=A] strong')).toHaveText('3')
    await expect(s.locator('[data-box=A]')).toContainText('2')
    const lesson = s.getByRole('link', { name: 'Zacznij pierwszą lekcję' })
    await expect(lesson).toBeFocused()
    await expect(lesson).toHaveAttribute('href', /material=academy#s07/)
    await page.keyboard.press('Enter')
    await expect(s).toHaveAttribute('id', 's07')
    await page.goto('http://127.0.0.1:4177/')
    await button('Wykonaj krok').press('Enter')
    await expect(s.locator('[data-box=A] strong')).toHaveText('3')
    await s.getByRole('link', { name: 'Otwórz laboratorium' }).click()
    await expect(s).toHaveAttribute('id', 's05')
    const disclosure = s.locator('[data-task-instructions] details')
    await expect(disclosure).toHaveAttribute('open', '')
    await page.screenshot({ path: evidence + 'build-' + width + '.png' })
    await disclosure.locator('summary').press('Enter')
    await button('Krok').click()
    await expect(s.locator('[data-box=A] strong')).toHaveText('4')
    await expect(disclosure).not.toHaveAttribute('open', '')
    await s.getByRole('tab', { name: 'Wyniki' }).click()
    const caption = () =>
      s.locator('*').evaluateAll(
        (els) =>
          els.filter(
            (el) =>
              el.textContent.trim() === 'Symulacja przykładu' &&
              ![...el.children].some(
                (c) => c.textContent.trim() === 'Symulacja przykładu',
              ),
          ).length,
      )
    expect(await caption()).toBe(1)
    await expect(s.locator('[data-local-status]')).toHaveCount(0)
    await expect(s.locator('[data-labor-provenance]')).toHaveCount(0)
    await button('Sprawdź wszystkie przypadki').click()
    await expect(s.locator('[data-local-status]')).toHaveText(
      'Sprawdzono na tym urządzeniu.',
    )
    const meaning = s.locator('[data-labor-provenance]')
    await meaning.locator('summary').press('Enter')
    await expect(meaning).toContainText('Wynik policzyło to urządzenie')
    await expect(meaning).not.toContainText('Symulacja przykładu')
    expect(await caption()).toBe(1)
    await expect(s.getByRole('heading', { name: /1\/3/ })).toBeVisible()
    await page.screenshot({ path: evidence + 'results-' + width + '.png' })
    const failed = s.locator('[data-labor-cases] li').nth(1)
    await expect(failed.locator('dd')).toHaveText(['2', '6', '4'])
    await failed.getByRole('button').click()
    await expect(s.locator('[data-box=A] strong')).toHaveText('0')
    for (let i = 0; i < 4; i++) await button('Krok').press('Enter')
    await expect(s.locator('pre[data-output]')).toHaveText('4')
    await button('Wróć do edycji').click()
    await expect(s.locator('[data-row-selector]').nth(2)).toBeFocused()
    const summary = s.locator('[data-labor-palette] summary')
    if (await summary.isVisible()) await summary.click()
    await s.locator('[data-palette-group] button[data-instruction=add]').click()
    await expect(s.locator('[data-row-selector]')).toHaveCount(5)
    await s
      .locator('[data-move-buttons]')
      .nth(4)
      .locator('button')
      .first()
      .press('Enter')
    await s.getByRole('tab', { name: 'Wyniki' }).click()
    await expect(s.locator('[data-caution]')).toBeVisible()
    await button('Sprawdź wszystkie przypadki').click()
    await expect(s.getByRole('heading', { name: /3\/3/ })).toBeVisible()
    await expect(s.locator('[data-case-state=passed]')).toHaveCount(3)
    await s.getByRole('tab', { name: 'Budowanie' }).click()
    const manual = s.getByRole('textbox', { name: 'Dane wejściowe' })
    if (!(await manual.isVisible()))
      await button('Wróć do mojego wejścia').click()
    await manual.fill('17')
    await s.getByRole('tab', { name: 'Wykonanie' }).click()
    await button('Odtwarzaj').click()
    await button('Zatrzymaj').click()
    await expect(
      s.getByText('Zatrzymano po ostatniej ukończonej instrukcji.'),
    ).toBeVisible()
    await button('Krok').click()
    await expect(
      s.getByText('Zatrzymano po ostatniej ukończonej instrukcji.'),
    ).toHaveCount(0)
    await button('Uruchom').click()
    await expect(s.locator('pre[data-output]')).toHaveText('51')
    await s.getByRole('link', { name: 'Moje zadania' }).click()
    await expect(
      page
        .locator('.screen.is-current')
        .getByRole('link', { name: /Program do liczenia.*Gotowe/ }),
    ).toBeVisible()
    await page.goto('http://127.0.0.1:4177/#s05')
    const lab = page.locator('#s05')
    await lab.getByRole('tab', { name: 'Wykonanie' }).click()
    await lab.getByRole('button', { name: 'Odtwarzaj', exact: true }).click()
    await lab.getByRole('link', { name: 'Moje zadania' }).click()
    await expect(
      page
        .locator('.screen.is-current')
        .getByRole('link', { name: /Program do liczenia.*Rozpoczęte/ }),
    ).toBeVisible()
    await page.close()
    console.log('Guest repair verified', width)
  }
} finally {
  await browser.close()
}
