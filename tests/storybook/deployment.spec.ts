import { expect, test } from '@playwright/test'
import { access, readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'

import { app, catalog, exercise, observeDeployment } from './deployment'
const fixture = 'PUDELKOWO_STORYBOOK_SYNTHETIC_INPUT'

async function bundledFixtureFiles(directory: string, marker: string) {
  const matches: string[] = []
  for (const entry of await readdir(directory, {
    recursive: true,
    withFileTypes: true,
  })) {
    if (entry.isFile()) {
      const file = join(entry.parentPath, entry.name)
      if ((await readFile(file)).includes(marker)) matches.push(file)
    }
  }
  return matches
}

for (const marker of [
  fixture,
  '--storybook-focus-specimen-gap',
  '.text-text-secondary',
]) {
  test(`the static catalog exclusively owns ${marker}`, async () => {
    const matches = await bundledFixtureFiles('storybook-static', marker)
    expect(
      matches.some((path) =>
        path.endsWith(marker === fixture ? '.js' : '.css'),
      ),
    ).toBe(true)
    expect(await bundledFixtureFiles('dist', marker)).toEqual([])
  })
}

test('attached documentation exposes the public API and updates its embedded example', async ({
  page,
}, testInfo) => {
  const failures = await observeDeployment(page, catalog)
  await page.goto(catalog + '?path=/docs/foundations-focus-and-motion--docs')
  const docs = page.frameLocator('#storybook-preview-iframe')
  await expect(docs.locator('[data-fixture="' + fixture + '"]')).toBeVisible()
  const field = docs.getByRole('textbox', {
    name: 'Starting input',
    exact: true,
  })
  await expect(field).toBeEnabled()
  const args = docs.locator('table.docblock-argstable').last()
  for (const prop of ['label', 'disabled', 'onChange']) {
    await expect(
      args
        .getByRole('row')
        .filter({ has: docs.getByText(prop, { exact: true }) }),
    ).toHaveCount(1)
  }

  const controls = docs.getByRole('table').filter({
    has: docs.getByRole('columnheader', { name: 'Control', exact: true }),
  })
  const callback = controls
    .getByRole('row')
    .filter({ has: docs.getByRole('cell', { name: 'onChange', exact: true }) })
  await expect(callback.getByRole('cell').last()).toHaveText('-')
  const label = controls
    .getByRole('row')
    .filter({ has: docs.getByRole('cell', { name: 'label', exact: true }) })
  await label.getByRole('button', { name: 'Set string' }).click()
  await label.getByRole('textbox').fill('Input for this example')
  const edited = docs.getByRole('textbox', {
    name: 'Input for this example',
    exact: true,
  })
  await expect(edited).toBeEnabled()
  await controls.getByRole('switch', { name: 'disabled' }).press('Space')
  await expect(edited).toBeDisabled()
  await docs.getByRole('button', { name: 'Reset controls' }).click()
  await expect(field).toBeEnabled()
  await expect(edited).toHaveCount(0)

  await testInfo.attach('attached-mdx', {
    body: await page.screenshot(),
    contentType: 'image/png',
  })
  expect(failures).toEqual([])
})

for (const appearance of [
  {
    theme: 'light',
    locale: 'en',
    label: 'Starting input',
    canvas: 'rgb(244, 246, 251)',
    text: 'rgb(29, 35, 58)',
  },
  {
    theme: 'dark',
    locale: 'pl',
    label: 'Dane początkowe',
    canvas: 'rgb(23, 27, 40)',
    text: 'rgb(239, 242, 252)',
  },
] as const) {
  test(`the ${appearance.theme} preview renders the approved canvas and text over the opposite system preference`, async ({
    page: preview,
  }) => {
    await preview.emulateMedia({
      colorScheme: appearance.theme === 'dark' ? 'light' : 'dark',
    })
    const catalogFailures = await observeDeployment(preview, catalog)
    const query = new URLSearchParams({
      id: 'foundations-focus-and-motion--playground',
      viewMode: 'story',
      globals: `theme:${appearance.theme};locale:${appearance.locale}`,
    })
    await preview.goto(catalog + 'iframe.html?' + query)
    await expect(
      preview.getByRole('textbox', { name: appearance.label, exact: true }),
    ).toBeVisible()
    await expect(preview.locator('html')).toHaveAttribute(
      'lang',
      appearance.locale,
    )
    await expect(preview.locator('body')).toHaveCSS(
      'background-color',
      appearance.canvas,
    )
    await expect(preview.locator('body')).toHaveCSS('color', appearance.text)
    expect(catalogFailures).toEqual([])
  })
}

test('a saved locale survives reloading a nested legacy exercise URL', async ({
  page,
}) => {
  const failures = await observeDeployment(page, app)
  await page.goto(exercise)
  await page.evaluate(() => localStorage.setItem('pudelkowo-language', 'en'))
  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'Exercise', exact: true }),
  ).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page).toHaveURL(exercise)
  expect(failures).toEqual([])
})

