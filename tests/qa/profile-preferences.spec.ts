import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readdir, readFile, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import {
  expect,
  test,
  type APIResponse,
  type Page,
  type Request,
  type Route,
} from '@playwright/test'

import { deferred } from '../fixtures/deferred'

type Locale = 'en' | 'pl'

const access = '/#/access'
const family = '/api/v1/family-access'
const preferences = '/api/v1/access/profile/preferences'
const mailbox = '.ai/qa/test-mail'
const orbit = 'Synthetic Orbit'
const comet = 'Synthetic Comet'
const guestLocaleKey = 'pudelkowo-language'
const copy = {
  en: {
    language: 'Language',
    switch: 'Switch learner',
    pending: 'Saving profile language…',
    saved: 'Profile language saved.',
  },
  pl: {
    language: 'Język',
    switch: 'Zmień ucznia',
    pending: 'Zapisywanie języka profilu…',
    saved: 'Zapisano język profilu.',
  },
}

function main(page: Page) {
  return page.getByRole('main')
}

function button(page: Page, name: string) {
  return main(page).getByRole('button', { name, exact: true })
}

function language(page: Page, locale: Locale) {
  return page
    .getByRole('banner')
    .getByRole('group', { name: /^(Language|Język)$/ })
    .getByRole('button', { name: locale.toUpperCase(), exact: true })
}

function matches(path: string, method: 'GET' | 'POST') {
  return (request: Request) =>
    new URL(request.url()).pathname === path && request.method() === method
}

function reply(page: Page, path: string, method: 'GET' | 'POST') {
  const match = matches(path, method)
  return page.waitForResponse((response) => match(response.request()), {
    timeout: 12_000,
  })
}

async function expectLocale(page: Page, locale: Locale) {
  await expect(page.locator('html')).toHaveAttribute('lang', locale)
  await expect(language(page, locale)).toHaveAttribute('aria-pressed', 'true')
  await expect(
    page
      .getByRole('banner')
      .getByRole('group', { name: copy[locale].language }),
  ).toBeVisible()
  expect(
    await page.evaluate((key) => localStorage.getItem(key), guestLocaleKey),
  ).toBe('en')
}

async function expectLearner(page: Page, alias: string) {
  await expect(
    main(page).getByRole('heading', { name: alias, exact: true }),
  ).toBeVisible()
  await expect(
    main(page).getByText(alias === orbit ? comet : orbit, { exact: true }),
  ).toHaveCount(0)
}

async function choose(page: Page, label: string, option: string) {
  await main(page)
    .getByRole('combobox', { name: label, exact: true })
    .press('Enter')
  await page.getByRole('option', { name: option, exact: true }).click()
}

async function fillPassword(page: Page, label: string, password: string) {
  try {
    await main(page).getByLabel(label, { exact: true }).fill(password)
  } catch {
    throw new Error(`Could not fill the ${label} field`)
  }
}

function grant(action: 'family-grant' | 'family-revoke', email: string) {
  try {
    execFileSync(
      process.execPath,
      ['.ai/scripts/test-env.mjs', action, email],
      {
        stdio: 'ignore',
        timeout: 15_000,
      },
    )
  } catch {
    throw new Error(`Checkout-owned ${action} failed for the synthetic account`)
  }
}

