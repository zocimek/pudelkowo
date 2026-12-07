// From the repository root, serve the repository on loopback and run this file.
// PREVIEW_ORIGIN selects the server. BROWSER_CDP_URL attaches an agent-browser session.
import { strict as assert } from 'node:assert'
import { mkdir, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { chromium } from 'playwright'
import requireBrowserAccess from '../../tools/browser-preflight.mjs'

// The hybrid-input check launches a local engine even when the main browser uses CDP.
requireBrowserAccess()

const axeScript = createRequire(import.meta.url).resolve('axe-core/axe.min.js')

const origin = new URL(process.env.PREVIEW_ORIGIN || 'http://127.0.0.1:4316')
assert(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname))
const output = new URL('../../.ai/qa/design-v2/choices/', import.meta.url)
const designs = ['workbench', 'atlas', 'studio']
const names = {
  workbench: 'A · Orbita',
  atlas: 'B · Atlas',
  studio: 'C · Studio',
}
const screens = ['home', 'build', 'execution', 'academy']
const browser = process.env.BROWSER_CDP_URL
  ? await chromium.connectOverCDP(process.env.BROWSER_CDP_URL)
  : await chromium.launch()
const images = new Map()
const problems = []
let checked = 0
let accessibilityScans = 0

function preview(design, screen, theme, lang) {
  const url = new URL('/prototypes/design-v2/preview.html', origin)
  url.search = new URLSearchParams({ design, screen, theme, lang })
  return url.href
}

function format(width) {
  return {
    viewport: { width, height: width === 320 ? 568 : 900 },
    isMobile: width === 320,
    hasTouch: width === 320,
    deviceScaleFactor: 1,
  }
}

// Use painted DOM rectangles for visible targets, including the native operand selects.
function targetProblems(editorMinimum) {
  const elements = [
    ...document.querySelectorAll(
      'a, button, summary, select, input, [draggable="true"]',
    ),
  ].filter(
    (element) => element.getClientRects().length && element.checkVisibility(),
  )
  const targets = elements.map((element) => ({
    element,
    bounds: element.getBoundingClientRect(),
    name:
      element.getAttribute('aria-label') ||
      element.title ||
      element.textContent.trim(),
  }))
  const failures = []
  for (const [index, { element, bounds, name }] of targets.entries()) {
    const minimum = element.closest('.program') ? editorMinimum : 48
    if (bounds.width < minimum || bounds.height < minimum) {
      failures.push(
        name +
          ' is ' +
          bounds.width +
          ' × ' +
          bounds.height +
          ', expected at least ' +
          minimum,
      )
    }
    for (const other of targets.slice(index + 1)) {
      if (
        bounds.left < other.bounds.right &&
        other.bounds.left < bounds.right &&
        bounds.top < other.bounds.bottom &&
        other.bounds.top < bounds.bottom
      ) {
        failures.push(name + ' overlaps ' + other.name)
      }
    }
  }
  for (const line of document.querySelectorAll('.line')) {
    const remove = line.querySelector('.delete').getBoundingClientRect()
    const instruction = line.querySelector('.operation').getBoundingClientRect()
    if (
      remove.left < instruction.right ||
      remove.right > line.getBoundingClientRect().right ||
      remove.bottom <= instruction.top ||
      remove.top >= instruction.bottom
    ) {
      failures.push(
        'Remove is outside the right side of instruction ' + line.dataset.index,
      )
    }
  }
  for (const icon of document.querySelectorAll(
    '.arrows .icon, .delete .icon',
  )) {
    const rect = icon.getBoundingClientRect()
    if (
      rect.height &&
      (rect.width < 12 ||
        rect.width > 16 ||
        rect.height < 12 ||
        rect.height > 16)
    ) {
      failures.push(
        'The move/remove icon viewport is ' + rect.width + ' × ' + rect.height,
      )
    }
  }
  return failures
}