test('a denied storage origin permits a session locale and direct reload', async ({
  page,
}) => {
  const failures = await observeDeployment(page, app)
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Storage denied', 'SecurityError')
      },
    })
  })
  await page.goto(exercise)
  await page.getByRole('button', { name: 'EN' }).click()
  await expect(page.getByRole('status')).toContainText('only in this tab')
  const theme = page.getByRole('combobox', { name: 'Theme' })
  await theme.click()
  await page.getByRole('option', { name: 'Dark', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Your theme choice')
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark')
  await expect(
    page.getByRole('heading', { name: 'Exercise', exact: true }),
  ).toBeVisible()
  await page.reload()
  await expect(page.getByRole('combobox', { name: 'Motyw' })).toHaveText(
    'Systemowy',
  )
  await expect(
    page.getByRole('heading', { name: 'Zadanie', exact: true }),
  ).toBeVisible()
  await expect(page).toHaveURL(exercise)
  expect(failures).toEqual([])
})

test('both nested builds ship the font and component license notices', async ({
  request,
}) => {
  for (const base of [app, catalog]) {
    for (const family of ['next', 'mono']) {
      const response = await request.get(
        base + 'licenses/' + family + '-OFL.txt',
      )
      expect(response.status()).toBe(200)
      const notice = await response.text()
      expect(notice).toContain('Copyright')
      expect(notice).toContain('SIL OPEN FONT LICENSE Version 1.1')
    }
    for (const [file, names] of [
      ['radix-ui.txt', ['WorkOS']],
      ['shadcn-ui.txt', ['shadcn']],
      [
        'component-dependencies.txt',
        [
          'Floating UI contributors',
          'react-remove-scroll-bar',
          'use-sidecar',
          'Microsoft Corporation',
        ],
      ],
    ] as const) {
      const response = await request.get(base + 'licenses/' + file)
      expect(response.status()).toBe(200)
      const notice = await response.text()
      for (const name of names) expect(notice).toContain(name)
    }
  }
  expect(
    await (await request.get(catalog + 'licenses/lucide.txt')).text(),
  ).toContain('Feather')
})

test('the contributor guide resolves its catalog entries and repository destinations', async () => {
  const guide = await readFile('docs/design-system.md', 'utf8')
  for (const name of [
    'Start here',
    'Components',
    'How to choose',
    'Usage and accessibility',
    'Content',
    'What to avoid',
    'What is missing',
    'Contributing',
  ]) {
    expect(guide.split('\n')).toContain('## ' + name)
  }
  const { entries } = JSON.parse(
    await readFile('storybook-static/index.json', 'utf8'),
  )
  for (const [, type, id] of guide.matchAll(
    /\?path=\/(docs|story)\/([\w-]+)/g,
  )) {
    expect(entries[id!]?.type, id).toBe(type)
  }
  for (const [, path] of guide.matchAll(/\]\((\.\.\/[^)#]+)(?:#[^)]*)?\)/g)) {
    await access(join('docs', path!))
  }
})

test('missing test theme fails inside the browser even without a configured Vite define', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(globalThis, '__vitest_worker__', { value: {} })
  })
  await page.goto(
    catalog + 'iframe.html?id=base-button--disabled&viewMode=story',
  )
  await expect(
    page
      .getByText('Missing Storybook browser test theme', { exact: false })
      .first(),
  ).toBeVisible()
})
