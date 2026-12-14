import { expect, test, type Locator, type Page } from '@playwright/test'
import { catalog } from './deployment'

function story(id: string, locale = 'en', theme = 'dark') {
  return (
    catalog +
    'iframe.html?' +
    new URLSearchParams({
      id: 'screens-laboratory--' + id,
      viewMode: 'story',
      globals: 'locale:' + locale + ';theme:' + theme,
    })
  )
}

async function rect(locator: Locator) {
  return locator.evaluate((node) => {
    const { x, top, bottom, width } = node.getBoundingClientRect()
    return { x, top, bottom, width }
  })
}

async function expectWorkspaceOrder(page: Page) {
  const title = await rect(page.getByRole('heading', { level: 1 }))
  const modes = await rect(page.getByRole('tablist'))
  const task = await rect(page.locator('[data-labor-anatomy=task]'))
  const workspace = await rect(
    page.locator(
      '[data-labor-grid]:visible, [data-labor-anatomy=results]:visible',
    ),
  )
  expect(title.bottom).toBeLessThanOrEqual(modes.top + 1)
  expect(modes.bottom).toBeLessThanOrEqual(task.top + 1)
  expect(task.bottom).toBeLessThanOrEqual(workspace.top + 1)
  expect(task.x).toBeCloseTo(workspace.x, 0)
  expect(task.width).toBeCloseTo(workspace.width, 0)
}

for (const setup of [
  { width: 1440, height: 900, locale: 'en', theme: 'dark', enlarged: false },
  { width: 320, height: 568, locale: 'pl', theme: 'light', enlarged: true },
]) {
  test(
    'the full-width task preserves the workspace at ' + setup.width,
    async ({ page }) => {
      await page.setViewportSize({ width: setup.width, height: setup.height })
      await page.goto(story('build', setup.locale, setup.theme))
      const panel = page.locator('[data-labor-anatomy=task] > details')
      await expect(panel).toHaveJSProperty('open', true)
      if (setup.enlarged)
        await page.addStyleTag({
          content: 'html { font-size: 200% !important }',
        })
      await page.evaluate(() => document.fonts.ready)
      const editor = page.locator('[data-labor-anatomy=editor]')
      const palette = page.locator(
        '[data-labor-grid=build] > [data-instruction-palette], [data-labor-palette]',
      )
      const editorBefore = await rect(editor)
      const paletteBefore = await rect(palette)
      await expectWorkspaceOrder(page)
      const trigger = panel.locator('summary')
      const label =
        setup.locale === 'pl' ? 'Treść zadania' : 'Task instructions'
      await expect(trigger).toHaveAccessibleName(label)
      const selectedTab = page.getByRole('tab', { selected: true })
      await selectedTab.press('Tab')
      await expect(page.getByRole('tabpanel')).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(trigger).toBeFocused()
      await trigger.press('Space')
      await expect(trigger).toBeFocused()
      await expect(panel).toHaveJSProperty('open', false)
      const brief =
        setup.locale === 'pl'
          ? 'Oblicz łączną liczbę żetonów.'
          : 'Find the total number of counters.'
      await expect(trigger).toHaveAccessibleName(label + ' ' + brief)
      await expect(panel.locator('[data-task-body]')).toBeHidden()
      expect((await rect(editor)).width).toBeCloseTo(editorBefore.width, 1)
      expect((await rect(palette)).width).toBeCloseTo(paletteBefore.width, 1)
      expect((await rect(editor)).top).toBeLessThan(editorBefore.top)
      for (const tab of await page.getByRole('tab').all()) {
        await tab.click()
        await expect(tab).toHaveAttribute('aria-selected', 'true')
        await expect(panel).toHaveJSProperty('open', false)
        await expectWorkspaceOrder(page)
      }
      await trigger.press('Enter')
      await expect(panel).toHaveJSProperty('open', true)
      await expect(trigger).toBeFocused()
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(setup.width)
    },
  )
}