async function editorKeyboard(page, locale, minimum, imageName) {
  const row = (index) => page.locator('.line').nth(index)
  const pressed = page.getByRole('button', {
    name: locale === 'pl' ? 'Linia 1' : 'Line 1',
    exact: true,
  })
  await pressed.focus()
  await page.keyboard.press('Space')
  assert.equal(await pressed.getAttribute('aria-pressed'), 'true')
  await page.keyboard.press('Tab')
  const down = row(0).locator('[data-act="down"]')
  assert(
    await down.evaluate(
      (el) =>
        el === document.activeElement &&
        getComputedStyle(el).outlineStyle !== 'none',
    ),
  )
  if (imageName) {
    await writeFile(new URL(imageName, output), await row(0).screenshot())
  }
  assert(await row(0).locator('.grip').isVisible())
  assert.deepEqual(await page.evaluate(targetProblems, minimum), [])
  assert(await row(0).locator('[data-act="up"]').isDisabled())
  await page.keyboard.press('Enter')
  assert.equal(await row(1).locator('b').textContent(), 'Wczytaj do')
  assert(
    await row(1)
      .locator('select')
      .first()
      .evaluate((el) => el === document.activeElement),
  )
  await row(1).locator('[data-act="up"]').press('Enter')
  assert.equal(await row(0).locator('b').textContent(), 'Wczytaj do')
  assert(
    await row(0)
      .locator('select')
      .evaluate((el) => el === document.activeElement),
  )
  await row(4).locator('[data-act="remove"]').press('Enter')
  assert(
    await row(3)
      .locator('select')
      .first()
      .evaluate((el) => el === document.activeElement),
  )
  for (let remaining = 4; remaining; remaining--) {
    await row(0).locator('[data-act="remove"]').press('Enter')
  }
  const insert = page.locator('[data-act="add"]').first()
  assert(await insert.evaluate((el) => el === document.activeElement))
  await page.keyboard.press('Enter')
  assert.equal(await row(0).locator('b').textContent(), 'Wczytaj do')
  assert(
    await row(0)
      .locator('select')
      .evaluate((el) => el === document.activeElement),
  )
  await page.locator('[data-act="restore"]').press('Enter')
  assert(
    await page
      .locator('[data-act="step"]')
      .evaluate((el) => el === document.activeElement),
  )
}

// Blink's native pointer capability settings allow a desktop primary mouse and
// a secondary touchscreen simultaneously. Verify both media queries on the page.
async function hybridTargets() {
  const hybrid = await chromium.launch({
    args: ['--blink-settings=primaryPointerType=4,availablePointerTypes=6'],
  })
  try {
    const page = await hybrid.newPage({ viewport: { width: 768, height: 900 } })
    for (const screen of screens) {
      await page.goto(preview('workbench', screen, 'dark', 'en'))
      await page.locator('main h1').waitFor()
      await page.evaluate(() => document.fonts.ready)
      assert(
        await page.evaluate(
          () =>
            matchMedia('(pointer: fine)').matches &&
            matchMedia('(any-pointer: coarse)').matches,
        ),
      )
      assert.deepEqual(
        await page.evaluate(targetProblems, 48),
        [],
        'Hybrid target geometry, ' + screen,
      )
    }
    await page.goto(preview('workbench', 'build', 'dark', 'en'))
    await editorKeyboard(page, 'en', 48, 'editor-hybrid-768.png')
  } finally {
    await hybrid.close()
  }
}

