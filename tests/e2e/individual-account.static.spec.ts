import { expect, test, type Page } from '@playwright/test'
import type { components } from '../../src/api/individual-access/generated/schema'
import axe from 'axe-core'
import { deferred } from '../fixtures/deferred'
import { individualOnlyApp, nestedApp } from './deployment'

const email = 'learner-31@example.test'
const firstPassword = 'Synthetic-first-password-31'
const secondPassword = 'Synthetic-second-password-31'
const sessionTemplate: components['schemas']['OwnSession'] = {
  sessionInstanceId: '30000000-0000-4000-8000-000000000001',
  accountId: '30000000-0000-4000-8000-000000000002',
  profileId: '30000000-0000-4000-8000-000000000003',
  contextVersion: '1',
  csrfToken: 'fixture-csrf',
  trustedDevice: true,
}

async function fixture(page: Page, baseURL: string | undefined) {
  const familyAware = baseURL !== individualOnlyApp
  const app = familyAware ? nestedApp : individualOnlyApp
  const enrollEnglish = familyAware
    ? 'Create a test account'
    : 'Create an individual account'
  const enrollPolish = familyAware
    ? 'Utwórz konto testowe'
    : 'Utwórz konto indywidualne'
  const ownSession = { ...sessionTemplate }
  let active = false
  let password = ''
  let enrollmentOpen = true
  const actions: string[] = []
  await page.route(/\/api\/v1\/(?:family-)?access\//, async (route) => {
    const req = route.request()
    const headers = req.headers()
    const { origin, pathname } = new URL(req.url())
    const familyRequest = pathname.startsWith('/api/v1/family-access/')
    const path = pathname.replace(/^\/api\/v1\/(?:family-)?access\//, '')
    expect(origin).toBe(new URL(app).origin)
    expect(req.url()).not.toContain('fixture-token')
    const respond = (status: number, json?: unknown) =>
      route.fulfill({
        status,
        json,
        headers: { 'cache-control': 'private, no-store' },
      })
    if (path === 'session' && familyRequest) {
      expect(familyAware).toBe(true)
      return respond(401, { code: 'session_required' })
    }
    expect(familyRequest).toBe(
      familyAware && (path === 'login' || path === 'enrollment/activate'),
    )
    if (path === 'session') {
      expect(req.method()).toBe('GET')
      expect(headers['learner-activity']).toBeUndefined()
      return active
        ? respond(200, ownSession)
        : respond(401, { code: 'session_required' })
    }
    if (path === 'profile/preferences') {
      expect(req.method()).toBe('GET')
      expect(headers['learner-activity']).toBeUndefined()
      return active
        ? respond(200, {})
        : respond(401, { code: 'session_required' })
    }
    actions.push(path)
    expect(req.method()).toBe('POST')
    if (!path.startsWith('session') || path === 'session/logout') {
      expect(headers['x-access-request']).toBe('same-origin')
    }
    if (req.postData()) expect(headers.referer).toBeUndefined()
    if (
      path === 'enrollment' ||
      path === 'enrollment/resend' ||
      path === 'password-reset'
    ) {
      expect(req.postDataJSON()).toEqual({
        email: expect.stringMatching(/@example\.test$/),
      })
      return path.startsWith('enrollment') && !enrollmentOpen
        ? respond(404, { code: 'enrollment_closed' })
        : respond(202)
    }
    if (path === 'enrollment/activate' || path === 'password-reset/complete') {
      const expected =
        path === 'enrollment/activate' ? firstPassword : secondPassword
      const token =
        path === 'enrollment/activate'
          ? 'activate-fixture-token'
          : 'reset-fixture-token'
      if (
        req.postDataJSON().challengeProof !== token ||
        password === expected
      ) {
        return respond(400, { code: 'invalid_challenge' })
      }
      expect(req.postDataJSON()).toEqual({
        challengeProof: token,
        newPassword: expected,
        ...(familyAware && path === 'enrollment/activate'
          ? { accountKind: 'individual' }
          : {}),
      })
      password = expected
      active = false
      return respond(204)
    }
    if (path === 'login') {
      expect(req.postDataJSON()).toEqual({
        email,
        password: expect.any(String),
        trustDevice: expect.any(Boolean),
        ...(familyAware ? {} : { requestManagementProof: false }),
      })
      if (req.postDataJSON().password !== password)
        return respond(401, { code: 'invalid_credentials' })
      active = true
      ownSession.trustedDevice = req.postDataJSON().trustDevice
      return respond(
        200,
        familyAware
          ? { accountKind: 'individual', session: ownSession }
          : { session: ownSession },
      )
    }
    expect(headers['x-session-instance']).toBe(ownSession.sessionInstanceId)
    if (path === 'session/logout') {
      active = false
      expect(req.postData()).toBeNull()
      return respond(204)
    }
    expect(headers['x-context-version']).toBe(ownSession.contextVersion)
    expect(headers['x-csrf-token']).toBe(ownSession.csrfToken)
    if (path === 'session/activity') {
      expect(req.postData()).toBeNull()
      expect(headers['learner-activity']).toBeUndefined()
      return respond(204)
    }
    expect(headers['learner-activity']).toBe('interactive')
    expect(req.postDataJSON()).toEqual({ currentPassword: password })
    if (path === 'session/management-proof')
      return respond(200, {
        scope: 'account-security',
        proof: 'fixture-security',
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
      })
    expect(path).toBe('session/revoke-others')
    expect(headers['x-management-proof']).toBe('fixture-security')
    return respond(204)
  })
  return {
    actions,
    app,
    familyAware,
    enrollEnglish,
    enrollPolish,
    expire() {
      active = false
    },
    closeEnrollment() {
      enrollmentOpen = false
    },
  }
}