test('replaying a failed case keeps the chosen task disclosure, execution and verdict', async ({
  page,
}) => {
  await page.goto(story('check'))
  const panel = page.locator('[data-labor-anatomy=task] > details')
  const trigger = panel.locator('summary')
  const cases = page.locator('[data-labor-cases] li')
  await expect(cases.first()).toBeVisible()
  const verdict = await cases.allTextContents()
  const originalPanel = await panel.elementHandle()
  await expect(panel).toHaveJSProperty('open', true)
  await trigger.press('Space')
  await page.getByRole('button', { name: 'Replay this case · 2' }).click()
  await expect(panel).toHaveJSProperty('open', false)
  const step = page.getByRole('button', { name: 'Step', exact: true })
  await step.click()
  await step.click()
  const effect = page.locator('[data-step-effect]')
  await expect(effect).toContainText('B 0 → 2')
  const next = await page.locator('[data-labor-next]').innerText()
  await trigger.press('Enter')
  await expect(trigger).toBeFocused()
  await expect(panel).toHaveJSProperty('open', true)
  await expect(effect).toContainText('B 0 → 2')
  await expect(page.locator('[data-labor-next]')).toHaveText(next, {
    useInnerText: true,
  })
  await expect(page.locator('[data-labor-input]')).toContainText(
    'Active test input · "2"',
  )
  const execution = page.getByRole('tab', { name: 'Execution' })
  await execution.press('ArrowRight')
  const results = page.getByRole('tab', { name: 'Results' })
  await expect(results).toBeFocused()
  await expect(results).toHaveAttribute('aria-selected', 'true')
  await expect(panel).toHaveJSProperty('open', true)
  expect(await cases.allTextContents()).toEqual(verdict)
  expect(await originalPanel?.evaluate((node) => node.isConnected)).toBe(true)
})

test('the material controls what learners can read and independent programs omit the task', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto(story('extended-task'))
  const task = page.locator('[data-labor-anatomy=task]')
  await expect(
    task.getByRole('heading', { name: 'How does the total change?' }),
  ).toBeVisible()
  await expect(
    task.getByRole('table', {
      name: 'Counters collected after each tray (4 per tray)',
    }),
  ).toBeVisible()
  await expect(task.getByRole('cell')).toHaveText(['4', '8', '12'])
  await expect(task.locator('pre[data-output]')).toHaveText(['12', '27'])
  await expect(task.getByText('Example 2', { exact: true })).toBeVisible()
  await expect(task.locator('[data-task-illustration]')).toBeVisible()
  await page.goto(story('conditional-program'))
  await expect(task.locator('[data-task-body]')).toBeVisible()
  await expect(task.locator('[data-task-illustration]')).toHaveCount(0)
  const operand = page.getByRole('textbox', { name: 'Operand · Line 02' })
  await operand.fill('-007')
  await task.locator('summary').press('Enter')
  await page.getByRole('tab', { name: 'Execution' }).click()
  await page.getByRole('tab', { name: 'Build' }).click()
  await expect(operand).toHaveValue('-007')
  await expect(task.locator('details')).toHaveJSProperty('open', false)
  await page.goto(story('collapsed-task'))
  await expect(task.locator('details')).toHaveJSProperty('open', false)
  await task.locator('summary').press('Enter')
  await expect(task.locator('[data-task-body]')).toBeVisible()
  for (const id of ['empty-program', 'long-program']) {
    await page.goto(story(id))
    await expect(page.getByRole('tab', { name: 'Build' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await expect(task).toHaveCount(0)
    await page.getByRole('tab', { name: 'Execution' }).click()
    await expect(page.locator('[data-labor-anatomy=observation]')).toBeVisible()
    await expect(task).toHaveCount(0)
  }
})

const taskDisclosure = (page: Page) =>
  page.locator('[data-labor-anatomy=task] > details')

test('below the md breakpoint Execution and Results open with the task collapsed', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 })
  await page.goto(story('build'))
  await expect(taskDisclosure(page)).toHaveJSProperty('open', true)
  await page.getByRole('tab', { name: 'Execution', exact: true }).click()
  await expect(taskDisclosure(page)).toHaveJSProperty('open', false)
  await page.getByRole('tab', { name: 'Results', exact: true }).click()
  await expect(taskDisclosure(page)).toHaveJSProperty('open', false)
})

