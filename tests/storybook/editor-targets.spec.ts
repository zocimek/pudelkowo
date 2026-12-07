import { expect, test, type Locator, type Page } from '@playwright/test'
import { catalog } from './deployment'

function build(
  args: string,
  locale: 'pl' | 'en' = 'en',
  theme: 'light' | 'dark' = 'light',
) {
  return (
    catalog +
    'iframe.html?' +
    new URLSearchParams({
      id: 'screens-laboratory--build',
      viewMode: 'story',
      globals: 'locale:' + locale + ';theme:' + theme,
      args,
    })
  )
}

async function checkControls(
  page: Page,
  minimum: number,
  paletteLayout: 'sidebar' | 'disclosure',
) {
  const palette = page.locator('[data-instruction-palette]')
  await expect(palette).toHaveCount(1)
  if (paletteLayout === 'disclosure') {
    const disclosure = page.locator('[data-labor-palette]')
    await expect(disclosure.locator('summary')).toBeVisible()
    if (!(await disclosure.evaluate((node: HTMLDetailsElement) => node.open))) {
      await disclosure.locator('summary').click()
    }
  }
  await expect(palette.getByRole('button').first()).toBeVisible()
  const selected = page.locator('[data-labor-program] li[data-selected=true]')
  const problems = await selected.evaluate((row, size) => {
    const issues: string[] = []
    const box = row.getBoundingClientRect()
    const targets = Array.from(
      row.querySelectorAll<HTMLElement>('button,select,input,[data-row-grip]'),
    )
    const rects = targets.map((el) => el.getBoundingClientRect())
    for (const [i, el] of targets.entries()) {
      const r = rects[i]!
      const name = el.getAttribute('aria-label') ?? el.title
      if (r.width < size || r.height < size)
        issues.push(name + ': small or hidden')
      if (
        r.left < box.left ||
        r.right > box.right ||
        r.top < box.top ||
        r.bottom > box.bottom
      )
        issues.push(name + ': outside the row')
      if (
        rects
          .slice(i + 1)
          .some(
            (other) =>
              r.left < other.right &&
              other.left < r.right &&
              r.top < other.bottom &&
              other.top < r.bottom,
          )
      )
        issues.push(name + ': overlapping targets')
      const svg = el.querySelector('svg')
      if (svg) {
        const glyph = svg.getBoundingClientRect()
        if (glyph.width !== 16 || glyph.height !== 16)
          issues.push(name + ': resized glyph')
      }
    }
    const grip = row.querySelector('[data-row-grip]')!.getBoundingClientRect()
    if (grip.width !== size || grip.height !== size)
      issues.push('grip: wrong density')
    return issues
  }, minimum)
  expect(problems).toEqual([])
  await expect(
    selected.locator(
      '[data-row-tools] svg, fieldset > button[data-icon-only] svg',
    ),
  ).toHaveCount(4)
  const ordinary = page.locator(
    '[data-labor-actions] button, [data-instruction-palette] button, [data-labor-input] input, [data-labor-modes] button',
  )
  expect(
    await ordinary.evaluateAll((elements) =>
      elements.every((el) => {
        const r = el.getBoundingClientRect()
        return r.width >= 48 && r.height >= 48
      }),
    ),
  ).toBe(true)
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()!.width)
}