async function findActivation(email: string) {
  for (const name of await readdir(mailbox)) {
    if (!/^[a-f0-9]{64}\.json$/.test(name)) continue
    const path = join(mailbox, name)
    try {
      const message = JSON.parse(await readFile(path, 'utf8'))
      if (
        message.to === email &&
        message.subject === 'Verify your QA account'
      ) {
        if (typeof message.body !== 'string')
          throw new Error('Invalid local QA activation mail')
        return { path, body: message.body }
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT')
        throw new Error('Could not read local QA activation mail')
    }
  }
}

async function openActivation(page: Page, body: string) {
  try {
    const url = new URL(body)
    const [route, query] = url.hash.split('?')
    if (
      url.origin !== new URL(page.url()).origin ||
      url.pathname !== '/' ||
      url.username ||
      url.password ||
      url.search ||
      route !== '#/access/activate' ||
      !new URLSearchParams(query).get('token')
    ) {
      throw new Error('Unexpected activation link')
    }
    await page.goto(url.href)
  } catch {
    throw new Error('Could not open checkout-owned activation mail')
  }
  await expect(
    main(page).getByRole('heading', {
      name: 'Activate your account',
      exact: true,
    }),
  ).toBeVisible()
  await expect
    .poll(() => page.evaluate(() => !location.hash.includes('token=')))
    .toBe(true)
}

async function selectLearner(page: Page, alias: string) {
  // The picker uses the browser guest locale while no learner is active.
  await choose(page, 'Choose a learner', alias)
  const selected = reply(page, family + '/session/profile', 'POST')
  await button(page, 'Continue with this learner').click()
  expect((await selected).status()).toBe(200)
  await expectLearner(page, alias)
}

async function switchLearner(
  page: Page,
  password: string,
  locale: Locale,
  alias: string,
) {
  const action = copy[locale].switch
  await button(page, action).click()
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: action, exact: true })
    .click()
  await fillPassword(
    page,
    locale === 'en' ? 'Current password' : 'Aktualne hasło',
    password,
  )
  await button(
    page,
    locale === 'en' ? 'Open the family picker' : 'Otwórz wybór ucznia',
  ).click()
  await selectLearner(page, alias)
}

async function save(
  page: Page,
  locale: Locale,
  action: () => Promise<void>,
  interactive: boolean,
) {
  const result = reply(page, preferences, 'POST')
  await action()
  const response = await result
  expect(response.status()).toBe(200)
  expect(await response.json()).toEqual({ locale })
  expect(await response.headerValue('cache-control')).toContain('no-store')
  expect(await response.request().headerValue('learner-activity')).toBe(
    interactive ? 'interactive' : null,
  )
  await expectLocale(page, locale)
  await expect(
    page.getByRole('status').getByText(copy[locale].saved, { exact: true }),
  ).toBeVisible()
}

async function observeRead(
  page: Page,
  locale: Locale | undefined,
  navigate: () => Promise<unknown>,
) {
  const incoming = reply(page, preferences, 'GET')
  await navigate()
  const response = await incoming
  expect(response.status()).toBe(200)
  expect(await response.json()).toEqual(locale ? { locale } : {})
  expect(await response.request().headerValue('learner-activity')).toBeNull()
}

async function requestActivation(page: Page, email: string) {
  await page.goto(access)
  await expect(button(page, 'Zaloguj się')).toBeVisible()
  await language(page, 'en').click()
  await main(page)
    .getByRole('link', { name: 'Create a test account', exact: true })
    .click()
  await expect(
    main(page).getByRole('heading', {
      name: 'Create a test account',
      exact: true,
    }),
  ).toBeFocused()
  const address = main(page).getByLabel('Email address', { exact: true })
  await address.pressSequentially(email)
  expect((await address.inputValue()) === email).toBe(true)
  const enrollment = reply(page, '/api/v1/access/enrollment', 'POST')
  await button(page, 'Send email').press('Enter')
  expect((await enrollment).status()).toBe(202)
  await expect(main(page).getByRole('status')).toHaveText(
    'If this address can be used, an activation link will be sent.',
  )

  let mail: Awaited<ReturnType<typeof findActivation>>
  await expect
    .poll(
      async () => {
        mail = await findActivation(email)
        return Boolean(mail)
      },
      { message: 'Local activation mail arrived for the synthetic recipient' },
    )
    .toBe(true)
  if (!mail) throw new Error('Local activation mail is unavailable')
  return mail
}