// Measures the step-effect region in one frame: the "Step effect" heading,
// the executed line, its effects and the "Next" line.
const stepRegion = (page: Page) =>
  page.evaluate(() => {
    const rect = (selector: string) => {
      const found = document.querySelectorAll(selector)
      if (found.length !== 1) return null
      const { top, bottom, height } = found[0]!.getBoundingClientRect()
      return height > 0 ? { top, bottom } : null
    }
    return {
      viewport: document.documentElement.clientHeight,
      parts: [
        '[data-labor-anatomy=observation] [data-view-heading]',
        '[data-step-effect] h3',
        '[data-step-effect] strong',
        '[data-effect-note]',
        '[data-labor-next] p',
      ].map(rect),
    }
  })

// Smooth scrolling eases toward its target; Firefox can take over a second to
// cover the last pixel. Measure the reveal only once the scroll position has
// stopped changing for several frames, then assert the settled geometry.
const scrollSettled = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        let last = window.scrollY
        let still = 0
        const started = performance.now()
        const tick = () => {
          if (performance.now() - started > 10_000)
            return reject(new Error('Scrolling did not settle'))
          still = window.scrollY === last ? still + 1 : 0
          last = window.scrollY
          if (still >= 10) return resolve()
          requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      }),
  )

// Assert the settled region and print the measured rectangles on failure.
const expectRegionFits = async (page: Page) => {
  const measured = await stepRegion(page)
  const fits = measured.parts.every(
    (part) =>
      part !== null && part.top >= 0 && part.bottom <= measured.viewport,
  )
  const scroll = await page.evaluate(() => window.scrollY)
  const trace = await page.evaluate(
    () => (window as unknown as { trace?: unknown[] }).trace ?? null,
  )
  expect(fits, JSON.stringify({ scroll, ...measured, trace })).toBe(true)
}