for (const kind of ['mouse', 'touch', 'hybrid'] as const) {
  test(
    'Build target geometry and keyboard edits with ' + kind,
    async ({ playwright }) => {
      const browser = await playwright.chromium.launch({
        args:
          kind === 'hybrid'
            ? ['--blink-settings=primaryPointerType=4,availablePointerTypes=6']
            : [],
      })
      try {
        const page = await browser.newPage({ hasTouch: kind === 'touch' })
        await page.goto(build('preset:branchTrue'))
        await page.locator('[data-labor-program]').waitFor()
        await page.evaluate(() => document.fonts.ready)
        expect(
          await page.evaluate(() => [
            matchMedia('(pointer: fine)').matches,
            matchMedia('(any-pointer: coarse)').matches,
          ]),
        ).toEqual([kind !== 'touch', kind !== 'mouse'])

        const line = page.getByRole('button', { name: 'Line 02', exact: true })
        await line.press('Space')
        await expect(line).toHaveAttribute('aria-pressed', 'true')
        const operand = page.getByRole('textbox', { name: 'Operand · Line 02' })
        const destination = page.getByRole('combobox', {
          name: 'Otherwise · Line 02',
        })
        await operand.fill('-999999')
        await destination.click()
        await page.getByRole('option', { name: 'the end', exact: true }).click()
        await expect(destination).toHaveText('the end')
        await expect(destination.locator('[lang=en]')).toHaveText('the end')
        await expect(
          page
            .getByRole('combobox', { name: 'Instruction · Line 02' })
            .locator('[lang=en]'),
        ).toHaveText('If')
        const minimum = kind === 'mouse' ? 24 : 48
        await checkControls(page, minimum, 'sidebar')
        await page.setViewportSize({ width: 320, height: 568 })
        await page.addStyleTag({ content: 'html {font-size:200% !important}' })
        await checkControls(page, minimum, 'disclosure')
        await operand.press('End')
        await expect(operand).toBeFocused()
        await expect(operand).toHaveValue('-999999')
        await page
          .getByRole('button', { name: 'Move up · Line 02' })
          .press('Enter')
        await expect(
          page.getByRole('button', { name: 'Line 01', exact: true }),
        ).toBeFocused()
        await expect(
          page.getByRole('textbox', { name: 'Operand · Line 01' }),
        ).toHaveValue('-999999')
        await checkControls(page, minimum, 'disclosure')
        await page.getByRole('tab', { name: 'Execution', exact: true }).click()
        await expect(
          page
            .locator('[data-labor-anatomy=trace] li')
            .first()
            .locator('[lang=en]'),
        ).toHaveText(
          'If A = -999999 then jump to line 4 otherwise jump to the end',
        )
      } finally {
        await browser.close()
      }
    },
  )
}

test('a removed jump destination localizes the program text and the repair message', async ({
  page,
}) => {
  await page.goto(build('preset:branchTrue'))
  await page.getByRole('button', { name: 'Remove · Line 04' }).click()
  const target = page.getByRole('combobox', { name: 'If true · Line 02' })
  const selected = target.locator('[lang=en]')
  await expect(selected).toHaveText('Missing line')
  await expect(selected).toHaveAttribute('lang', 'en')
  await expect(target).toHaveAccessibleDescription(
    'Line 02 · Choose an existing line or End.',
  )
  await page.getByRole('tab', { name: 'Execution', exact: true }).click()
  const instruction = page
    .locator('[data-labor-anatomy=trace] li')
    .nth(1)
    .locator('[lang=en]')
  await expect(instruction).toHaveText(
    'If A = 2 then jump to [Missing line] otherwise jump to line 3',
  )
})

test('keyboard context switching preserves the trace number column', async ({
  page,
}) => {
  await page.goto(build('preset:branchTrue'))
  const buildTab = page.getByRole('tab', { name: 'Build' })
  await buildTab.focus()
  await buildTab.press('ArrowRight')
  const execution = page.getByRole('tab', { name: 'Execution' })
  await expect(execution).toBeFocused()
  await expect(execution).toHaveAttribute('aria-selected', 'true')
  await page.getByRole('button', { name: 'Step', exact: true }).click()
  const trace = page.locator('[data-labor-anatomy=trace]')
  await expect(trace.locator('[data-executed=true]')).toHaveCount(1)
  await expect(trace.locator('[aria-current=step]')).toHaveCount(1)
  const columns = await trace
    .locator('[data-row-number]')
    .evaluateAll((nodes) =>
      nodes.map((node) => node.getBoundingClientRect().left),
    )
  expect(new Set(columns).size).toBe(1)
  await execution.focus()
  await execution.press('ArrowLeft')
  await expect(buildTab).toBeFocused()
  await expect(buildTab).toHaveAttribute('aria-selected', 'true')
})