async function appearance(design, width, scale, theme, lang) {
  const context = await browser.newContext({
    ...format(width),
    colorScheme: theme,
  })
  try {
    const page = await context.newPage()
    page.on('pageerror', (error) => problems.push(error.message))
    for (const screen of screens) {
      await page.goto(preview(design, screen, theme, lang))
      await page.locator('main h1').waitFor()
      if (scale === 200)
        await page.addStyleTag({
          content: 'html { font-size: 200% !important }',
        })
      await page.evaluate(() => document.fonts.ready)
      const actual = await page.evaluate(() => [
        document.body.dataset.design,
        document.body.dataset.screen,
        document.body.dataset.theme,
        document.documentElement.lang,
        document.documentElement.scrollWidth,
      ])
      const key = [design, screen, width, theme, lang, scale].join('/')
      if (
        JSON.stringify(actual) !==
        JSON.stringify([design, screen, theme, lang, width])
      ) {
        problems.push(key + ' rendered ' + JSON.stringify(actual))
      }
      if (lang === 'pl' && scale === 100 && width !== 768) {
        images.set(
          [screen, width, theme, design].join('/'),
          await page.screenshot(),
        )
      }
      if (design === 'workbench') {
        if (scale === 100 && width !== 768) {
          await page.addScriptTag({ path: axeScript })
          const findings = await page.evaluate(async () => {
            const result = await window.axe.run(document, {
              runOnly: {
                type: 'tag',
                values: [
                  'wcag2a',
                  'wcag2aa',
                  'wcag21a',
                  'wcag21aa',
                  'wcag22aa',
                ],
              },
            })
            return [...result.violations, ...result.incomplete].map(
              (rule) =>
                rule.id +
                ': ' +
                rule.nodes.map((node) => node.target.join(' ')).join(', '),
            )
          })
          accessibilityScans++
          problems.push(...findings.map((finding) => key + ': ' + finding))
        }

        if (width === 320 && scale === 100 && screen === 'execution') {
          const cue = await page.locator('.next b').boundingBox()
          assert(
            cue && cue.y >= 0 && cue.y + cue.height <= 568,
            key + ': next instruction below fold',
          )
        }
        const geometry = await page.evaluate(
          targetProblems,
          width === 320 ? 48 : 24,
        )
        problems.push(...geometry.map((failure) => key + ': ' + failure))
      }
      checked++
    }
  } finally {
    await context.close()
  }
}

async function learnerJourney(design, width, locale) {
  const context = await browser.newContext(format(width))
  try {
    const page = await context.newPage()
    const activate = async (locator) => {
      if (width === 320) await locator.tap()
      else await locator.press('Enter')
    }
    await page.goto(preview(design, 'build', 'light', locale))
    if (design === 'workbench' && width === 320) {
      const first = page.locator('.line').first()
      await first.locator('.line-no').tap()
      await first
        .locator('[data-act="down"]')
        .tap({ position: { x: 2, y: 24 } })
      const moved = page.locator('.line').nth(1)
      assert.equal(await moved.locator('b').textContent(), 'Wczytaj do')
      await moved.locator('[data-act="up"]').tap({ position: { x: 46, y: 24 } })
      assert.equal(await first.locator('b').textContent(), 'Wczytaj do')
    }
    await activate(page.locator('.modes a[data-go="execution"]'))
    assert.deepEqual(await page.locator('.boxes strong').allTextContents(), [
      '0',
      '0',
      '0',
      '0',
    ])
    assert.match(
      await page.locator('.effect').innerText(),
      /pudełku jest 0|box contains 0/,
    )
    assert.equal(
      await page.locator('.io dd').last().innerText(),
      locale === 'pl' ? 'Puste' : 'Empty',
    )
    await activate(page.locator('.actions a[data-go="build"]'))
    if (design === 'workbench')
      await editorKeyboard(
        page,
        locale,
        width === 320 ? 48 : 24,
        locale === 'pl'
          ? width === 320
            ? 'editor-touch-320.png'
            : 'editor-fine-1440.png'
          : undefined,
      )
    const statement = page.locator('details.task')
    assert.equal(await statement.evaluate((node) => node.open), width !== 320)
    await activate(statement.locator('summary'))
    assert.equal(await statement.evaluate((node) => node.open), width === 320)
    const operand = page.locator('select[data-index="2"][data-field="1"]')
    await operand.selectOption('C')
    assert.equal(await operand.inputValue(), 'C')
    assert(await page.locator('[data-act="step"]').isDisabled())
    assert(await page.getByRole('status').isVisible())
    await activate(page.locator('[data-act="restore"]'))
    assert.equal(await operand.inputValue(), 'B')
    const step = page.locator('[data-act="step"]')
    if (width === 1440) {
      await page.locator('.modes a').first().focus()
      for (
        let count = 0;
        count < 10 &&
        !(await step.evaluate((el) => el === document.activeElement));
        count++
      ) {
        const enteredRow = await page.evaluate(() =>
          Boolean(document.activeElement.closest('.line')),
        )
        assert(!enteredRow, 'Tab traversed an editor row before reaching Step')
        await page.keyboard.press('Tab')
      }
      assert(await step.evaluate((el) => el === document.activeElement))
    }
    await activate(step)
    assert.equal(
      await page.locator('body').getAttribute('data-screen'),
      'execution',
    )
    assert.equal(await page.locator('.effect strong').textContent(), 'A: 0 → 4')
    assert.deepEqual(await page.locator('.boxes strong').allTextContents(), [
      '4',
      '0',
      '0',
      '0',
    ])
    for (let i = 0; i < 4; i++) await activate(step)
    assert.equal(await page.locator('.io code').textContent(), '12')
    assert(await step.isDisabled())
    await activate(page.locator('.actions a[data-go="build"]'))
    assert(await operand.evaluate((el) => el === document.activeElement))
    await activate(page.locator('.site-nav a[data-go="academy"]'))
    await activate(page.locator('[data-value="4"]'))
    assert.match(
      await page.getByRole('status').innerText(),
      /Spróbuj ponownie|Try again/,
    )
    await activate(page.locator('[data-value="8"]'))
    assert.match(await page.getByRole('status').innerText(), /Tak\.|Yes\./)
    assert.match(await page.locator('.lesson-figure').innerText(), /B = 8/)
    await activate(page.locator('[data-act="example-step"]'))
    assert.equal(await page.locator('.effect strong').textContent(), 'B: 4 → 8')
  } finally {
    await context.close()
  }
}