async function activateAndSignIn(
  page: Page,
  email: string,
  password: string,
  activationLink: string,
  kind: 'individual' | 'family',
) {
  await openActivation(page, activationLink)
  await choose(
    page,
    'Account type',
    kind === 'family' ? 'Test family' : 'Individual',
  )
  await fillPassword(page, 'New password', password)
  await fillPassword(page, 'Repeat new password', password)
  const activation = reply(page, family + '/enrollment/activate', 'POST')
  await button(page, 'Activate your account').click()
  expect((await activation).status()).toBe(204)
  await submitSignIn(page, email, password, kind)
}

async function submitSignIn(
  page: Page,
  email: string,
  password: string,
  kind: 'individual' | 'family',
) {
  await main(page).getByLabel('Email address', { exact: true }).fill(email)
  await fillPassword(page, 'Password', password)
  const login = reply(page, family + '/login', 'POST')
  await button(page, 'Sign in').click()
  const result = await login
  expect(result.status()).toBe(200)
  expect((await result.json()).accountKind).toBe(kind)
}

async function signInAgain(
  page: Page,
  email: string,
  password: string,
  kind: 'individual' | 'family',
) {
  await page.goto(access)
  await expect(button(page, 'Sign in')).toBeVisible()
  await submitSignIn(page, email, password, kind)
}

async function signOut(page: Page) {
  await button(page, 'Wyloguj się').click()
  const dialog = page.getByRole('alertdialog', {
    name: 'Wylogować się na tym urządzeniu?',
  })
  const logout = reply(page, '/api/v1/access/session/logout', 'POST')
  await dialog.getByRole('button', { name: 'Wyloguj się', exact: true }).click()
  expect((await logout).status()).toBe(204)
}

async function addLearners(page: Page) {
  for (const alias of [orbit, comet]) {
    await main(page).getByLabel('Learner alias', { exact: true }).fill(alias)
    const creation = reply(page, family + '/profiles', 'POST')
    await button(page, 'Add learner').click()
    const created = await creation
    expect(created.status()).toBe(200)
    expect((await created.json()).alias).toBe(alias)
    await expect(
      main(page).getByLabel('Learner alias', { exact: true }),
    ).toHaveValue('')
  }
}

async function withSyntheticAccount(
  page: Page,
  kind: 'individual' | 'family',
  exercise: (password: string, email: string) => Promise<void>,
) {
  const email = `preferences-${randomUUID()}@classroom.test`
  const password = randomUUID()
  let granted = false
  let mail: Awaited<ReturnType<typeof requestActivation>> | undefined
  try {
    await test.step(`Activate a fresh synthetic ${kind} account`, async () => {
      mail = await requestActivation(page, email)
      if (kind === 'family') {
        grant('family-grant', email)
        granted = true
      }
      await activateAndSignIn(page, email, password, mail.body, kind)
      if (kind === 'family') await addLearners(page)
    })
    await exercise(password, email)
  } finally {
    try {
      if (granted) grant('family-revoke', email)
    } finally {
      if (mail) await unlink(mail.path)
    }
  }
}

async function installAcknowledgementGate(page: Page) {
  await page.addInitScript((path) => {
    const fetch = window.fetch
    let holdNext = false
    window.addEventListener('qa:hold-preference-ack', () => {
      holdNext = true
    })
    window.fetch = async (input, init) => {
      if (!holdNext) return fetch(input, init)
      const request = new Request(input, init)
      if (request.method !== 'POST' || request.url !== location.origin + path)
        return fetch(input, init)

      holdNext = false
      const release = new Promise<void>((resolve) =>
        window.addEventListener('qa:release-preference-ack', () => resolve(), {
          once: true,
        }),
      )
      // Keep just this real request alive across handoff to exercise the client
      // when a response reaches it despite cancellation.
      const response = await fetch(new Request(request, { signal: null }))
      await release
      const json = response.json.bind(response)
      response.json = async () => {
        const payload = await json()
        setTimeout(() => {
          document.documentElement.dataset.qaAckDecoded = 'true'
        })
        return payload
      }
      return response
    }
  }, preferences)
}