test('confirming an empty program returns keyboard focus to the first palette choice after the dialog unmounts', async ({
  page,
}) => {
  await page.goto(build('preset:scratch'))
  const clear = page.getByRole('button', { name: 'Start empty', exact: true })
  await clear.press('Enter')
  const dialog = page.getByRole('alertdialog')
  await dialog.getByRole('button', { name: 'Start empty' }).press('Enter')
  await expect(dialog).toHaveCount(0)
  await expect(
    page.getByText('Your program is empty. Add its first instruction.'),
  ).toBeVisible()
  const first = page.getByRole('button', { name: 'Read into', exact: true })
  await expect(first).toBeFocused()
  // Verify the settled destination after the dialog's deferred focus restoration.
  await page.evaluate(
    () =>
      new Promise<void>((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => done())),
      ),
  )
  await expect(first).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(
    page.getByRole('button', { name: 'Line 01', exact: true }),
  ).toBeFocused()
})
for (const locale of ['pl', 'en'] as const) {
  test(
    'the playback-speed label is visible and every selected view has a panel Tab stop in ' +
      locale,
    async ({ page }) => {
      await page.goto(build('preset:repaired', locale))
      const tabs = page.getByRole('tab')
      await expect(tabs).toHaveCount(3)
      for (const tab of await tabs.all()) {
        await tab.click()
        await tab.press('Tab')
        await expect(page.getByRole('tabpanel')).toBeFocused()
      }
      await page.getByRole('tab').nth(1).click()
      const label = locale === 'pl' ? 'Tempo pokazu' : 'Playback speed'
      const speed = page.getByRole('combobox', { name: label })
      await expect(page.getByText(label, { exact: true })).toBeVisible()
      await expect(speed).toHaveAccessibleName(label)
      await speed.press('Space')
      await expect(page.getByRole('listbox')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(speed).toBeFocused()
    },
  )
}

test.describe('dragging with touch', () => {
  test.use({ hasTouch: true })
  for (const [width, height] of [
    [320, 568],
    [768, 1024],
  ] as const) {
    test(
      'drag from palette and row grips, tap an operand and move with an arrow at ' +
        width,
      async ({ page }) => {
        await page.setViewportSize({ width, height })
        await page.goto(
          build('preset:empty', 'pl', width === 320 ? 'dark' : 'light'),
        )
        await page.locator('[data-labor-palette] summary').tap()
        const choose = (name: string) =>
          page
            .locator('[data-instruction-palette]')
            .getByRole('button', { name, exact: true })
        const list = page.locator('[data-labor-program]')
        const rows = list.locator(':scope > li[data-selected]')
        const touch = await page.context().newCDPSession(page)

        async function moveTouch(
          start: { x: number; y: number },
          end: { x: number; y: number },
        ) {
          await touch.send('Input.dispatchTouchEvent', {
            type: 'touchStart',
            touchPoints: [start],
          })
          for (let i = 1; i <= 12; i++) {
            await touch.send('Input.dispatchTouchEvent', {
              type: 'touchMove',
              touchPoints: [
                {
                  x: start.x + ((end.x - start.x) * i) / 12,
                  y: start.y + ((end.y - start.y) * i) / 12,
                },
              ],
            })
          }
        }

        async function dragToFirstGap(handle: Locator, target: Locator) {
          const source = await handle.boundingBox()
          const destination = await target.boundingBox()
          if (!source || !destination)
            throw new Error('Both touch targets must be rendered')
          const start = {
            x: source.x + source.width / 2,
            y: source.y + source.height / 2,
          }
          const end = {
            x: destination.x + destination.width / 2,
            y: destination.y + destination.height * 0.35,
          }
          expect(
            await handle.evaluate(
              (el, point) =>
                el.contains(document.elementFromPoint(point.x, point.y)),
              start,
            ),
          ).toBe(true)
          expect(end.y).toBeLessThan(height)
          await moveTouch(start, end)
          const gap = page.locator('[data-drop-index="0"]')
          let contact = end
          await expect
            .poll(async () => {
              const row = await target.boundingBox()
              if (!row) return false
              contact = {
                x: row.x + row.width / 2,
                y: row.y + row.height * 0.35,
              }
              await touch.send('Input.dispatchTouchEvent', {
                type: 'touchMove',
                touchPoints: [contact],
              })
              return gap.isVisible()
            })
            .toBe(true)
          const preview = page.locator('[data-program-drag-preview]')
          await expect(preview).toBeInViewport()
          const shape = await preview.boundingBox()
          if (!shape)
            throw new Error('The active instruction preview must be visible')
          const distanceToPreview = Math.hypot(
            Math.max(shape.x - contact.x, contact.x - shape.x - shape.width, 0),
            Math.max(
              shape.y - contact.y,
              contact.y - shape.y - shape.height,
              0,
            ),
          )
          expect(distanceToPreview).toBeLessThan(64)
          await touch.send('Input.dispatchTouchEvent', {
            type: 'touchEnd',
            touchPoints: [],
          })
        }

        const choice = choose('Jeżeli')
        await choice.evaluate((el) => el.scrollIntoView({ block: 'start' }))
        await dragToFirstGap(choice.locator('[data-palette-grip]'), list)
        await expect(rows).toHaveCount(1)
        await expect(rows.first().locator('[data-row-selector]')).toBeFocused()
        const operation = rows
          .first()
          .getByRole('combobox', { name: 'Instrukcja · Linia 01' })
        await expect(operation).toHaveText('Jeżeli')
        const operand = rows
          .first()
          .getByRole('combobox', { name: /Źródło argumentu/ })
        await operand.tap()
        await page.getByRole('option', { name: 'Pudełko C', exact: true }).tap()
        await expect(operand).toHaveText('C')
        await choose('Skocz do').getByText('Skocz do').tap()
        await expect(rows).toHaveCount(2)
        await rows
          .first()
          .evaluate((el) => el.scrollIntoView({ block: 'start' }))
        await dragToFirstGap(
          rows.last().locator('[data-row-grip]'),
          rows.first(),
        )
        await expect(operation).toHaveText('Skocz do')
        await expect(rows.first().locator('[data-row-selector]')).toBeFocused()
        await rows
          .first()
          .getByRole('button', { name: 'Przenieś niżej · Linia 01' })
          .tap()
        await expect(operation).toHaveText('Jeżeli')
        await expect(operand).toHaveText('C')
        await expect(rows.last().locator('[data-row-selector]')).toBeFocused()

        // Swiping a palette label scrolls the page without picking up its instruction.
        const firstChoice = choose('Wczytaj do').getByText('Wczytaj do')
        await firstChoice.evaluate((el) =>
          el.scrollIntoView({ block: 'center' }),
        )
        const startY = await page.evaluate(() => window.scrollY)
        const label = await firstChoice.boundingBox()
        if (!label) throw new Error('The palette label must be visible')
        const start = {
          x: label.x + label.width / 2,
          y: label.y + label.height / 2,
        }
        await moveTouch(start, { x: start.x, y: start.y - 100 })
        await expect(page.locator('[data-program-drag-preview]')).toHaveCount(0)
        await touch.send('Input.dispatchTouchEvent', {
          type: 'touchEnd',
          touchPoints: [],
        })
        await expect
          .poll(() => page.evaluate(() => window.scrollY))
          .toBeGreaterThan(startY)
        await expect(rows).toHaveCount(2)
      },
    )
  }
})

test('the palette moves before the editor when enlarged text consumes its desktop column', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(build('preset:repaired'))
  const sidebar = page.locator(
    "[data-labor-grid='build'] > [data-instruction-palette]",
  )
  await expect(sidebar.getByRole('button')).toHaveCount(9)
  const enlarged = await page.addStyleTag({
    content: 'html {font-size:200% !important}',
  })
  const disclosure = page.locator('[data-labor-palette]')
  const editor = page.locator("[data-labor-anatomy='editor']")
  await expect(disclosure.locator('summary')).toBeVisible()
  expect(
    await disclosure.evaluate((el) =>
      el.nextElementSibling?.getAttribute('data-labor-anatomy'),
    ),
  ).toBe('editor')
  await expect(sidebar).toHaveCount(0)
  await disclosure.locator('summary').press('Enter')
  const insert = disclosure.getByRole('button', {
    name: 'Print text',
    exact: true,
  })
  const lines = editor.locator('[data-labor-program] > li[data-selected]')
  const count = await lines.count()
  await insert.press('Enter')
  await expect(lines).toHaveCount(count + 1)
  await enlarged.evaluate((el) => el.parentNode?.removeChild(el))
  await expect(sidebar.getByRole('button')).toHaveCount(9)
  await expect(disclosure).toHaveCount(0)
  await expect(lines).toHaveCount(count + 1)
})

test('palette focus follows the same instruction or disclosure across layout changes', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(build('preset:repaired'))
  const buttons = page.locator('[data-instruction-palette]').getByRole('button')
  const opcode = page.getByRole('button', { name: 'If', exact: true })
  const disclosure = page.locator('[data-labor-palette]')
  await opcode.focus()
  const enlarged = await page.addStyleTag({
    content: 'html {font-size:200% !important}',
  })
  await expect(disclosure.locator('summary')).toBeVisible()
  await expect(opcode).toBeFocused()
  await expect(disclosure).toHaveJSProperty('open', true)
  await enlarged.evaluate((el) => el.parentNode?.removeChild(el))
  await expect(disclosure).toHaveCount(0)
  await expect(opcode).toBeFocused()

  const input = page.locator('[data-labor-input] input')
  await input.focus()
  await page.setViewportSize({ width: 768, height: 900 })
  await expect(disclosure.locator('summary')).toBeVisible()
  await expect(input).toBeFocused()
  await expect(disclosure).toHaveJSProperty('open', false)
  await disclosure.locator('summary').focus()
  await page.setViewportSize({ width: 1440, height: 900 })
  await expect(disclosure).toHaveCount(0)
  await expect(buttons.first()).toBeFocused()
})
