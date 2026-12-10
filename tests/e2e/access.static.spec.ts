import { expect, test } from '@playwright/test'
import { nestedApp } from './deployment'

const languages = {
  pl: {
    step: 'Wykonaj krok',
    entry: 'Zaloguj się',
    heading: 'Logowanie',
    unavailable: 'Logowanie na konto indywidualne jest obecnie niedostępne.',
    exit: 'Ucz się dalej jako gość',
    home: 'Odkryj, jak program zmienia liczby',
    sessionLanguage: 'Wybrany język będzie używany tylko w tej karcie.',
  },
  en: {
    step: 'Take one step',
    entry: 'Sign in',
    heading: 'Sign in',
    unavailable: 'Individual account sign-in is currently unavailable.',
    exit: 'Continue as a guest',
    home: 'See how a program changes numbers',
    sessionLanguage: 'Your language choice will last only in this tab.',
  },
} as const

test('the public build advertises available guest destinations', async ({
  page,
}) => {
  await page.goto('/#/home')
  const navigation = page.getByRole('navigation', { name: 'Nawigacja' })
  await expect(navigation.getByRole('link')).toHaveText([
    'Pracownia',
    'Zadania',
    'Postępy',
  ])
  await page.getByRole('button', { name: 'EN' }).click()
  await expect(
    page.getByRole('navigation', { name: 'Navigation' }).getByRole('link'),
  ).toHaveText(['Playground', 'Exercises', 'Progress'])
})

for (const locale of ['pl', 'en'] as const) {
  test(`returns to guest work in ${locale} with denied storage while offline`, async ({
    page,
    context,
    browserName,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await page.addInitScript(() => {
      for (const key of ['localStorage', 'sessionStorage']) {
        Object.defineProperty(window, key, {
          get() {
            throw new DOMException('Storage denied', 'SecurityError')
          },
        })
      }
    })
    await page.goto(nestedApp + '#/home')
    const copy = languages[locale]
    const tab =
      browserName === 'webkit' && process.platform === 'darwin'
        ? 'Alt+Tab'
        : 'Tab'
    const menu = page.getByRole('button', { name: /Nawigacja|Navigation/ })
    await menu.press('Enter')
    await page
      .getByRole('button', { name: locale.toUpperCase() })
      .press('Enter')
    await page
      .getByRole('button', { name: copy.step, exact: true })
      .press('Enter')
    const result = page.locator('main [data-box="A"] strong')
    await expect(result).toHaveText('3')
    await expect(result).toBeVisible()

    await context.setOffline(true)
    await expect.poll(() => page.evaluate(() => navigator.onLine)).toBe(false)
    const requests: string[] = []
    page.on('request', (request) => {
      if (
        request.isNavigationRequest() ||
        ['fetch', 'xhr'].includes(request.resourceType())
      ) {
        requests.push(request.url())
      }
    })
    await menu.press('Enter')
    await menu.press('Escape')
    await expect(menu).toBeFocused()
    await page.keyboard.press('Space')
    const entry = page.getByRole('link', { name: copy.entry, exact: true })
    for (let i = 0; i < 4; i++) await page.keyboard.press(tab)
    await expect(entry).toBeFocused()
    await expect(entry).toHaveCSS('outline-style', 'solid')
    await page.keyboard.press('Enter')
    const accessHeading = page.getByRole('heading', { name: copy.heading })
    await expect(accessHeading).toBeFocused()
    await expect(
      page.getByText(copy.unavailable, { exact: false }),
    ).toBeVisible()
    await expect(page.getByRole('main').locator('input, form')).toHaveCount(0)
    await expect(result).toBeHidden()
    const exit = page.getByRole('link', { name: copy.exit, exact: true })
    await page.keyboard.press(tab)
    await expect(exit).toBeFocused()
    await expect(exit).toHaveCSS('outline-style', 'solid')
    await page.keyboard.press(tab)
    await expect(
      page.getByRole('button', { name: /Spróbuj ponownie|Try again/ }),
    ).toBeFocused()
    await page.keyboard.press(`Shift+${tab}`)
    await expect(exit).toBeFocused()
    await page.keyboard.press('Enter')

    await expect(page).toHaveURL(nestedApp + '#/home')
    const home = page.getByRole('heading', { name: copy.home })
    await expect(home).toBeFocused()
    await expect(result).toHaveText('3')
    await expect(result).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', locale)
    await expect(page.getByRole('status')).toContainText(copy.sessionLanguage)
    await page.goBack()
    await expect(accessHeading).toBeFocused()
    await page.goForward()
    await expect(home).toBeFocused()
    await expect(result).toHaveText('3')
    await expect(result).toBeVisible()
    expect(requests).toEqual([])
  })
}

test('preserves direct legacy guest URLs on a static deployment', async ({
  page,
}) => {
  for (const [hash, heading] of [
    ['', 'Pracownia'],
    ['#/', 'Pracownia'],
    ['#/playground', 'Pracownia'],
    ['#/exercises', 'Zadania'],
    ['#/exercise/mineral-label', 'Zadanie'],
    ['#/progress', 'Postępy'],
    ['#/account', 'Nie ma takiej strony'],
  ]) {
    await page.goto(nestedApp + hash)
    await expect(
      page.getByRole('heading', { name: heading, exact: true }),
    ).toBeVisible()
    await page.getByRole('link', { name: 'Zaloguj się' }).click()
    await expect(
      page.getByRole('link', { name: 'Zaloguj się' }),
    ).toHaveAttribute('aria-current', 'page')
    await page.getByRole('link', { name: 'Ucz się dalej jako gość' }).click()
    const expectedHash = hash === '#/account' ? '#/playground' : hash
    await expect.poll(() => new URL(page.url()).hash).toBe(expectedHash)
    expect(new URL(page.url()).pathname).toBe('/pudelkowo/')
    await expect(
      page.getByRole('heading', {
        name: hash === '#/account' ? 'Pracownia' : heading,
        exact: true,
      }),
    ).toBeFocused()
  }
})

test('uses the playground for an unsafe return from a directly opened access URL', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem('pudelkowo-language', 'en'),
  )
  const untrustedAccess =
    nestedApp + '#/access?returnTo=%2F%2Fexample.invalid%2F'
  await page.goto(untrustedAccess)
  const heading = page.getByRole('heading', { name: 'Sign in' })
  await expect(heading).toBeVisible()
  await page.getByRole('link', { name: 'Continue as a guest' }).click()
  await expect(page).toHaveURL(nestedApp + '#/playground')
  await expect(page.getByRole('heading', { name: 'Playground' })).toBeFocused()
  await page.goBack()
  await expect(page).toHaveURL(untrustedAccess)
  await expect(heading).toBeFocused()
  await expect(
    page.getByRole('link', { name: 'Continue as a guest' }),
  ).toHaveAttribute('href', '#/playground')
  await page.goForward()
  await expect(page).toHaveURL(nestedApp + '#/playground')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
})
