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
    region: '[data-prediction="retry"]',
    answers: ['12', '8'],
    step: 'Check',
    localized: 'Na razie zebrano 4 żetony.',
    next: 'Sprawdź',
    after: 'Tak! 4 + 4 = 8.',
    afterRegion: '[data-prediction="correct"]',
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
    box: '2',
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
      const after = example.afterRegion
        ? page.locator(example.afterRegion)
        : live
      await expect(after).toContainText(example.after)
      if (example.box) {
        await expect(live.locator('[data-box="A"] strong')).toHaveText(
          example.box,
        )
        await expect(live.locator('dd span')).toHaveCount(0)
      }
      if (example.afterRegion) {
        await expect(live).toHaveCount(0)
      } else {
        expect(await current.evaluate((entry) => entry.connected())).toBe(true)
        expect(
          await current.evaluate((entry) => entry.changes()),
        ).toBeGreaterThan(0)
      }
      await current.evaluate((entry) => entry.close())
    },
  )
}

test('the Home reset shows 2 again with no previous-value indicator', async ({
  page,
}) => {
  await page.goto(
    catalog +
      'iframe.html?id=screens-learning--home&viewMode=story&globals=locale:en;theme:light',
  )
  const box = page.locator('[data-first-step] [data-box="A"]')
  await page.getByRole('button', { name: 'Take one step', exact: true }).click()
  await expect(box.locator('strong')).toHaveText('3')
  await expect(box.locator('dd span')).toHaveText('Previously 2')
  await page.getByRole('button', { name: 'Start again', exact: true }).click()
  await expect(box.locator('strong')).toHaveText('2')
  await expect(box.locator('dd span')).toHaveCount(0)
})

test('after the Home step the first-lesson link takes focus and opens with Enter', async ({
  page,
}) => {
  await page.goto(
    catalog +
      'iframe.html?id=screens-learning--home&viewMode=story&globals=locale:en;theme:light',
  )
  await page.getByRole('button', { name: 'Take one step', exact: true }).click()
  const lesson = page.getByRole('link', { name: 'Start the first lesson' })
  await expect(lesson).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/screens-learning--lesson/)
})

test('a solved lesson cannot be reverted and keeps its continuation', async ({
  page,
}) => {
  await page.goto(
    catalog +
      'iframe.html?id=screens-learning--lesson&viewMode=story&globals=locale:en;theme:light',
  )
  const field = page.getByRole('textbox', { name: 'Your answer' })
  await field.fill('8')
  await field.press('Enter')
  await expect(page.getByText('B = 8')).toBeVisible()
  await expect(page.locator('[data-prediction="correct"]')).toContainText(
    'Yes!',
  )
  await expect(page.getByRole('textbox')).toHaveCount(0)
  await expect(
    page.getByRole('link', { name: 'Build a program in the Laboratory' }),
  ).toBeVisible()
  await expect(page.getByText('B = 4')).toHaveCount(0)
})

test('a rejected lesson answer returns focus to the field from the Check button', async ({
  page,
}) => {
  await page.goto(
    catalog +
      'iframe.html?id=screens-learning--lesson&viewMode=story&globals=locale:en;theme:light',
  )
  const field = page.getByRole('textbox', { name: 'Your answer' })
  const check = page.getByRole('button', { name: 'Check', exact: true })
  for (const raw of ['', 'eight', '7']) {
    await field.fill(raw)
    await check.focus()
    await check.press('Enter')
    await expect(field).toBeFocused()
    await expect(field).toHaveValue(raw)
  }
  await expect(page.getByText('B = 4')).toBeVisible()
})

test('a solved lesson announces once, moves focus to a non-live success message and reaches the continuation first', async ({
  page,
}) => {
  const open = () =>
    page.goto(
      catalog +
        'iframe.html?id=screens-learning--lesson&viewMode=story&globals=locale:en;theme:light',
    )
  const liveText = () =>
    page
      .locator('[role="status"], [aria-live]')
      .evaluateAll(
        (nodes) =>
          nodes.filter((node) => (node.textContent ?? '').trim()).length,
      )
  await open()
  const field = page.getByRole('textbox', { name: 'Your answer' })
  const status = page.locator('[data-prediction="retry"]')
  await field.fill('12')
  await field.press('Enter')
  await expect(status).toContainText('4 counters')
  expect(await liveText()).toBe(1)
  const mutations = await status.evaluateHandle((node) => {
    const seen = { removed: 0, added: 0 }
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        seen.removed += record.removedNodes.length
        seen.added += record.addedNodes.length
      }
    })
    observer.observe(node, { subtree: true, childList: true })
    return { seen, close: () => observer.disconnect() }
  })
  await field.press('Enter')
  await expect(status).toContainText('4 counters')
  await expect
    .poll(() => mutations.evaluate((m) => m.seen.removed))
    .toBeGreaterThan(0)
  expect(await mutations.evaluate((m) => m.seen.added)).toBeGreaterThan(0)
  await mutations.evaluate((m) => m.close())
  expect(await liveText()).toBe(1)
  await field.fill('8')
  await expect(status).toHaveText('')
  await field.press('Enter')
  const success = page.locator('[data-prediction="correct"]')
  await expect(success).toBeFocused()
  await expect(success).not.toHaveAttribute('role', /.*/)
  await expect(success).not.toHaveAttribute('aria-live', /.*/)
  await expect(status).toHaveCount(0)
  expect(await liveText()).toBe(0)
  const link = page.getByRole('link', {
    name: 'Build a program in the Laboratory',
  })
  // The link precedes the hint button in document order in every engine.
  expect(
    await link.evaluate((node) =>
      Boolean(
        node.compareDocumentPosition(
          document.querySelector('[data-material-hint] button')!,
        ) & Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ),
  ).toBe(true)
  // WebKit does not Tab to links by default, so the keyboard step skips it.
  if (test.info().project.name !== 'webkit') {
    await page.keyboard.press('Tab')
    await expect(link).toBeFocused()
  }
  await open()
  await page.getByRole('textbox', { name: 'Your answer' }).fill('8')
  await page.getByRole('button', { name: 'Check', exact: true }).click()
  await expect(page.locator('[data-prediction="correct"]')).toBeFocused()
})
