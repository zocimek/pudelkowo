// Run from the repository root against an isolated agent-browser production preview.
import { chromium } from 'playwright'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { arch, release, tmpdir } from 'node:os'
import { join } from 'node:path'

const base = process.env.PUDELKOWO_QA_URL || 'http://127.0.0.1:48261'
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(base))
  throw Error('Expected local preview')
const cli = (...args) =>
  execFileSync('node_modules/.bin/agent-browser', args, {
    encoding: 'utf8',
  }).trim()
const browser = await chromium.connectOverCDP(
  cli('--session', 'audit-recheck', 'get', 'cdp-url'),
)
const outputDir = mkdtempSync(join(tmpdir(), 'pudelkowo-audit-'))
console.log('Audit output:', outputDir)
const result = {
  environment: {
    browser: browser.version(),
    provider: cli('--version'),
    os: process.platform,
    release: release(),
    arch: arch(),
    node: process.version,
  },
  mobile: [],
  desktop: [],
}
const routes = {
  app: [
    '/playground',
    '/exercises',
    '/exercise/mineral-label',
    '/progress',
    '/invalid',
  ],
  prototype: [
    'academy',
    'pracownia',
    'zadania',
    'postepy',
    'contests',
    'creator',
    'guide',
    'zadanie-0',
  ],
}
const dest = (surface, route) =>
  base + (surface === 'app' ? '/#' : '/prototypes/index.html#') + route