test('two granted learners keep independent server languages across failure and handoff', async ({
  page,
  context,
}) => {
  await installAcknowledgementGate(page)
  await withSyntheticAccount(page, 'family', async (password, email) => {
    const other = await context.newPage()
    await test.step('Unset learners use guest EN, then PL and EN persist independently', async () => {
      await observeRead(page, undefined, () => selectLearner(page, orbit))
      await expectLocale(page, 'en')
      const settingsRead = reply(page, preferences, 'GET')
      await main(page).getByText('Profile language', { exact: true }).click()
      const settings = await settingsRead
      expect(settings.status()).toBe(200)
      expect(await settings.request().headerValue('learner-activity')).toBe(
        'interactive',
      )
      await save(
        page,
        'pl',
        () =>
          main(page)
            .getByRole('group', { name: 'Profile language', exact: true })
            .getByRole('button', { name: 'PL · Polski', exact: true })
            .click(),
        true,
      )
      await observeRead(other, 'pl', () => other.goto(access))
      await expectLearner(other, orbit)
      await expectLocale(other, 'pl')

      await observeRead(other, undefined, () =>
        switchLearner(other, password, 'pl', comet),
      )
      await expectLocale(other, 'en')
      await save(other, 'en', () => language(other, 'en').click(), true)
      await observeRead(other, 'en', () => other.reload())
      await expectLearner(other, comet)
      await expectLocale(other, 'en')

      await observeRead(other, 'pl', () =>
        switchLearner(other, password, 'en', orbit),
      )
      await expectLearner(page, orbit)
      await expectLocale(page, 'pl')
      await expectLocale(other, 'pl')
    })

    await test.step('A transport failure leaves confirmed PL and an explicit passive retry commits EN', async () => {
      const isWrite = matches(preferences, 'POST')
      const failWrite = async (route: Route) => {
        if (isWrite(route.request())) await route.abort()
        else await route.fallback()
      }
      await page.route('**' + preferences, failWrite)
      try {
        const failed = page.waitForEvent('requestfailed', isWrite)
        await language(page, 'en').click()
        expect(await (await failed).headerValue('learner-activity')).toBe(
          'interactive',
        )
        await expect(page.getByRole('alert')).toHaveText(
          'Nie udało się zapisać języka profilu.',
        )
        await expectLocale(page, 'pl')
        await observeRead(other, 'pl', () => other.reload())
        await expectLocale(other, 'pl')
      } finally {
        await page.unroute('**' + preferences, failWrite)
      }
      await save(
        page,
        'en',
        () => button(page, 'Spróbuj ponownie').click(),
        false,
      )
      await expect(
        page.getByText('Nie udało się zapisać języka profilu.', {
          exact: true,
        }),
      ).toHaveCount(0)
      await observeRead(other, 'en', () => other.reload())
      await expectLocale(other, 'en')
    })

    await test.step('Real Orbit commit is acknowledged only after both tabs show Comet', async () => {
      await page.evaluate(() =>
        window.dispatchEvent(new Event('qa:hold-preference-ack')),
      )
      const committed = reply(page, preferences, 'POST')
      await language(page, 'pl').click()
      const response = await committed
      expect(response.status()).toBe(200)
      await observeRead(other, 'pl', () => other.reload())
      await expectLearner(other, orbit)
      await expectLocale(other, 'pl')
      await expect(
        page.getByText(copy.en.pending, { exact: true }),
      ).toBeVisible()
      await expectLocale(page, 'en')

      await switchLearner(other, password, 'pl', comet)
      await expectLearner(page, comet)
      for (const tab of [page, other]) {
        await expectLocale(tab, 'en')
        await expect(
          tab.getByText(copy.en.pending, { exact: true }),
        ).toHaveCount(0)
      }
      await page.evaluate(() =>
        window.dispatchEvent(new Event('qa:release-preference-ack')),
      )
      await expect(page.locator('html')).toHaveAttribute(
        'data-qa-ack-decoded',
        'true',
      )

      const old = await response.request().allHeaders()
      const stale = await page.evaluate(
        async ({ path, session, version, csrf }) => {
          const result = await fetch(path, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Session-Instance': session!,
              'X-Context-Version': version!,
              'X-CSRF-Token': csrf!,
            },
            body: JSON.stringify({ locale: 'pl' }),
          })
          return { status: result.status, code: (await result.json()).code }
        },
        {
          path: preferences,
          session: old['x-session-instance'],
          version: old['x-context-version'],
          csrf: old['x-csrf-token'],
        },
      )
      expect(stale).toEqual({ status: 409, code: 'context_changed' })

      for (const tab of [page, other]) {
        await expectLearner(tab, comet)
        await expectLocale(tab, 'en')
        for (const { saved } of Object.values(copy))
          await expect(tab.getByText(saved, { exact: true })).toHaveCount(0)
      }
      await observeRead(page, 'en', () => page.reload())
      await expectLearner(page, comet)
      await expectLocale(page, 'en')
      await observeRead(other, 'pl', () =>
        switchLearner(other, password, 'en', orbit),
      )
      await expectLearner(page, orbit)
      await expectLocale(page, 'pl')
      await expectLocale(other, 'pl')
      await observeRead(page, 'pl', () => page.reload())
      await expectLearner(page, orbit)
      await expectLocale(page, 'pl')
    })

    await test.step('Signing out of the PL learner restores the separate guest EN in both tabs', async () => {
      await signOut(page)
      for (const tab of [page, other]) {
        await expectLocale(tab, 'en')
        await expect(
          tab
            .getByRole('banner')
            .getByRole('link', { name: 'Sign in', exact: true }),
        ).toBeVisible()
        await expect(
          main(tab).getByRole('heading', { name: orbit, exact: true }),
        ).toHaveCount(0)
      }
      await page.reload()
      await expectLocale(page, 'en')
    })

    await test.step('A fresh sign-in restores the saved PL learner while the guest language stays EN', async () => {
      await signInAgain(page, email, password, 'family')
      await expectLocale(page, 'en')
      await observeRead(page, 'pl', () => selectLearner(page, orbit))
      await expectLocale(page, 'pl')
      await signOut(page)
      await expectLocale(page, 'en')
    })
  })
})

