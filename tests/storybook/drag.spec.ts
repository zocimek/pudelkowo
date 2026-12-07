import { expect, test, type Locator, type Page } from '@playwright/test'
import { catalog } from './deployment'

function screen(id: string, locale: string, theme: string, args = '') {
  return (
    catalog +
    'iframe.html?' +
    new URLSearchParams({
      id: 'screens-laboratory--' + id,
      viewMode: 'story',
      globals: 'locale:' + locale + ';theme:' + theme,
      args,
    })
  )
}

const program = (page: Page) => page.locator('[data-labor-program]')
const lines = (page: Page) =>
  program(page).locator(':scope > li[data-selected]')
const palette = (page: Page, name: string) =>
  page
    .locator('[data-instruction-palette]')
    .getByRole('button', { name, exact: true })
const preview = (page: Page) => page.locator('[data-program-drag-preview]')
const marker = (page: Page, index: number) =>
  page.locator('[data-drop-index="' + index + '"]')

async function point(item: Locator, fraction = 0.5) {
  const box = await item.boundingBox()
  if (!box) throw new Error('The drag target is outside the rendered document')
  return { x: box.x + box.width / 2, y: box.y + box.height * fraction }
}
async function startDrag(page: Page, source: Locator) {
  await source.scrollIntoViewIfNeeded()
  const { x, y } = await point(source)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 10, y, { steps: 3 })
  await expect(preview(page)).toBeVisible()
}
async function movePointerTo(page: Page, target: Locator, fraction: number) {
  const { x, y } = await point(target, fraction)
  await page.mouse.move(x, y, { steps: 12 })
}
async function moveToGap(page: Page, index: number) {
  const rows = lines(page)
  const count = await rows.count()
  if (count) {
    // Follow the rendered instruction while an earlier gap opens on the way.
    const target = rows
      .nth(Math.min(index, count - 1))
      .locator('[data-drop-before]')
    const fraction = index === count ? 0.85 : 0.15
    await movePointerTo(page, target, fraction)
    await expect
      .poll(async () => {
        // The list can scroll under the pointer. Follow the actual visible instruction.
        const { x, y } = await point(target, fraction)
        await page.mouse.move(x, y)
        return marker(page, index).isVisible()
      })
      .toBe(true)
  } else {
    await movePointerTo(page, program(page), 0.5)
  }
  await expect(marker(page, index)).toBeVisible()
  const destination = await point(marker(page, index))
  await page.mouse.move(destination.x, destination.y)
}
async function insertAt(page: Page, source: Locator, index: number) {
  await startDrag(page, source)
  await moveToGap(page, index)
  await page.mouse.up()
  await expect(preview(page)).toHaveCount(0)
  await expect(page.locator('[data-drop-index]')).toHaveCount(0)
}
const selected = (page: Page, index: number) =>
  lines(page).nth(index).locator('[data-row-selector]')
const verbs = (page: Page) =>
  lines(page)
    .locator('[data-row-sentence]')
    .getByRole('combobox', { name: /^(Instruction|Instrukcja) · / })