async function open(page, surface, route) {
  await page.goto(dest(surface, route))
  await page.locator('h1').waitFor()
  await page.evaluate(() => document.fonts.ready)
}
function geometry() {
  const ranges = {}
  for (const selector of [
    '#boxes',
    '.box:first-child',
    '.box:first-child b',
    '#step',
    '#run',
    '#stop',
    '#restart',
    '.controls',
    '#input',
    '.row',
    '.row.active',
  ]) {
    const node = document.querySelector(selector)
    if (!node) continue
    const rect = node.getBoundingClientRect()
    ranges[selector] = [rect.top + scrollY, rect.bottom + scrollY]
  }
  const heading = document.createRange()
  heading.selectNodeContents(document.querySelector('h1'))
  ranges.headingTextWidth = heading.getBoundingClientRect().width
  return ranges
}
function state() {
  return {
    boxes: [...document.querySelectorAll('.box')].map((e) => e.innerText),
    next: document.querySelector('.row.active strong')?.innerText,
    currentAttribute: document
      .querySelector('.row.active')
      ?.getAttribute('aria-current'),
    status: document.querySelector('#status').innerText,
    role: document.querySelector('#status').getAttribute('role'),
    trace: document.querySelector('#history').textContent,
    traceOpen: document.querySelector('#history').closest('details').open,
  }
}
async function fonts(page, surface) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('DOM.enable')
  await cdp.send('CSS.enable')
  const { root } = await cdp.send('DOM.getDocument')
  const actual = {}
  for (const selector of ['h1', 'main p', 'nav a', 'button']) {
    const { nodeId } = await cdp.send('DOM.querySelector', {
      nodeId: root.nodeId,
      selector,
    })
    actual[selector] = (
      await cdp.send('CSS.getPlatformFontsForNode', { nodeId })
    ).fonts
  }
  const family = surface === 'app' ? 'Atkinson Hyperlegible Next' : 'Nunito'
  const availability = await page.evaluate(async (family) => {
    let localAvailable = true
    try {
      await new FontFace('audit-probe', 'local("' + family + '")').load()
    } catch {
      localAvailable = false
    }
    return {
      family,
      localAvailable,
      webFaces: document.fonts.size,
      stack: getComputedStyle(document.body).fontFamily,
    }
  }, family)
  await cdp.detach()
  return { actual, ...availability }
}
// Visible painted text at initial scroll. DOM ranges discard below-fold text and closed details.
// Include displayed values in native text fields and selects; exclude their closed option lists.
function textInventory() {
  const colors = new Set(),
    sizes = new Set()
  const intersects = (r) =>
    r.width > 0 &&
    r.height > 0 &&
    r.bottom > 0 &&
    r.top < innerHeight &&
    r.right > 0 &&
    r.left < innerWidth
  const add = (el) => {
    const s = getComputedStyle(el)
    colors.add(s.color)
    sizes.add(s.fontSize)
  }
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const n = walker.currentNode,
      e = n.parentElement
    if (
      !n.textContent.trim() ||
      e.closest('script,style,option,select,textarea') ||
      !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    )
      continue
    const range = document.createRange()
    range.selectNodeContents(n)
    if ([...range.getClientRects()].some(intersects)) add(e)
  }
  for (const e of document.querySelectorAll('select,input,textarea')) {
    if (e.value && e.checkVisibility() && intersects(e.getBoundingClientRect()))
      add(e)
  }
  return { colors: [...colors].sort(), sizes: [...sizes].sort() }
}
function contrast() {
  const sample = (selector, property) => {
    const e = document.querySelector(selector)
    if (!e) throw Error(location.href + ' missing ' + selector)
    return getComputedStyle(e)[property]
  }
  const ctx = document.createElement('canvas').getContext('2d')
  function luminance(color) {
    ctx.fillStyle = color
    ctx.fillRect(0, 0, 1, 1)
    return [...ctx.getImageData(0, 0, 1, 1).data]
      .slice(0, 3)
      .reduce((sum, v, i) => {
        const x = v / 255
        return (
          sum +
          [0.2126, 0.7152, 0.0722][i] *
            (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
        )
      }, 0)
  }
  const nav = 'nav [aria-current]',
    other = 'nav a:not([aria-current])',
    pressed = 'button[aria-pressed=true]'
  const pairs = [
    [
      'current fill / canvas',
      sample(nav, 'backgroundColor'),
      sample('body', 'backgroundColor'),
    ],
    [
      'current text / fill',
      sample(nav, 'color'),
      sample(nav, 'backgroundColor'),
    ],
    ['current / other text', sample(nav, 'color'), sample(other, 'color')],
    [
      'other text / canvas',
      sample(other, 'color'),
      sample('body', 'backgroundColor'),
    ],
    [
      'selected language text / fill',
      sample(pressed, 'color'),
      sample(pressed, 'backgroundColor'),
    ],
    [
      'selected language fill / group',
      sample(pressed, 'backgroundColor'),
      sample('header [role=group]', 'backgroundColor'),
    ],
  ]
  if (document.querySelector('#step')) {
    for (const selector of [
      '#run',
      '#input',
      '.row select',
      '.operand .switch',
    ]) {
      const border = sample(selector, 'borderTopColor')
      let parent = document.querySelector(selector).parentElement
      while (getComputedStyle(parent).backgroundColor === 'rgba(0, 0, 0, 0)')
        parent = parent.parentElement
      pairs.push(
        [
          selector + ' border / inside',
          border,
          sample(selector, 'backgroundColor'),
        ],
        [
          selector + ' border / outside',
          border,
          getComputedStyle(parent).backgroundColor,
        ],
      )
    }
  }
  return pairs.map(([pair, a, b]) => {
    const x = luminance(a),
      y = luminance(b)
    return {
      pair,
      a,
      b,
      ratio: (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05),
    }
  })
}
for (const language of ['pl', 'en'])
  for (const [surface, paths] of Object.entries(routes)) {
    const context = await browser.newContext({
      viewport: { width: 320, height: 568 },
      deviceScaleFactor: 1,
      locale: language,
    })
    await context.addInitScript(
      (lang) => localStorage.setItem('pudelkowo-language', lang),
      language,
    )
    const page = await context.newPage()
    await open(page, surface, surface === 'app' ? '/invalid' : 'pracownia')
    const entry = {
      surface,
      language,
      lang: await page.locator('html').getAttribute('lang'),
      fonts: await fonts(page, surface),
      tabs: [],
    }
    if (surface === 'prototype')
      entry.before = {
        geometry: await page.evaluate(geometry),
        state: await page.evaluate(state),
      }
    const capture = async (label) =>
      page.screenshot({
        path: join(outputDir, label + '-' + language + '-320x568.png'),
      })
    if (surface === 'prototype') {
      await capture('playground')
      const override = await page.addStyleTag({
        content: 'body { font-family: system-ui !important }',
      })
      entry.systemFontSensitivity = await page.evaluate(geometry)
      await override.evaluate((e) => e.remove())
    }
    for (let i = 0; i < 80; i++) {
      await page.keyboard.press('Tab')
      const stop = await page.evaluate(() => {
        const e = document.activeElement,
          r = e.getBoundingClientRect()
        return {
          id: e.id,
          name: e.getAttribute('aria-label') || e.innerText || e.value,
          top: r.top + scrollY,
          outline: getComputedStyle(e).outline,
        }
      })
      entry.tabs.push(stop)
      if (
        surface === 'prototype'
          ? stop.id === 'step'
          : await page
              .locator('main a')
              .evaluate((e) => e === document.activeElement)
      )
        break
      if (i === 79) throw Error('Focus destination was not reached')
    }
    if (surface === 'app') {
      await capture('missing')
      entry.missing = await page.locator('main').innerText()
      await page.keyboard.press('Enter')
      await page.waitForURL('**/#/playground')
      await page.locator('nav [aria-current]').waitFor()
      entry.recovered = await page.locator('h1').innerText()
    } else {
      await page.keyboard.press('Enter')
      await page.locator('#status').scrollIntoViewIfNeeded()
      entry.after = {
        geometry: await page.evaluate(geometry),
        state: await page.evaluate(state),
      }
      await capture('after-step')
      await page.locator('#input').fill('')
      await page.locator('#step').click()
      entry.emptyInput = await page.locator('#status').innerText()
      entry.emptyInputCues = await page.locator('#input').evaluate((input) => ({
        label: input.labels[0].innerText.trim(),
        placeholder: input.placeholder,
        placeholderShown: input.matches(':placeholder-shown'),
        focused: input === document.activeElement,
      }))
    }
    entry.contrast = await page.evaluate(contrast)
    result.mobile.push(entry)
    await page.setViewportSize({ width: 1440, height: 900 })
    // Fresh initial state for inventory after the interaction run.
    await page.evaluate(() => localStorage.clear())
    for (const route of paths) {
      await page.goto('about:blank')
      await open(page, surface, route)
      result.desktop.push({
        surface,
        language,
        route,
        ...(await page.evaluate(textInventory)),
      })
    }
    await context.close()
  }
writeFileSync(
  join(outputDir, 'measurements.json'),
  JSON.stringify(result, null, 2) + '\n',
)
await browser.close()