async function holdRead(page: Page, path: string) {
  const release = deferred<void>()
  let response: APIResponse | undefined
  const pattern = '**' + path
  const pending = new Set<Promise<void>>()
  const hold = async (route: Route) => {
    if (!matches(path, 'GET')(route.request())) return route.fallback()
    const forward = route
      .fetch({ maxRedirects: 0, timeout: 10_000 })
      .then(async (actual) => {
        response = actual
        await release.promise
        await route.fulfill({ response: actual })
      })
    pending.add(forward)
    try {
      await forward
    } finally {
      pending.delete(forward)
    }
  }
  await page.route(pattern, hold)
  return {
    async read() {
      await expect
        .poll(() => response?.status(), { message: 'Real GET ' + path })
        .toBe(200)
      if (!response) throw new Error('Missing checkout-owned service response')
      return response.json()
    },
    release: () => release.resolve(),
    async close() {
      release.resolve()
      await Promise.allSettled(pending)
      await page.unroute(pattern, hold)
    },
  }
}

async function verifyFocusRevalidation(
  page: Page,
  sessionPath: string,
  privateHeading: string,
) {
  const initial = await page.evaluate(async (path) => {
    const response = await fetch(path, { cache: 'no-store' })
    if (!response.ok) throw new Error('Could not read the initial session')
    return response.json()
  }, sessionPath)
  const discovery = await holdRead(page, sessionPath)
  const preference = await holdRead(page, preferences)
  try {
    await test.step('Dispatched window focus conceals PL while session verification is pending', async () => {
      // Headless Chromium emulates focus per page, so activating another tab
      // does not reliably emit window focus. Trigger the browser event here.
      await page.evaluate(() => window.dispatchEvent(new FocusEvent('focus')))
      const session = await discovery.read()
      const profile = initial.profileId ?? initial.activeProfile?.profileId
      expect(
        typeof profile === 'string' &&
          session.sessionInstanceId === initial.sessionInstanceId &&
          session.contextVersion === initial.contextVersion &&
          (session.profileId ?? session.activeProfile?.profileId) === profile,
      ).toBe(true)
      await expectLocale(page, 'en')
      await expect(
        main(page).getByRole('heading', { name: privateHeading, exact: true }),
      ).toHaveCount(0)
      await expect(
        main(page).getByText(/^(Język profilu|Profile language)$/),
      ).toHaveCount(0)
    })

    await test.step('The verified session keeps guest EN while its preference response is pending', async () => {
      discovery.release()
      expect(await preference.read()).toEqual({ locale: 'pl' })
      await expectLocale(page, 'en')
      for (const { saved } of Object.values(copy))
        await expect(page.getByText(saved, { exact: true })).toHaveCount(0)
    })

    await test.step('The real same-context preference response restores PL without changing guest EN', async () => {
      const restored = reply(page, preferences, 'GET')
      preference.release()
      const response = await restored
      expect(response.status()).toBe(200)
      const request = response.request()
      expect(await request.headerValue('learner-activity')).toBeNull()
      expect(
        (await request.headerValue('x-session-instance')) ===
          initial.sessionInstanceId &&
          (await request.headerValue('x-context-version')) ===
            initial.contextVersion,
      ).toBe(true)
      await expectLocale(page, 'pl')
      await expect(
        main(page).getByRole('heading', { name: privateHeading, exact: true }),
      ).toBeVisible()
    })
  } finally {
    await preference.close()
    await discovery.close()
  }
}

