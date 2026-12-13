import { chromium, expect } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
const dir = fileURLToPath(new URL('./.qa/', import.meta.url))
await mkdir(dir, { recursive: true })
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 568 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const screen = page.locator('.screen.is-current'),
    review = page.locator('.review'),
    bar = page.locator('.doc-toolbar')
  const btn = (name) => screen.getByRole('button', { name, exact: true })
  const click = (name) => btn(name).click()
  const box = (b) => screen.locator('[data-box="' + b + '"] strong')
  const line = (n) => screen.locator('[data-line="' + (n - 1) + '"]')
  async function shot(name, element) {
    await element.evaluate((e) => e.scrollIntoView({ block: 'center' }))
    await page.screenshot({ path: dir + name + '.png' })
  }
  async function reviewer() {
    if (!(await review.evaluate((e) => e.open)))
      await review.locator('summary').click()
  }
  async function preset(label) {
    await reviewer()
    await bar.getByLabel('Simulation', { exact: true }).selectOption({ label })
  }
  async function fragment(n, j, role = 'combobox') {
    if (await btn('Wróć do edycji').isVisible()) await click('Wróć do edycji')
    await line(n)
      .getByRole('button', { name: new RegExp('^' + j + ' ' + n + ' ·') })
      .click()
    return line(n).getByRole(role)
  }
  async function choose(n, j, value) {
    const control = await fragment(n, j)
    await control.selectOption(value)
  }
  async function amount(n, value) {
    const control = await fragment(n, 'Źródło', 'textbox')
    await control.fill(value)
    await control.press('Enter')
  }
  await page.goto('http://127.0.0.1:4177/')
  await expect(box('A')).toHaveText('2')
  await shot('owner-home-before', screen)
  await click('Wykonaj krok')
  await expect(box('A')).toHaveText('3')
  await shot('owner-home-step', screen)
  await expect(
    screen.getByRole('link', { name: 'Zacznij pierwszą lekcję' }),
  ).toHaveAttribute('href', /material=academy#s07/)
  await screen.getByRole('link', { name: 'Otwórz laboratorium' }).click()
  await expect(screen).toHaveAttribute('id', 's05')
  await click('Krok')
  await screen.getByRole('link', { name: 'Początek', exact: true }).click()
  await shot('owner-home-return', screen)
  await screen
    .getByRole('link', { name: /Kontynuuj zadanie/ })
    .click()
  await expect(screen).toHaveAttribute('id', 's05')
  await page.goto('http://127.0.0.1:4177/?material=academy#s07')
  const boxB = screen.locator('[data-current-count]')
  const figure = screen.locator('[data-counting-trays] figcaption')
  const trays = () =>
    screen
      .locator('[data-counting-trays] svg > g')
      .evaluateAll((gs) =>
        gs.map((g) => g.querySelectorAll('[data-tray-part=counter]').length),
      )
  expect(await trays()).toEqual([4, 4, 4])
  await expect(figure).toContainText('3 tace po 4 żetony')
  await expect(boxB).toContainText('B = 0')
  await click('Opróżnij pierwszą tacę do pudełka B')
  await expect(boxB).toContainText('B = 4')
  expect(await trays()).toEqual([0, 4, 4])
  await shot('owner-four-counters', screen.locator('.collect-board'))
  const answer = screen.getByRole('textbox', { name: 'Twoja odpowiedź' })
  await answer.fill('7')
  await click('Sprawdź')
  await expect(boxB).toContainText('B = 4')
  await expect(answer).toHaveValue('7')
  expect(await trays()).toEqual([0, 4, 4])
  await expect(
    screen.getByText('Na razie zebrano 4 żetony. Dolicz jeszcze jedną tacę.'),
  ).toBeVisible()
  await answer.fill('8')
  await answer.press('Enter')
  await expect(boxB).toContainText('B = 8')
  expect(await trays()).toEqual([0, 0, 4])
  await expect(screen.getByRole('textbox')).toHaveCount(0)
  await expect(btn('Dalej')).toBeVisible()
  await shot('owner-eight-counters', screen.locator('.collect-board'))
  await preset('P08 · Lesson')
  await expect(boxB).toContainText('B = 0')
  await page.goto('http://127.0.0.1:4177/?material=exercise/demo-program#s05')
  for (const layout of ['sentence', 'blocks', 'listing']) {
    await preset('F1')
    await bar.getByLabel('Editor layout').selectOption(layout)
    await choose(1, 'Instrukcja', 'Ustaw')
    if (layout === 'blocks') await choose(1, 'Cel', 'B')
    await choose(2, 'Instrukcja', 'Zwiększ')
    await amount(2, '7')
    await choose(3, 'Instrukcja', 'Zmniejsz')
    await amount(3, '3')
    if (layout === 'sentence') {
      const control = await fragment(2, 'Źródło', 'textbox')
      await shot('owner-edit-constant', control)
      await control.press('Enter')
    }
    for (const n of [2, 9, 6]) {
      await click('Krok')
      await expect(box('B')).toHaveText(String(n))
      if (n === 9)
        await expect(line(2)).toContainText(
          'Do B dodaliśmy 7. Było 2, teraz jest 9.',
        )
    }
    await click('Od początku')
    await click('Uruchom')
    await expect(screen.getByRole('status')).toHaveText('Program zakończony.')
    await expect(box('B')).toHaveText('6')
    await amount(3, '11')
    await click('Uruchom')
    await expect(box('B')).toHaveText('-2')
  }
  await fragment(3, 'Źródło', 'textbox')
  await line(3).getByLabel('Wybierz pudełko 3').selectOption('A')
  await expect(line(3)).toContainText('A')
  await choose(1, 'Cel', 'A')
  await choose(2, 'Instrukcja', 'Skocz do')
  await choose(3, 'Instrukcja', 'Zwiększ')
  await choose(3, 'Cel', 'A')
  await amount(3, '7')
  for (const mode of ['Krok', 'Uruchom']) {
    await click('Od początku')
    await click(mode)
    if (mode === 'Krok') await click(mode)
    await expect(screen.getByRole('status')).toHaveText('Program zakończony.')
    await expect(box('A')).toHaveText('2')
    await expect(line(2)).toHaveAttribute('data-executed', 'true')
  }
  for (const truth of [true, false]) {
    await preset(truth ? 'F3' : 'F4')
    await choose(2, truth ? 'Gdy tak, linia' : 'Gdy nie, linia', 'end')
    await click('Krok')
    await click('Krok')
    await expect(line(2)).toContainText(
      truth ? 'Warunek spełniony.' : 'Warunek niespełniony.',
    )
    await expect(screen.getByRole('status')).toHaveText('Program zakończony.')
  }
  for (const method of ['drag', 'keyboard']) {
    await preset('F3')
    await click('Linia 6')
    if (method === 'drag') await line(6).dragTo(line(4))
    else {
      await btn('Linia 6').press('Alt+ArrowUp')
      await btn('Linia 5').press('Alt+ArrowUp')
    }
    await expect(btn('Linia 4')).toBeFocused()
    await expect(line(4)).toContainText('Wypisz pudełko')
    await expect(line(2)).toContainText('linii 4')
    const target = await fragment(2, 'Gdy tak, linia')
    await expect(target).toHaveValue('4')
    await target.press('Escape')
    await click('Krok')
    await click('Krok')
    await expect(line(4)).toHaveAttribute('aria-current', 'step')
    await bar.getByLabel('Editor layout').selectOption('blocks')
    await expect(line(4)).toHaveAttribute('aria-current', 'step')
    await expect(box('A')).toHaveText('0')
    await shot('owner-moved-target', line(3))
    await click('Krok')
    await expect(line(4)).toHaveAttribute('data-executed', 'true')
    await click('Wróć do edycji')
    await click('Linia 4')
    await click('Usuń linię 4')
    await expect(line(2)).toContainText('Brak celu')
    await choose(2, 'Gdy tak, linia', 'end')
    await click('Uruchom')
    await expect(screen.getByRole('status')).toHaveText('Program zakończony.')
  }
  await preset('F4')
  await choose(2, 'Porównaj z', '≥')
  await amount(2, '4')
  await choose(2, 'Gdy tak, linia', 'end')
  await click('Uruchom')
  await expect(line(2)).toContainText('Warunek spełniony.')
  await preset('F2')
  await bar.getByLabel('Language', { exact: true }).selectOption('en')
  await click('Step')
  await expect(line(1)).toContainText(
    'Read the input into A. It was 0, now it is 4.',
  )
  await click('Step')
  await expect(line(2)).toContainText('Added 4 to B. It was 0, now it is 4.')
  expect(errors).toEqual([])
  console.log(
    'Owner acceptance passed in Chromium at 320 × 568: home and return, academy 0/4/8, literal arithmetic in three layouts, Step/Run, both end branches, drag and keyboard relocation, deletion and recovery, PL/EN step effects.',
  )
} finally {
  await browser.close()
}
