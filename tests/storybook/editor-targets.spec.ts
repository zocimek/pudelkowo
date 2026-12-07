import { expect, test, type Page } from '@playwright/test'
import { catalog } from './deployment'

function build(args: string, locale: 'pl' | 'en' = 'en') {
  return (
    catalog +
    'iframe.html?' +
    new URLSearchParams({
      id: 'screens-laboratory--build',
      viewMode: 'story',
      globals: 'locale:' + locale + ';theme:light',
      args,
    })
  )
}

async function checkControls(page: Page, minimum: number) {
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
        await page.getByRole('option', { name: 'końca', exact: true }).click()
        await expect(destination).toHaveText('końca')
        await expect(destination.locator('[lang=pl]')).toHaveText('końca')
        await expect(
          page
            .getByRole('combobox', { name: 'Instruction · Line 02' })
            .locator('[lang=pl]'),
        ).toHaveText('Jeżeli')
        const minimum = kind === 'mouse' ? 24 : 48
        await checkControls(page, minimum)
        await page.setViewportSize({ width: 320, height: 568 })
        await page.addStyleTag({ content: 'html {font-size:200% !important}' })
        await checkControls(page, minimum)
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
        await checkControls(page, minimum)
        await page.getByRole('tab', { name: 'Execution', exact: true }).click()
        await expect(
          page
            .locator('[data-labor-anatomy=trace] li')
            .first()
            .locator('[lang=pl]'),
        ).toHaveText('Jeżeli A = -999999 skocz do 4 inaczej skocz do końca')
      } finally {
        await browser.close()
      }
    },
  )
}

test('a removed jump destination keeps Polish program text and an English repair message', async ({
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
    .locator('[lang=pl]')
  await expect(instruction).toHaveText(
    'Jeżeli A = 2 skocz do [Brak linii] inaczej skocz do 3',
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
  const first = page.getByRole('button', { name: 'Wczytaj do', exact: true })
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