// Keep the original CSS-pixel size of each opening viewport. Captions are outside the captures.
async function comparison(screen, width) {
  const page = await browser.newPage({
    viewport: { width: width * 3, height: 900 },
    deviceScaleFactor: 1,
  })
  try {
    const frames = ['light', 'dark'].flatMap((theme) =>
      designs.map((design) => {
        const png = images.get([screen, width, theme, design].join('/'))
        assert(png)
        return (
          '<figure><figcaption>' +
          names[design] +
          ' · ' +
          (theme === 'light' ? 'jasny' : 'ciemny') +
          ' · ' +
          width +
          ' px</figcaption><img width="' +
          width +
          '" src="data:image/png;base64,' +
          png.toString('base64') +
          '"></figure>'
        )
      }),
    )
    await page.setContent(
      '<style>*{box-sizing:border-box}body{margin:0;display:grid;grid-template-columns:repeat(3,1fr);background:#222a36;font:600 16px system-ui;color:white}figure{margin:0}figcaption{padding:10px 12px}img{display:block;width:100%;height:auto}</style>' +
        frames.join(''),
    )
    await page
      .locator('img')
      .evaluateAll((imgs) => Promise.all(imgs.map((img) => img.decode())))
    const buffer = await page.screenshot({ fullPage: true })
    await writeFile(new URL(screen + '-' + width + '.png', output), buffer)
  } finally {
    await page.close()
  }
}

try {
  await mkdir(output, { recursive: true })
  for (const width of [1440, 768, 320]) {
    for (const scale of width === 320 ? [100, 200] : [100]) {
      for (const theme of ['light', 'dark']) {
        for (const lang of ['pl', 'en']) {
          await Promise.all(
            designs.map((design) =>
              appearance(design, width, scale, theme, lang),
            ),
          )
        }
      }
    }
  }
  assert.equal(checked, 192)
  assert.equal(accessibilityScans, 32)
  assert.deepEqual(problems, [], 'Rendered appearance or viewport mismatch')
  for (const width of [1440, 320]) {
    for (const locale of ['pl', 'en']) {
      await Promise.all(
        designs.map((design) => learnerJourney(design, width, locale)),
      )
    }
  }
  await hybridTargets()
  for (const screen of screens)
    for (const width of [1440, 320]) await comparison(screen, width)
  console.log(
    checked +
      ' appearance checks, 32 Orbita axe scans, 12 learner journeys, Orbita fine/touch/hybrid target and keyboard checks, and 8 comparison images passed.',
  )
} finally {
  await browser.close()
}
