import { chromium, expect } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
const evidence = fileURLToPath(new URL('./.qa/', import.meta.url))
await mkdir(evidence, { recursive: true })
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  page.setDefaultTimeout(4500)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const screen = page.locator('.screen.is-current')
  const review = page.locator('.review'),
    toolbar = page.locator('.doc-toolbar')
  const link = (name) => screen.getByRole('link', { name, exact: true }).click()
  const button = (name) =>
    screen.getByRole('button', { name, exact: true }).click()
  const verifyId = (id) => expect(screen).toHaveAttribute('id', id)
  const preset = async (label) => {
    if (!(await review.evaluate((e) => e.open)))
      await review.locator('summary').click()
    await toolbar
      .getByLabel('Simulation', { exact: true })
      .selectOption({ label })
  }
  const shot = (name) => page.screenshot({ path: evidence + name + '.png' })
  await page.goto('http://127.0.0.1:4177/')
  await verifyId('s06')
  await expect(screen.locator('h1')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(screen.getByText('Wykonaj krok')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(screen.locator('[data-box=A] strong')).toHaveText('3')
  await link('Zacznij zabawę z tacami')
  await verifyId('s02')
  for (const [lang, prompt, hint, byTray] of [
    [
      'pl',
      'Jaka liczba kryje się pod A?',
      'A to liczba żetonów na jednej tacy.',
      'Policz żetony taca po tacy: 4 + 4 + 4 = 12',
    ],
    [
      'en',
      'Which number is hidden under A?',
      'A is the number of counters on one tray.',
      'Count the counters one tray at a time: 4 + 4 + 4 = 12',
    ],
  ]) {
    if (!(await review.evaluate((e) => e.open)))
      await review.locator('summary').click()
    await toolbar.getByLabel('Language', { exact: true }).selectOption(lang)
    const content = await screen.innerText()
    const positions = [byTray, 'A + A + A = 12', prompt].map((v) =>
      content.indexOf(v),
    )
    expect(
      positions.every((p, i) => p >= 0 && (!i || p > positions[i - 1])),
    ).toBe(true)
    await expect(screen.getByText(hint, { exact: true })).toBeHidden()
  }
  await toolbar.getByLabel('Language', { exact: true }).selectOption('pl')
  await shot('tray-example')
  await screen.getByRole('link', { name: /Program do liczenia/ }).click()
  await verifyId('s05')
  for (const [i, layout] of ['sentence', 'blocks', 'listing'].entries()) {
    await preset('F1')
    await toolbar.getByLabel('Editor layout').selectOption(layout)
    await button('Sprawdź program')
    await expect(screen.getByText(/Do poprawy/)).toHaveCount(2)
    await button('Linia ' + (i + 1))
    if (layout === 'blocks')
      await screen
        .locator('.palette-options')
        .getByRole('button', { name: 'Zwiększ', exact: true })
        .click()
    else await button('Wstaw po linii ' + (i + 1))
    await button('Sprawdź program')
    for (const [input, output] of [
      [0, 0],
      [2, 6],
      [4, 12],
    ]) {
      const cells = screen.locator('[data-case="' + input + '"] td')
      await expect(cells.nth(0)).toContainText(String(output))
      await expect(cells.nth(1)).toContainText(String(output))
      await expect(cells.nth(2)).toContainText('Dobrze')
    }
    await button('Krok')
    await button('Krok')
    const before = await screen.locator('dl').innerText()
    await toolbar
      .getByLabel('Editor layout')
      .selectOption(layout === 'blocks' ? 'listing' : 'blocks')
    expect(await screen.locator('dl').innerText()).toBe(before)
    await expect(screen.locator('[aria-current="step"]')).toHaveAttribute(
      'aria-current',
      'step',
    )
    await expect(screen.locator('[data-line]')).toHaveCount(5)
    await button('Uruchom')
    await expect(screen.locator('pre[data-output]')).toHaveText('12')
  }
  await toolbar.getByLabel('Editor layout').selectOption('sentence')
  await preset('F1')
  for (let remaining = 4; remaining > 0; remaining--) {
    const remove = screen.getByRole('button', {
      name: 'Usuń linię 1',
      exact: true,
    })
    await remove.focus()
    await page.keyboard.press('Enter')
    await expect(screen.locator('[data-line]')).toHaveCount(remaining - 1)
  }
  await expect(
    screen.getByRole('button', { name: 'Dodaj instrukcję', exact: true }),
  ).toBeFocused()
  await expect(
    screen.getByRole('button', { name: 'Krok', exact: true }),
  ).toBeDisabled()
  await button('Od początku')
  await expect(screen.locator('[data-line]')).toHaveCount(4)
  for (const [card, out] of [
    ['F3', '0'],
    ['F4', '12'],
  ]) {
    await preset(card)
    await button('Uruchom')
    await expect(screen.locator('pre[data-output]')).toHaveText(out, {
      timeout: 7000,
    })
  }
  await preset('F5')
  await button('Krok')
  await button('Krok')
  await expect(screen.getByRole('status')).toBeVisible()
  await preset('F6')
  await button('Krok')
  await button('Uruchom')
  await button('Stop')
  await expect(screen.getByText(/Zatrzymano\. Możesz/)).toBeVisible()
  await button('Uruchom')
  await expect(
    screen.getByRole('status').filter({ hasText: 'Zatrzymano powtarzające' }),
  ).toBeVisible()
  await preset('P06 · Preparing')
  await button('Spróbuj ponownie')
  await preset('P06 · Unavailable')
  await button('Spróbuj ponownie')
  await preset('F2')
  await button('Krok')
  await button('Krok')
  await shot('program-step')
  await link('Jak działają bloki?')
  await screen.getByText('Jeżeli', { exact: true }).click()
  await expect(screen.getByText(/Gdy A = 0/)).toBeVisible()
  await link('Wróć')
  await expect(screen.locator('[data-line]')).toHaveCount(5)
  await preset('P08 · Lesson')
  await button('Opróżnij pierwszą tacę do pudełka B')
  await screen.getByRole('textbox').fill('7')
  await button('Sprawdź')
  await expect(
    screen.getByText('Na razie zebrano 4 żetony. Dolicz jeszcze jedną tacę.'),
  ).toBeVisible()
  await expect(screen.getByText('B = 4')).toBeVisible()
  await button('Podpowiedź')
  await button('Podpowiedź')
  await screen.getByRole('textbox').fill('8')
  await button('Sprawdź')
  await button('Dalej')
  await screen.getByRole('combobox').press('Enter')
  await page
    .getByRole('option', { name: 'Wypisz pudełko A', exact: true })
    .press('Enter')
  await button('Sprawdź')
  await expect(screen.getByRole('combobox')).toBeFocused()
  await screen.getByRole('combobox').press('Enter')
  await page
    .getByRole('option', { name: 'Zwiększ B o A', exact: true })
    .press('Enter')
  await button('Sprawdź')
  await expect(screen.getByText('B = 12')).toBeVisible()
  await button('Program do liczenia')
  await link('Moje zadania')
  await expect(
    screen.getByRole('link', { name: /Żetony z trzech tac.*Gotowe/ }),
  ).toBeVisible()
  await link('Początek')
  await link('Trening na czas')
  await button('Zacznij')
  async function submit(raw) {
    await screen.getByRole('textbox').fill(raw)
    await button('Zapisz odpowiedź')
  }
  await link('Ile żetonów?')
  const tick = () =>
    toolbar.getByRole('button', { name: 'Advance 5 seconds' }).click()
  await tick()
  await tick()
  await submit('11')
  await tick()
  await tick()
  await tick()
  await submit('12')
  await link('Trening na czas')
  await link('Kod kłódki')
  await tick()
  await tick()
  await tick()
  await submit('008')
  await screen.getByRole('textbox').fill('007')
  await preset('P14 · Expiry')
  await button('Pokaż podsumowanie')
  await expect(screen.getByText('Twój wynik: 1/2')).toBeVisible()
  await link('Historia pracy')
  await expect(
    screen.getByRole('listitem').filter({ hasText: 'Trening na czas' }),
  ).toContainText('1/2')
  await screen.getByRole('link', { name: /Trening na czas.*Gotowe/ }).click()
  await button('Nowy trening')
  await button('Zacznij')
  await tick()
  await preset('P09 · Return visit')
  await screen.getByRole('link', { name: /Kontynuuj zadanie/ }).click()
  await verifyId('s14')
  await expect(screen.getByText(/55/)).toBeVisible()
  await link('Ile żetonów?')
  await submit('12')
  await link('Trening na czas')
  await link('Kod kłódki')
  await submit('007')
  await link('Trening na czas')
  await button('Zakończ trening')
  await button('Pokaż podsumowanie')
  await expect(screen.getByText('Twój wynik: 2/2')).toBeVisible()
  await preset('P09 · Return visit')
  await screen.getByRole('link', { name: /Kontynuuj zadanie/ }).click()
  await verifyId('s05')
  await preset('P09 · Storage unavailable')
  await expect(screen.getByText(/Zapis jest niedostępny/)).toBeVisible()
  await preset('P09 · Damaged record')
  await button('Nowe zadanie')
  await verifyId('s03')
  await expect(screen.getByRole('textbox')).toHaveValue('')
  await preset('P11 · Private link')
  await verifyId('s10')
  await screen.locator('[data-sample-details] summary').click()
  await button('Wypełnij danymi opiekuna')
  await button('Zaloguj się')
  await verifyId('s11')
  await button('Koło')
  await link('Przenieś wybrane zadania')
  await screen.getByRole('checkbox', { name: 'Ile żetonów?' }).check()
  await screen.getByRole('checkbox', { name: 'Program do liczenia' }).check()
  await button('Przenieś wybrane zadania')
  await expect(screen.getByText(/Część prac/)).toBeVisible()
  await button('Spróbuj ponownie')
  await expect(screen.getByText('Pozostało u gościa: Kod kłódki')).toBeVisible()
  await link('Moje zadania')
  await link('Otwórz na drugim urządzeniu')
  await button('Otwórz na drugim urządzeniu')
  await button('Wybierz zapis programu')
  await button('Tablet · trzy dodawania')
  await button('Otwórz')
  await expect(screen.locator('[data-line]')).toHaveCount(5)
  await preset('P10 · Save failed')
  await button('Spróbuj zapisać ponownie')
  await link('Zarządzaj profilami')
  await screen.locator('input[type=password]').fill('Orbita7')
  await button('Otwórz profile')
  await button('Trójkąt')
  await link('Zarządzaj profilami')
  await screen.locator('input[type=password]').fill('Orbita7')
  await button('Otwórz profile')
  await button('Koło')
  await screen.getByText('Historia pracy', { exact: true }).click()
  await expect(screen.getByText(/Próby: 1\/3/)).toBeVisible()
  await preset('P10 · Check fails')
  await button('Wyślij do sprawdzenia')
  await button('Pokaż wynik sprawdzenia')
  await button('Spróbuj ponownie')
  await button('Pokaż wynik sprawdzenia')
  await expect(
    screen.getByText('Wynik potwierdzony', { exact: true }),
  ).toBeVisible()
  await link('Zarządzaj profilami')
  await screen.locator('input[type=password]').fill('Orbita7')
  await button('Otwórz profile')
  await button('Trójkąt')
  await expect(
    screen.getByRole('link', { name: /Program do liczenia/ }),
  ).toHaveCount(0)
  await link('Zakończ na tym urządzeniu')
  await button('Wyjdź')
  await button('Zostań')
  await verifyId('s09')
  await link('Zakończ na tym urządzeniu')
  await button('Wyjdź')
  await button('Wyjdź')
  await verifyId('s06')
  await page.goto('http://127.0.0.1:4177/?material=profile/history#s09')
  await verifyId('s10')
  await preset('P12 · Transfer')
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 900 })
    for (const lang of ['pl', 'en'])
      for (const theme of ['light', 'dark']) {
        await toolbar.getByLabel('Language', { exact: true }).selectOption(lang)
        await toolbar.getByLabel('Theme', { exact: true }).selectOption(theme)
        for (let n = 1; n <= 15; n++) {
          const id = 's' + String(n).padStart(2, '0')
          await toolbar.locator('a[href="#' + id + '"]').click()
          // The signed-in transfer preset redirects the access form to s09 and the profile chooser to s18.
          await verifyId(({ s10: 's09', s11: 's18' })[id] ?? id)
          await expect(screen.locator('h1')).toBeFocused()
          expect(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
            'reflow ' + [width, lang, theme, id],
          ).toBeTruthy()
        }
      }
  }
  await page.setViewportSize({ width: 320, height: 568 })
  await preset('F3')
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
  for (const layout of ['sentence', 'blocks', 'listing']) {
    await toolbar.getByLabel('Editor layout').selectOption(layout)
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true)
  }
  expect(errors).toEqual([])
  console.log(
    'Passed nine brief journeys, editor repairs, state preservation, recovery, both branches, transfer, clock, profile isolation, and 180 screen/appearance/viewport checks.',
  )
} finally {
  await browser.close()
}
