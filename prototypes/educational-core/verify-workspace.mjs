import { chromium, expect } from '@playwright/test'
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(5000)
  const port = process.env.PROTOTYPE_PORT || '4177'
  if (!/^\d+$/.test(port)) throw new Error('Expected a numeric prototype port')
  await page.goto('http://127.0.0.1:' + port + '/#s05')
  const s = page.locator('.screen.is-current'),
    review = page.locator('.review'),
    toolbar = review.locator('.doc-toolbar')
  const caption = s
    .locator('.frame [data-fixture-note], .frame [data-laboratory] footer')
    .first()
  async function checkCaption(lang) {
    await expect(caption).toBeVisible()
    await expect(caption).toContainText(
      lang === 'pl'
        ? /symulacja|fikcyjnymi danymi/i
        : /simulation|fictional data/i,
    )
  }
  await review.locator('summary').click()
  const preset = (label) =>
    toolbar.getByLabel('Simulation', { exact: true }).selectOption({ label })
  await preset('F1')
  await s.locator('[data-task-instructions] summary').click()
  const source = s.locator('[data-palette-group] button[data-instruction=add]')
  const first = s.locator('[data-labor-program] [data-drop-before]').first()
  await source.scrollIntoViewIfNeeded()
  const bounds = await source.boundingBox()
  const startX = bounds.x + bounds.width / 2,
    startY = bounds.y + bounds.height / 2
  await page.mouse.move(startX, startY)
  await page.mouse.down()
  await page.mouse.move(startX + 10, startY, { steps: 3 })
  await expect(page.locator('[data-program-drag-preview]')).toBeVisible()
  await expect
    .poll(async () => {
      const target = await first.boundingBox()
      await page.mouse.move(
        target.x + target.width / 2,
        target.y + target.height * 0.15,
        { steps: 4 },
      )
      return s.locator('[data-drop-index="0"]').isVisible()
    })
    .toBe(true)
  await page.mouse.up()
  await expect(s.locator('[data-row-selector]')).toHaveCount(5)
  await expect(first).toContainText('Zwiększ')
  await preset('F4')
  const line = s.locator('[data-row-selector]').nth(2)
  const row = line.locator('xpath=ancestor::li[1]')
  await row.locator('[data-operand-field] button').click()
  await page.getByRole('option', { name: 'Wpisz liczbę…' }).click()
  await row.locator('input').fill('17')
  await row.locator('[data-move-buttons] button').last().click()
  await s.locator('[data-move-buttons]').nth(3).locator('button').last().click()
  await page.getByRole('button', { name: 'EN', exact: true }).click()
  await expect(
    s
      .locator('[data-row-selector]')
      .nth(4)
      .locator('xpath=ancestor::li[1]')
      .locator('input'),
  ).toHaveValue('17')
  await s.getByRole('tab', { name: 'Execution' }).click()
  await s.getByRole('button', { name: 'Step', exact: true }).click()
  await s.getByRole('button', { name: 'Step', exact: true }).click()
  await expect(s.locator('[data-labor-next]')).toContainText(
    '5 · Increase B by 17',
  )
  await s.getByRole('button', { name: 'Run', exact: true }).click()
  await expect(s.locator('pre[data-output]')).toHaveText('17')
  await s.getByRole('tab', { name: 'Results' }).click()
  await s.getByRole('button', { name: 'Check all cases' }).click()
  await expect(
    s.locator('[data-labor-cases] li').nth(1).locator('dd'),
  ).toHaveText(['"2"', '6', '17'])
  console.log(
    'Keyboard operand, stable jump target, EN execution and current-draft check passed',
  )
  for (const width of [1440, 768, 320]) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 900 })
    for (const size of [100, 200]) {
      await page.evaluate(
        (n) => (document.documentElement.style.fontSize = n + '%'),
        size,
      )
      for (const lang of ['en', 'pl'])
        for (const theme of ['dark', 'light']) {
          await preset('P01 · First visit')
          await toolbar
            .getByLabel('Language', { exact: true })
            .selectOption(lang)
          await toolbar.getByLabel('Theme', { exact: true }).selectOption(theme)
          for (const id of [
            's01',
            's02',
            's03',
            's04',
            's05',
            's06',
            's07',
            's08',
            's09',
            's10',
            's14',
            's16',
            's17',
            's19',
            's20',
          ]) {
            await toolbar.locator('a[href="#' + id + '"]').click()
            await expect(s).toHaveAttribute('id', id)
            await checkCaption(lang)
            if (id === 's14') {
              await expect(caption).toContainText(
                lang === 'pl'
                  ? 'czas zmienia moderator'
                  : 'the moderator advances time',
              )
            }
            expect(
              await page.evaluate(
                () => document.documentElement.scrollWidth <= innerWidth,
              ),
              [id, width, size, lang, theme].join(' '),
            ).toBe(true)
          }
          for (const [label, id] of [
            ['P06 · Preparing', 's05'],
            ['P06 · Unavailable', 's05'],
            ['Expired recovery link', 's16'],
            ['Expired activation link', 's17'],
            ['P12 · Transfer', 's12'],
            ['P13 · Conflict', 's13'],
            ['P15 · Shared device', 's15'],
          ]) {
            await preset(label)
            await expect(s).toHaveAttribute('id', id)
            await checkCaption(lang)
            expect(
              await page.evaluate(
                () => document.documentElement.scrollWidth <= innerWidth,
              ),
              [id, width, size, lang, theme].join(' '),
            ).toBe(true)
          }
          await toolbar.locator('a[href="#s11"]').click()
          await expect(s).toHaveAttribute('id', 's18')
          await checkCaption(lang)
          await s.locator('input[type=password]').fill('Orbita7')
          await s
            .getByRole('button', {
              name: lang === 'pl' ? 'Otwórz profile' : 'Open profiles',
            })
            .press('Enter')
          await expect(s).toHaveAttribute('id', 's11')
          await checkCaption(lang)
          expect(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          ).toBe(true)
        }
    }
    console.log('Validated route matrix at', width)
  }
} finally {
  await browser.close()
}