test('explicit QA activation, trusted resume, activity, revocation and guest return', async ({
  page,
  baseURL,
}) => {
  const api = await fixture(page, baseURL)
  await page.addInitScript(() =>
    localStorage.setItem('pudelkowo-language', 'en'),
  )
  await page.goto(api.app + '#/access')
  const main = page.getByRole('main')
  await main.getByRole('link', { name: api.enrollEnglish }).click()
  await expect(
    main.getByRole('heading', { name: api.enrollEnglish }),
  ).toBeVisible()
  expect(api.actions).toEqual([])
  await main.getByLabel('Email address').fill(email)
  await main.getByRole('button', { name: 'Send email' }).press('Enter')
  await expect(main.getByRole('status')).toContainText(
    'If this address can be used',
  )
  await page.goto(api.app + '#/access/activate?token=activate-fixture-token')
  await expect(
    main.getByRole('heading', { name: 'Activate your account' }),
  ).toBeVisible()
  await expect(page).not.toHaveURL(/token=/)
  await expect(
    main.getByRole('combobox', { name: 'Account type' }),
  ).toHaveCount(api.familyAware ? 1 : 0)
  expect(api.actions).toEqual(['enrollment'])
  await main.getByLabel('New password', { exact: true }).fill(firstPassword)
  await main
    .getByLabel('Repeat new password')
    .fill('Different-synthetic-password')
  await main.getByRole('button', { name: 'Activate your account' }).click()
  await expect(main.getByRole('alert')).toContainText('same password')
  expect(api.actions).toEqual(['enrollment'])
  await main.getByLabel('Repeat new password').fill(firstPassword)
  await main.getByRole('button', { name: 'Activate your account' }).click()
  await expect(main.getByRole('status')).toContainText('Your account is ready')
  expect(api.actions).toEqual(['enrollment', 'enrollment/activate'])
  await page.goto(api.app + '#/home')
  await main.getByRole('button', { name: 'Take one step' }).press('Enter')
  await page
    .getByRole('navigation')
    .getByRole('link', { name: 'Sign in' })
    .click()
  await main.getByLabel('Email address').fill(email)
  await main.getByLabel('Password', { exact: true }).fill(firstPassword)
  const trust = main.getByRole('checkbox', {
    name: 'Keep me signed in on this device',
  })
  await expect(trust).not.toBeChecked()
  await trust.check()
  await main.getByRole('button', { name: 'Sign in' }).press('Enter')
  await expect(
    main.getByRole('heading', { name: 'Account', exact: true }),
  ).toBeFocused()
  await expect(
    main.getByRole('link', { name: 'Continue as a guest' }),
  ).toHaveCount(0)
  await main
    .getByRole('link', { name: 'Return to learning', exact: true })
    .click()
  await expect(main.locator('[data-box="A"] strong')).toHaveText('3')
  await expect(main.locator('[data-box="A"] strong')).toBeVisible()
  await page
    .getByRole('navigation')
    .getByRole('link', { name: 'Account' })
    .click()
  await page.reload()
  await expect(
    main.getByText('This browser has a remembered session.'),
  ).toBeVisible()
  await main.getByLabel('Current password').fill(firstPassword)
  await main.getByRole('button', { name: 'Confirm password' }).click()
  await expect(main.getByLabel('Current password')).toBeFocused()
  await main.getByLabel('Current password').fill(firstPassword)
  await main.getByRole('button', { name: 'Sign out other sessions' }).click()
  await expect(main.getByRole('status')).toContainText(
    'All other sessions were signed out',
  )
  await main
    .getByRole('link', { name: 'Return to learning', exact: true })
    .click()
  await expect(
    page.getByRole('navigation').getByRole('link', { name: 'Account' }),
  ).toBeVisible()
  const step = main.getByRole('button', { name: 'Take one step' })
  await step.evaluate((button) =>
    button.dispatchEvent(
      new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }),
    ),
  )
  expect(api.actions).not.toContain('session/activity')
  await step.press('Enter')
  await expect
    .poll(
      () => api.actions.filter((path) => path === 'session/activity').length,
    )
    .toBe(1)
  await main.getByRole('button', { name: 'Start again' }).click()
  await step.click()
  expect(
    api.actions.filter((path) => path === 'session/activity'),
  ).toHaveLength(1)
  await page
    .getByRole('navigation')
    .getByRole('link', { name: 'Account' })
    .click()
  await main.getByRole('button', { name: 'Sign out', exact: true }).click()
  const dialog = page.getByRole('alertdialog')
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await dialog.getByRole('button', { name: 'Cancel' }).press('Enter')
  await expect(
    main.getByRole('button', { name: 'Sign out', exact: true }),
  ).toBeFocused()
  await main.getByRole('button', { name: 'Sign out', exact: true }).click()
  await dialog.getByRole('button', { name: 'Sign out' }).click()
  await expect(
    main.getByRole('heading', { name: 'See how a program changes numbers' }),
  ).toBeFocused()
  await expect(main.locator('[data-box="A"] strong')).toHaveText('3')
  await expect(main.locator('[data-box="A"] strong')).toBeVisible()
  await expect.poll(() => api.actions.at(-1)).toBe('session/logout')
  await page
    .getByRole('navigation')
    .getByRole('link', { name: 'Sign in' })
    .click()
  await expect(main.getByLabel('Email address')).toBeVisible()
})