for (const [locale, execution, step, heading, line] of [
  ['pl', 'Wykonanie', 'Krok', 'Efekt kroku', 'Linia 2'],
  ['en', 'Execution', 'Step', 'Step effect', 'Line 2'],
] as const)
  for (const path of [
    'from Build',
    'via Execution',
    'via Execution with the heading scrolled away',
  ] as const)
    test(`on a 320 × 568 screen the effect heading through the next line fits after Step ${path} (${locale})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 320, height: 568 })
      await page.goto(
        catalog +
          'iframe.html?id=screens-laboratory--build&viewMode=story&globals=locale:' +
          locale +
          ';theme:light',
      )
      const stepButton = page.getByRole('button', { name: step, exact: true })
      const effectHeading = page.getByRole('heading', {
        name: heading,
        exact: true,
      })
      if (path === 'from Build') {
        // Playwright's click scrolls Step into view first, which hid the fold
        // overflow QA saw; activate it from the top of the page instead.
        await page.evaluate(() => window.scrollTo(0, 0))
        await stepButton.dispatchEvent('click')
        await expect(effectHeading).toBeFocused()
      } else {
        await page.getByRole('tab', { name: execution, exact: true }).click()
        if (path === 'via Execution') await stepButton.click()
        else {
          await effectHeading.evaluate((el) =>
            window.scrollBy(0, el.getBoundingClientRect().top + 10),
          )
          const before = (await stepRegion(page)).parts[0]!
          expect(before.top).toBeLessThan(0)
          const control = (await stepButton.boundingBox())!
          expect(control.y + control.height).toBeLessThanOrEqual(568)
          await stepButton.dispatchEvent('click')
        }
      }
      await expect(page.locator('[data-step-effect]')).toContainText('A 0 → 4')
      await expect(page.locator('[data-labor-next] p')).toContainText(line)
      await scrollSettled(page)
      await expectRegionFits(page)
    })

// Records the behavior of every window.scrollBy call the page makes.
async function recordScrolls(page: Page) {
  await page.evaluate(() => {
    const seen: string[] = []
    const original = window.scrollBy.bind(window)
    window.scrollBy = ((options: ScrollToOptions) => {
      seen.push(String(options.behavior))
      original(options)
    }) as typeof window.scrollBy
    ;(window as unknown as { seen: string[] }).seen = seen
  })
  return () =>
    page.evaluate(() => (window as unknown as { seen: string[] }).seen)
}

test('a near fit at 320 × 271 shows the effect heading through the next line after Step from Build (pl)', async ({
  page,
}) => {
  // TEMP diagnostics for the hosted Firefox overshoot.
  await page.addInitScript(() => {
    const w = window as unknown as { trace: unknown[] }
    w.trace = []
    const by = window.scrollBy.bind(window)
    const frame = (n: number, t0: number) => {
      const h = document.querySelector(
        '[data-labor-anatomy=observation] [data-view-heading]',
      )
      const nx = document.querySelector('[data-labor-next]')
      w.trace.push({
        t: Math.round(performance.now() - t0),
        y: window.scrollY,
        h: h
          ? Math.round(h.getBoundingClientRect().top + window.scrollY)
          : null,
        n: nx
          ? Math.round(nx.getBoundingClientRect().bottom + window.scrollY)
          : null,
        sh: document.documentElement.scrollHeight,
        f: document.activeElement?.tagName,
      })
      if (n < 90) requestAnimationFrame(() => frame(n + 1, t0))
    }
    window.scrollBy = ((o: ScrollToOptions) => {
      w.trace.push({ scrollBy: o })
      frame(0, performance.now())
      by(o)
    }) as typeof window.scrollBy
    window.addEventListener('scroll', () => {
      if (w.trace.length < 3) w.trace.push({ earlyScroll: window.scrollY })
    })
  })
  await page.setViewportSize({ width: 320, height: 271 })
  await page.goto(
    catalog +
      'iframe.html?id=screens-laboratory--build&viewMode=story&globals=locale:pl;theme:light',
  )
  await page.evaluate(() => window.scrollTo(0, 0))
  await page
    .getByRole('button', { name: 'Krok', exact: true })
    .dispatchEvent('click')
  await expect(
    page.getByRole('heading', { name: 'Efekt kroku', exact: true }),
  ).toBeFocused()
  const { viewport, parts } = await stepRegion(page)
  const region = parts[4]!.bottom - parts[0]!.top
  expect(region).toBeLessThanOrEqual(viewport)
  await scrollSettled(page)
  await expectRegionFits(page)
})

test('a focus scroll applied after the reveal measured does not overshoot the near fit (pl)', async ({
  page,
}) => {
  // Hosted Firefox applied the heading's focus scroll after the reveal had
  // measured, so both scrolls added up. Defer every default focus scroll to
  // reproduce that order in any engine.
  await page.addInitScript(() => {
    const focus = HTMLElement.prototype.focus
    HTMLElement.prototype.focus = function (options?: FocusOptions) {
      focus.call(this, { ...options, preventScroll: true })
      if (!options?.preventScroll)
        setTimeout(() => this.scrollIntoView({ block: 'nearest' }), 50)
    }
  })
  await page.setViewportSize({ width: 320, height: 271 })
  await page.goto(
    catalog +
      'iframe.html?id=screens-laboratory--build&viewMode=story&globals=locale:pl;theme:light',
  )
  await page.evaluate(() => window.scrollTo(0, 0))
  await page
    .getByRole('button', { name: 'Krok', exact: true })
    .dispatchEvent('click')
  await expect(
    page.getByRole('heading', { name: 'Efekt kroku', exact: true }),
  ).toBeFocused()
  await page.waitForTimeout(100)
  await scrollSettled(page)
  await expectRegionFits(page)
})

test('Step below md scrolls without motion when reduced motion is preferred', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto(
    catalog +
      'iframe.html?id=screens-laboratory--build&viewMode=story&globals=locale:pl;theme:light',
  )
  const scrolls = await recordScrolls(page)
  expect(await scrolls()).toEqual([])
  await page
    .getByRole('button', { name: 'Krok', exact: true })
    .dispatchEvent('click')
  await expect.poll(scrolls).toEqual(['instant'])
  const bounds = (await page.locator('[data-labor-next] p').boundingBox())!
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(568)
})

test('Step on desktop does not scroll the step effect', async ({ page }) => {
  await page.setViewportSize({ width: 1152, height: 850 })
  await page.goto(story('build'))
  const scrolls = await recordScrolls(page)
  await page.getByRole('button', { name: 'Step', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Step effect', exact: true }),
  ).toBeFocused()
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => done(null))),
  )
  expect(await scrolls()).toEqual([])
})

test('Step from Build opens Execution with focus on the Step effect heading', async ({
  page,
}) => {
  await page.goto(story('build'))
  await page.getByRole('button', { name: 'Step', exact: true }).click()
  await expect(
    page.getByRole('tab', { name: 'Execution', exact: true }),
  ).toHaveAttribute('aria-selected', 'true')
  await expect(
    page.getByRole('heading', { name: 'Step effect', exact: true }),
  ).toBeFocused()
})

test('an explicit task choice below md persists across Execution and Results', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 })
  await page.goto(story('build'))
  await taskDisclosure(page).locator('summary').press('Enter')
  await taskDisclosure(page).locator('summary').press('Enter')
  await expect(taskDisclosure(page)).toHaveJSProperty('open', true)
  await page.getByRole('tab', { name: 'Execution', exact: true }).click()
  await expect(taskDisclosure(page)).toHaveJSProperty('open', true)
  await page.getByRole('tab', { name: 'Results', exact: true }).click()
  await expect(taskDisclosure(page)).toHaveJSProperty('open', true)
})

test('on desktop the task stays open when entering Execution', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1152, height: 850 })
  await page.goto(story('build'))
  await page.getByRole('tab', { name: 'Execution', exact: true }).click()
  await expect(taskDisclosure(page)).toHaveJSProperty('open', true)
})

test('Results explain the local check in plain words and show case input without quotes', async ({
  page,
}) => {
  await page.goto(story('check'))
  await expect(page.getByText('Checked on this device.')).toBeVisible()
  const meaning = page.locator('[data-labor-provenance]')
  await expect(meaning.locator('p')).toBeHidden()
  await meaning.locator('summary').press('Enter')
  await expect(meaning).toHaveJSProperty('open', true)
  await expect(meaning.locator('p')).toBeVisible()
  await expect(meaning.locator('p')).toHaveText(
    'This device worked out the result. The server has not checked this solution independently.',
  )
  const input = page.locator('[data-labor-cases] li dl code').first()
  await expect(input).toBeVisible()
  await expect(input).toHaveText('1', { useInnerText: true })
  await page.getByLabel('Show whitespace').check()
  await expect(input).toBeVisible()
  await expect(input).toHaveText('"1"', { useInnerText: true })
})

test('Results show the local check only after a check has run', async ({
  page,
}) => {
  await page.goto(story('build'))
  await page.getByRole('tab', { name: 'Results', exact: true }).click()
  await expect(page.getByText('Checked on this device.')).toHaveCount(0)
  await expect(page.locator('[data-labor-provenance]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Check all cases' }).click()
  await expect(page.getByText('Checked on this device.')).toBeVisible()
  await expect(page.locator('footer', { hasText: 'Storybook' })).toHaveCount(1)
  await expect(page.locator('[data-labor-provenance] summary')).toHaveText(
    'What does this mean?',
  )
})