test('the active family learner restores PL only after focus revalidation', async ({
  page,
}) => {
  await withSyntheticAccount(page, 'family', async () => {
    await observeRead(page, undefined, () => selectLearner(page, orbit))
    await save(page, 'pl', () => language(page, 'pl').click(), true)
    await verifyFocusRevalidation(page, family + '/session', orbit)
  })
})

test('the individual profile restores PL only after focus revalidation', async ({
  page,
}) => {
  await withSyntheticAccount(page, 'individual', async (password, email) => {
    await expect(
      main(page).getByRole('heading', { name: 'Account', exact: true }),
    ).toBeVisible()
    await save(page, 'pl', () => language(page, 'pl').click(), true)
    await verifyFocusRevalidation(page, '/api/v1/access/session', 'Konto')
    await test.step('A fresh sign-in restores the saved individual PL while the guest language stays EN', async () => {
      await signOut(page)
      await expectLocale(page, 'en')
      await observeRead(page, 'pl', () =>
        signInAgain(page, email, password, 'individual'),
      )
      await expectLocale(page, 'pl')
      await expect(
        main(page).getByRole('heading', { name: 'Konto', exact: true }),
      ).toBeVisible()
    })
  })
})

test('a failed individual save survives a discovery outage and retries against the same profile', async ({
  page,
}) => {
  await withSyntheticAccount(page, 'individual', async () => {
    await save(page, 'pl', () => language(page, 'pl').click(), true)
    await page.route('**' + preferences, (route) => route.abort(), { times: 1 })
    await language(page, 'en').press('Enter')
    const failed = page.getByText('Nie udało się zapisać języka profilu.')
    await expect(failed).toBeVisible()

    await page.route('**' + family + '/session', (route) => route.abort(), {
      times: 1,
    })
    await page.evaluate(() => window.dispatchEvent(new FocusEvent('focus')))
    await expect(button(page, 'Try again')).toBeVisible()
    await expectLocale(page, 'en')
    await expect(failed).toHaveCount(0)

    await observeRead(page, 'pl', () =>
      page.evaluate(() => window.dispatchEvent(new Event('online'))),
    )
    await expectLocale(page, 'pl')
    await expect(failed).toBeVisible()
    await save(
      page,
      'en',
      () => button(page, 'Spróbuj ponownie').press('Enter'),
      false,
    )
    await observeRead(page, 'en', () => page.reload())
  })
})