test('Polish generic recovery, expired mail link and session expiry', async ({
  page,
  baseURL,
}) => {
  const api = await fixture(page, baseURL)
  api.closeEnrollment()
  await page.goto(api.app + '#/access')
  const main = page.getByRole('main')
  await main.getByRole('link', { name: api.enrollPolish }).click()
  await expect(
    main.getByRole('heading', { name: api.enrollPolish }),
  ).toBeVisible()
  await main.getByLabel('Adres e-mail').fill(email)
  await main.getByRole('button', { name: 'Wyślij e-mail' }).click()
  await expect(main.getByRole('alert')).toHaveText(
    'Rejestracja kont indywidualnych jest obecnie zamknięta.',
  )
  await main.getByRole('link', { name: 'Zaloguj się' }).click()
  await main.getByRole('link', { name: 'Zresetuj hasło' }).click()
  await expect(
    main.getByRole('heading', { name: 'Zresetuj hasło' }),
  ).toBeVisible()
  const status = main.getByRole('status')
  const send = main.getByRole('button', { name: 'Wyślij e-mail' })
  for (const address of ['unknown@example.test', email]) {
    const response = deferred<void>()
    await page.route(
      '**/api/v1/access/password-reset',
      async (route) => {
        await response.promise
        await route.fallback()
      },
      { times: 1 },
    )
    try {
      await main.getByLabel('Adres e-mail').fill(address)
      await send.click()
      await expect(status).toHaveText('Wysyłanie…')
      await expect(send).toBeDisabled()
    } finally {
      response.resolve()
    }
    await expect(status).toHaveText(
      'Jeśli można użyć tego adresu, wyślemy na niego link do zmiany hasła.',
    )
    await expect(send).toBeEnabled()
  }
  await page.goto(api.app + '#/access/reset?token=expired-fixture-token')
  const reset = main.getByRole('button', { name: 'Ustaw nowe hasło' })
  const fill = async () => {
    await main.getByLabel('Nowe hasło', { exact: true }).fill(secondPassword)
    await main.getByLabel('Powtórz nowe hasło').fill(secondPassword)
    await reset.press('Enter')
  }
  await expect(reset).toBeVisible()
  expect(api.actions).toEqual([
    'enrollment',
    'password-reset',
    'password-reset',
  ])
  await fill()
  await expect(main.getByRole('alert')).toContainText(
    'Link jest nieprawidłowy lub wygasł',
  )
  await page.goto(api.app + '#/access/reset?token=reset-fixture-token')
  await fill()
  await expect(main.getByRole('status')).toContainText(
    'Hasło zostało zmienione',
  )
  await main.getByLabel('Adres e-mail').fill(email)
  await main.getByLabel('Hasło', { exact: true }).fill(firstPassword)
  await main.getByRole('button', { name: 'Zaloguj się' }).click()
  await expect(main.getByRole('alert')).toHaveText(
    'Nie udało się potwierdzić adresu e-mail lub hasła.',
  )
  await main.getByLabel('Hasło', { exact: true }).fill(secondPassword)
  await main.getByRole('button', { name: 'Zaloguj się' }).click()
  await expect(main.getByRole('heading', { name: 'Konto' })).toBeVisible()
  api.expire()
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(main.getByLabel('Adres e-mail')).toBeVisible()
  await expect(main.getByText('Bezpieczeństwo konta')).toHaveCount(0)
})