for (const [locale, theme] of [
  ['pl', 'dark'],
  ['en', 'light'],
] as const) {
  test(
    'insert before, between and after rows, move a jump destination and append from the keyboard in ' +
      locale,
    async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 1280 })
      await page.goto(screen('build', locale, theme, 'preset:branchTrue'))
      const labels =
        locale === 'pl'
          ? {
              newline: 'Przejdź do nowej linii',
              read: 'Wczytaj do',
              if: 'Jeżeli',
              print: 'Wypisz pudełko',
              text: 'Wypisz napis',
              set: 'Ustaw',
              decrease: 'Zmniejsz',
              jump: 'Skocz do',
            }
          : {
              newline: 'Start a new line',
              read: 'Read into',
              if: 'If',
              print: 'Print box',
              text: 'Print text',
              set: 'Set',
              decrease: 'Decrease',
              jump: 'Jump to',
            }
      const line = (n: number) => (locale === 'pl' ? String(n) : 'line ' + n)
      const rows = lines(page)
      const target = rows.nth(1).getByRole('combobox', {
        name: locale === 'pl' ? /^Jeśli tak/ : /^If true/,
      })
      await expect(target).toHaveText(line(4))
      const alternative = page.getByRole('combobox', {
        name: locale === 'pl' ? /^W przeciwnym razie/ : /^Otherwise/,
      })
      await expect(alternative).toHaveText(line(3))

      const operand = rows.nth(1).getByRole('textbox')
      const origin = await point(operand)
      await page.mouse.move(origin.x, origin.y)
      await page.mouse.down()
      await page.mouse.move(origin.x + 14, origin.y, { steps: 4 })
      await expect(preview(page)).toHaveCount(0)
      await page.mouse.up()
      await expect(operand).toHaveValue('2')
      await expect(rows).toHaveCount(4)

      await startDrag(page, palette(page, labels.newline))
      await expect(preview(page)).toHaveText(labels.newline)
      await expect(preview(page)).toHaveAttribute('lang', locale)
      const announcements = page
        .locator('[aria-live="polite"]')
        .filter({ hasText: labels.newline })
      await expect(announcements).toHaveText(
        (locale === 'pl' ? 'Przenoszenie' : 'Dragging') +
          ' · ' +
          labels.newline,
      )
      await page.keyboard.press('Escape')
      await page.mouse.up()
      await expect(rows).toHaveCount(4)

      const task = page.locator('[data-labor-anatomy=task] > details')
      await expect(task).toHaveJSProperty('open', true)
      await insertAt(page, palette(page, labels.newline), 0)
      await expect(selected(page, 0)).toBeFocused()
      // Keep the growing program's last drop target within the pointer viewport.
      await task.locator('summary').click()
      await expect(task).toHaveJSProperty('open', false)
      await insertAt(page, palette(page, labels.text), 4)
      await expect(selected(page, 4)).toBeFocused()
      await insertAt(page, palette(page, labels.set), 6)
      await expect(selected(page, 6)).toBeFocused()
      const expected = [
        labels.newline,
        labels.read,
        labels.if,
        labels.print,
        labels.text,
        labels.print,
        labels.set,
      ]
      await expect(verbs(page)).toHaveText(expected)
      const condition = page.getByRole('combobox', {
        name: locale === 'pl' ? /^Jeśli tak/ : /^If true/,
      })
      await expect(condition).toHaveText(line(6))
      await expect(alternative).toHaveText(line(4))

      const movedId = await selected(page, 5).getAttribute('data-row-selector')
      await insertAt(page, rows.nth(5).locator('[data-row-grip]'), 2)
      await expect(condition).toHaveText(line(3))
      await expect(alternative).toHaveText(line(5))
      await expect(selected(page, 2)).toHaveAttribute(
        'data-row-selector',
        movedId!,
      )
      await expect(selected(page, 2)).toBeFocused()
      await insertAt(page, rows.nth(2).locator('[data-row-grip]'), 7)
      await expect(condition).toHaveText(line(7))
      await expect(alternative).toHaveText(line(4))
      await expect(selected(page, 6)).toHaveAttribute(
        'data-row-selector',
        movedId!,
      )
      await expect(selected(page, 6)).toBeFocused()

      await selected(page, 0).press('Enter')
      await palette(page, labels.decrease).press('Enter')
      await expect(rows).toHaveCount(8)
      await expect(verbs(page).last()).toHaveText(labels.decrease)
      await expect(selected(page, 7)).toBeFocused()
      await expect(selected(page, 7)).toHaveAttribute('aria-pressed', 'true')
      await selected(page, 0).click()
      await palette(page, labels.jump).click()
      await expect(rows).toHaveCount(9)
      await expect(verbs(page).last()).toHaveText(labels.jump)
      await expect(selected(page, 8)).toBeFocused()
      await expect(condition).toHaveText(line(7))
    },
  )
}

test('escape, release outside and dropping a row back in place keep the recorded step and verdict', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1100 })
  await page.goto(
    screen('check', 'en', 'dark', 'preset:beforeRepair;saveState:saved'),
  )
  const replay = page.getByRole('button', {
    name: 'Replay this case · 2',
    exact: true,
  })
  await replay.click()
  await page.getByRole('button', { name: 'Step', exact: true }).click()
  const effect = page.locator('[data-step-effect]')
  await expect(effect).toContainText('A 0 → 2')
  const observed = await effect.innerText()
  await page
    .getByRole('button', { name: 'Return to editing', exact: true })
    .click()
  const controls = program(page).locator('[data-row-selector]')
  const initialIds = await controls.evaluateAll((items) =>
    items.map((item) => item.getAttribute('data-row-selector')),
  )
  const list = program(page)
  const idleHeight = (await list.boundingBox())!.height
  const rowHeight = (await lines(page)
    .first()
    .locator('[data-drop-before]')
    .boundingBox())!.height
  await expect(list.locator('[data-drop-slot]')).toHaveCount(0)
  await startDrag(page, palette(page, 'Set'))
  await expect(preview(page)).toHaveText('Set')
  expect((await list.boundingBox())!.height).toBe(idleHeight)
  await movePointerTo(page, lines(page).first(), 0.15)
  const insertion = marker(page, 0)
  await expect(insertion).toHaveText('Insert here')
  const box = (await insertion.boundingBox())!
  expect(box.height).toBeGreaterThanOrEqual(rowHeight * 0.9)
  expect(box.height).toBeLessThanOrEqual(rowHeight * 1.1)
  for (const child of await insertion.locator(':scope > *').all()) {
    const rect = (await child.boundingBox())!
    expect(
      Math.abs(rect.y + rect.height / 2 - (box.y + box.height / 2)),
    ).toBeLessThan(1)
  }
  expect((await list.boundingBox())!.height).toBeCloseTo(
    idleHeight + box.height,
    0,
  )
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await expect(preview(page)).toHaveCount(0)
  await expect(list.locator('[data-drop-slot]')).toHaveCount(0)
  expect((await list.boundingBox())!.height).toBe(idleHeight)

  await startDrag(page, lines(page).first().locator('[data-row-grip]'))
  await moveToGap(page, 4)
  await page.mouse.move(2, 2, { steps: 10 })
  await expect(page.locator('[data-drop-index]')).toHaveCount(0)
  await page.mouse.up()
  await expect(preview(page)).toHaveCount(0)

  await startDrag(page, lines(page).nth(1).locator('[data-row-grip]'))
  await movePointerTo(page, lines(page).nth(1), 0.2)
  await page.mouse.up()
  await expect(preview(page)).toHaveCount(0)
  expect(
    await controls.evaluateAll((items) =>
      items.map((item) => item.getAttribute('data-row-selector')),
    ),
  ).toEqual(initialIds)
  await expect(
    page.getByText('Saved on this device', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByText('Program changed. It will run from the beginning.', {
      exact: true,
    }),
  ).toHaveCount(0)
  await page.getByRole('tab', { name: 'Execution', exact: true }).click()
  await expect(effect).toHaveText(observed, { useInnerText: true })
  await page.getByRole('tab', { name: 'Results', exact: true }).click()
  await expect(replay).toBeEnabled()
  await expect(
    page.getByText('The program changed. Check again to update this result.', {
      exact: true,
    }),
  ).toHaveCount(0)
})

test('a pointer held over the newly expanded part of the last row keeps its insertion slot', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1280 })
  await page.goto(screen('build', 'en', 'light', 'preset:branchTrue'))
  const list = program(page)
  const rows = lines(page)
  const last = rows.last().locator('[data-drop-before]')
  await expect(rows).toHaveCount(4)
  const originalBottom = await list.evaluate(
    (el) => el.getBoundingClientRect().bottom,
  )

  await startDrag(page, palette(page, 'Print text'))
  await moveToGap(page, 3)
  const insertion = marker(page, 3)
  const bounds = await last.boundingBox()
  if (!bounds) throw new Error('The last instruction must be visible')
  const top = Math.max(bounds.y, originalBottom)
  const mid = bounds.y + bounds.height / 2
  expect(top).toBeLessThan(mid)
  // Hold in the top half of the same row, beyond the list's pre-drag bounds.
  await page.mouse.move(bounds.x + bounds.width / 2, (top + mid) / 2)
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  )
  await expect(insertion).toBeVisible()
  const destination = await point(insertion)
  await page.mouse.move(destination.x, destination.y)
  await page.mouse.up()
  await expect(rows).toHaveCount(5)
  await expect(verbs(page).nth(3)).toHaveText('Print text')
  await expect(selected(page, 3)).toBeFocused()
})

test('releasing over the source palette button cancels and the next click appends exactly once', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1100 })
  await page.goto(screen('build', 'pl', 'light', 'preset:branchTrue'))
  const source = palette(page, 'Ustaw')
  await startDrag(page, source)
  await moveToGap(page, 0)
  await movePointerTo(page, source, 0.5)
  await expect(page.locator('[data-drop-index]')).toHaveCount(0)
  await page.mouse.up()
  await expect(preview(page)).toHaveCount(0)
  await expect(lines(page)).toHaveCount(4)
  await source.click()
  await expect(lines(page)).toHaveCount(5)
  await expect(verbs(page).last()).toHaveText('Ustaw')
  await expect(selected(page, 4)).toBeFocused()
})

test('dragging the first instruction into an empty program selects it', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto(screen('empty-program', 'en', 'light'))
  await expect(lines(page)).toHaveCount(0)
  const empty = program(page)
  const restHeight = (await empty.boundingBox())!.height
  const inputOffset = () =>
    page
      .locator('[data-labor-input]')
      .evaluate((el) => el.getBoundingClientRect().top + scrollY)
  const restInputOffset = await inputOffset()
  await startDrag(page, palette(page, 'Read into'))
  expect((await empty.boundingBox())!.height).toBe(restHeight)
  expect(await inputOffset()).toBe(restInputOffset)
  await moveToGap(page, 0)
  await page.mouse.up()
  await expect(preview(page)).toHaveCount(0)
  await expect(verbs(page)).toHaveText(['Read into'])
  await expect(selected(page, 0)).toBeFocused()
})

test('holding a grip at the viewport edge scrolls through a long program and drops the original row', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 700 })
  await page.goto(screen('long-program', 'pl', 'dark'))
  const rows = lines(page)
  await expect(rows).toHaveCount(25)
  const first = await selected(page, 0).getAttribute('data-row-selector')
  await startDrag(page, rows.first().locator('[data-row-grip]'))
  const before = await page.evaluate(() => window.scrollY)
  const { x } = await point(rows.first())
  await page.mouse.move(x, 695, { steps: 14 })
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThan(before + 150)
  // Only release the edge once the entire destination is safely on-screen.
  await expect
    .poll(async () => {
      const bottom = await rows
        .last()
        .evaluate((el) => el.getBoundingClientRect().bottom)
      return bottom < 620
    })
    .toBe(true)
  await moveToGap(page, 25)
  await page.mouse.up()
  await expect(rows).toHaveCount(25)
  await expect(selected(page, 24)).toHaveAttribute('data-row-selector', first!)
  await expect(selected(page, 24)).toBeFocused()
})