test('account forms retain their labels and contrast in both languages on mobile', async ({
  page,
  baseURL,
}) => {
  const api = await fixture(page, baseURL)
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto(api.app + '#/access')
  const main = page.getByRole('main')
  await expect(main.getByLabel('Adres e-mail')).toBeVisible()
  await page.addScriptTag({ content: axe.source })
  for (const [locale, theme, label, signIn, guidance] of [
    [
      'pl',
      'dark',
      'Adres e-mail',
      'Zaloguj się',
      'z pojedynczymi kropkami między grupami',
    ],
    [
      'en',
      'light',
      'Email address',
      'Sign in',
      'with single dots between groups',
    ],
  ] as const) {
    await page.emulateMedia({ colorScheme: theme })
    if (locale === 'en') {
      await page.getByRole('button', { name: /Nawigacja/ }).click()
      await page.getByRole('button', { name: 'EN' }).click()
      await page.keyboard.press('Escape')
    }
    const emailField = main.getByLabel(label)
    await expect(emailField).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', locale)
    await emailField.fill(locale === 'pl' ? 'a.@example.test' : 'x@-.test')
    await expect(main.getByRole('alert')).toHaveCount(0)
    await main.getByRole('button', { name: signIn }).click()
    await expect(main.getByRole('alert')).toContainText(guidance)
    expect(api.actions).toEqual([])
    const findings = await page.evaluate(async () => {
      await document.fonts.ready
      const { violations, incomplete } = await window.axe.run(document, {
        runOnly: [
          'color-contrast',
          'label',
          'button-name',
          'link-name',
          'heading-order',
        ],
      })
      return [...violations, ...incomplete].map(({ id, nodes }) => ({
        id,
        targets: nodes.map(({ target }) => target),
      }))
    })
    expect(findings).toEqual([])
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(320)
  }
})
