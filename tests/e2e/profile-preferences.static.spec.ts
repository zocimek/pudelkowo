import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { deferred } from '../fixtures/deferred'
import type { components } from '../../src/api/family-access/generated/schema'
import type { Locale } from '../../src/locales'
import { nestedApp } from './deployment'

const sessionId = '30000000-0000-4000-8000-000000000033'
const accountId = '30000000-0000-4000-8000-000000000034'
const password = 'Synthetic-family-password-33'
type Profile = components['schemas']['AliasProfile']
const orbit: Profile = {
  profileId: '30000000-0000-4000-8000-000000000035',
  alias: 'Synthetic Orbit',
}
const comet: Profile = {
  profileId: '30000000-0000-4000-8000-000000000036',
  alias: 'Synthetic Comet',
}
const profiles = [orbit, comet]

async function fixture(
  context: BrowserContext,
  orbitLocale?: Locale,
  kind: 'individual' | 'family' = 'family',
  guestLocale: Locale = 'pl',
) {
  const values = new Map([
    [orbit.profileId, orbitLocale],
    [comet.profileId, 'en' as const],
  ])
  let active: Profile | undefined = orbit
  let version = 1
  let signedIn = true
  let picker = false
  let nextSave: 'fail' | 'delay-fail' | 'delay-commit' | 'delay-ack' | undefined
  let delayed: ReturnType<typeof delay> | undefined
  let logout: ReturnType<typeof delay> | undefined
  let nextDiscovery: ReturnType<typeof delay> | undefined
  let nextRead: { hold: ReturnType<typeof delay>; fail: boolean } | undefined
  let preferenceDenied = false
  let discoveries = 0
  const activities: Array<[string, string | undefined]> = []
  const decisions: string[] = []
  const versionHeader = () => String(version)
  const csrf = () => 'synthetic-context-' + versionHeader()
  const session = () => ({
    accountId,
    sessionInstanceId: sessionId,
    contextVersion: versionHeader(),
    csrfToken: csrf(),
    trustedDevice: false,
    activeProfile: active,
  })

  await context.addInitScript((locale) => {
    localStorage.setItem('pudelkowo-language', locale)
  }, guestLocale)
  await context.route(/\/api\/v1\/(?:family-)?access\//, async (route) => {
    const req = route.request()
    const { pathname, search, origin } = new URL(req.url())
    const headers = await req.allHeaders()
    const family = pathname.startsWith('/api/v1/family-access/')
    const action = pathname.split('/').slice(4).join('/')
    const respond = (status: number, json?: unknown) =>
      route.fulfill({
        status,
        json,
        headers: { 'cache-control': 'private, no-store' },
      })
    const problem = (status: number, code: string) => respond(status, { code })
    const inScope = () => headers['x-context-version'] === versionHeader()
    expect(search).toBe('')
    if (action === 'session') {
      expect(headers['learner-activity']).toBeUndefined()
      if (!signedIn || family !== (kind === 'family'))
        return problem(401, 'session_required')
      discoveries++
      const hold = nextDiscovery
      nextDiscovery = undefined
      hold?.started.resolve()
      if (hold) await hold.release.promise
      return respond(
        200,
        family ? session() : { ...session(), profileId: orbit.profileId },
      )
    }
    expect(headers['x-session-instance']).toBe(sessionId)
    if (action === 'session/logout') {
      logout?.started.resolve()
      await logout?.release.promise
      signedIn = false
      active = undefined
      return respond(204)
    }
    if (action === 'profile/preferences') {
      const method = req.method()
      activities.push([method, headers['learner-activity']])
      if (method === 'POST') {
        expect(headers.origin).toBe(origin)
        expect(req.postDataJSON()).toEqual({
          locale: expect.stringMatching(/^(en|pl)$/),
        })
      } else {
        expect(method).toBe('GET')
        expect(req.postData()).toBeNull()
      }
      const mode = method === 'POST' ? nextSave : undefined
      if (mode) nextSave = undefined
      const hold = mode && mode !== 'fail' ? delayed! : undefined
      hold?.started.resolve()
      if (mode === 'delay-commit') await hold!.release.promise
      try {
        if (!inScope()) {
          decisions.push('stale ' + headers['x-context-version'])
          return await problem(409, 'context_changed')
        }
        if (!active || !signedIn) return await problem(401, 'session_required')
        expect(headers['x-csrf-token']).toBe(csrf())
        if (preferenceDenied) return await problem(403, 'csrf_rejected')
        if (method === 'GET') {
          const heldRead = nextRead
          nextRead = undefined
          if (heldRead) {
            heldRead.hold.started.resolve()
            await heldRead.hold.release.promise
            if (heldRead.fail)
              return await problem(503, 'synthetic_future_problem')
          }
          return await respond(200, { locale: values.get(active.profileId) })
        }
        if (mode === 'delay-fail') await hold!.release.promise
        if (mode === 'fail' || mode === 'delay-fail')
          return await problem(503, 'synthetic_future_problem')

        const { locale } = req.postDataJSON() as { locale: Locale }
        decisions.push(active.alias + ' ' + locale)
        values.set(active.profileId, locale)
        if (mode === 'delay-ack') await hold!.release.promise
        return await respond(200, { locale })
      } finally {
        hold?.responded.resolve()
      }
    }

    expect(inScope()).toBe(true)
    if (action === 'session/activity') {
      throw new Error(
        'Settings must only mark activity on the preference request',
      )
    }
    if (req.method() === 'POST') expect(headers['x-csrf-token']).toBe(csrf())
    if (action === 'session/picker-proof') {
      expect(req.postDataJSON()).toEqual({ currentPassword: password })
      if (active) version++
      active = undefined
      picker = true
      return respond(200, {
        session: session(),
        managementProof: {
          proof: 'synthetic-picker-proof',
          scope: 'profile-picker',
          expiresAt: new Date(Date.now() + 300_000).toISOString(),
        },
      })
    }
    expect(picker).toBe(true)
    expect(headers['x-management-proof']).toBe('synthetic-picker-proof')
    if (action === 'profiles') return respond(200, { profiles })
    expect(action).toBe('session/profile')
    active = profiles.find(
      ({ profileId }) => profileId === req.postDataJSON().profileId,
    )
    expect(active).toBeDefined()
    picker = false
    version++
    return respond(200, session())
  })
  return {
    decisions,
    activities,
    values,
    delayLogout() {
      logout = delay()
      return logout
    },
    discoveries: () => discoveries,
    denyPreferences: () => {
      preferenceDenied = true
    },
    allowPreferences: () => {
      preferenceDenied = false
    },
    delayNextDiscovery() {
      nextDiscovery = delay()
      return nextDiscovery
    },
    delayNextRead(fail = false) {
      const hold = delay()
      nextRead = { hold, fail }
      return hold
    },
    failNextSave: () => {
      nextSave = 'fail'
    },
    delayNextSave(mode: 'delay-fail' | 'delay-commit' | 'delay-ack') {
      nextSave = mode
      delayed = delay()
      return delayed
    },
  }
}

function delay() {
  return {
    started: deferred<void>(),
    release: deferred<void>(),
    responded: deferred<void>(),
  }
}
const language = (page: Page) => page.locator('html')
const headerChoice = (page: Page, locale: string) =>
  page.getByRole('banner').getByRole('button', { name: locale, exact: true })
const activeLearner = (page: Page, alias: string) =>
  page.getByRole('heading', { name: alias, level: 1 })

test('restores individual language disclosure and keyboard focus after a passive session check', async ({
  context,
  page,
}) => {
  const api = await fixture(context, 'en', 'individual', 'en')
  await page.goto(nestedApp + '#/access')
  const summary = page.locator('summary')
  const password = page.getByLabel('Current password')
  await password.fill('discard this draft')
  await expect(summary).toHaveAccessibleName('Profile language')
  await expect(summary).toHaveAccessibleDescription('EN · English')
  await summary.press('Enter')
  const options = page.getByRole('group', { name: 'Profile language' })
  await expect(options).toBeVisible()
  await expect(summary).toBeFocused()

  const discovery = api.delayNextDiscovery()
  await page.evaluate(() =>
    document.dispatchEvent(new Event('visibilitychange')),
  )
  try {
    await discovery.started.promise
    await expect(summary).toHaveCount(0)
    await expect(password).toHaveCount(0)
  } finally {
    discovery.release.resolve()
  }
  await expect(summary).toBeFocused()
  await expect(options).toBeVisible()
  await expect(password).toHaveValue('')
  await expect
    .poll(() => api.activities)
    .toEqual([
      ['GET', undefined],
      ['GET', 'interactive'],
      ['GET', undefined],
    ])
})

for (const kind of ['individual', 'family'] as const) {
  test(`uses guest language through ${kind} focus discovery and a failed preference read`, async ({
    context,
    page,
  }) => {
    const api = await fixture(context, 'en', kind)
    await page.goto(nestedApp + '#/access')
    await expect(language(page)).toHaveAttribute('lang', 'en')
    const profileSettings = page.locator('summary').filter({
      has: page.getByText(/^(Profile language|Język profilu)$/),
    })
    await expect(profileSettings).toBeVisible()
    const discovery = api.delayNextDiscovery()
    const read = api.delayNextRead(true)
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    try {
      await discovery.started.promise
      await expect(language(page)).toHaveAttribute('lang', 'pl')
      await expect(profileSettings).toHaveCount(0)
      await headerChoice(page, 'EN').press('Enter')
      await expect(language(page)).toHaveAttribute('lang', 'en')
      await headerChoice(page, 'PL').press('Enter')
      await expect(language(page)).toHaveAttribute('lang', 'pl')
      expect(api.activities).toEqual([['GET', undefined]])

      discovery.release.resolve()
      await read.started.promise
      await expect(profileSettings).toBeVisible()
      await expect(language(page)).toHaveAttribute('lang', 'pl')

      read.release.resolve()
      await expect(page.getByRole('alert')).toBeVisible()
      await expect(language(page)).toHaveAttribute('lang', 'pl')
      await page
        .getByRole('button', { name: 'Spróbuj ponownie' })
        .press('Enter')
      await expect(language(page)).toHaveAttribute('lang', 'en')
      expect(api.activities).toEqual([
        ['GET', undefined],
        ['GET', undefined],
        ['GET', undefined],
      ])
      expect(
        await page.evaluate(() => localStorage.getItem('pudelkowo-language')),
      ).toBe('pl')
    } finally {
      discovery.release.resolve()
      read.release.resolve()
    }
  })
}

test('preserves profile language and save state on fragment navigation, then conceals them on Back and Forward', async ({
  context,
  page,
}) => {
  const api = await fixture(context, 'pl', 'family', 'en')
  await page.goto(nestedApp + '#/access')
  await expect(language(page)).toHaveAttribute('lang', 'pl')
  const save = api.delayNextSave('delay-fail')
  const back = api.delayNextDiscovery()
  const read = api.delayNextRead()
  const failed = page.getByText('Nie udało się zapisać języka profilu.')
  const pending = page.getByText('Zapisywanie języka profilu…')
  try {
    await headerChoice(page, 'EN').click()
    await save.started.promise
    await expect(pending).toBeVisible()
    await page.locator('header a[href="#/exercises"]').first().click()
    await expect(page).toHaveURL(/#\/exercises$/)
    await expect(language(page)).toHaveAttribute('lang', 'pl')
    await expect(pending).toBeVisible()
    save.release.resolve()
    await expect(failed).toBeVisible()

    await page.evaluate(() => {
      location.hash = '#/playground'
    })
    await expect(page).toHaveURL(/#\/playground$/)
    await expect(failed).toBeVisible()
    await expect(language(page)).toHaveAttribute('lang', 'pl')
    expect(api.discoveries()).toBe(1)

    await page.goBack()
    await expect(page).toHaveURL(/#\/exercises$/)
    await back.started.promise
    await expect(language(page)).toHaveAttribute('lang', 'en')
    await expect(failed).toHaveCount(0)
    back.release.resolve()
    await read.started.promise
    await expect(language(page)).toHaveAttribute('lang', 'en')
    await expect(failed).toHaveCount(0)
    read.release.resolve()
    await expect(failed).toBeVisible()
    await expect(language(page)).toHaveAttribute('lang', 'pl')

    const forward = api.delayNextDiscovery()
    try {
      await page.goForward()
      await expect(page).toHaveURL(/#\/playground$/)
      await forward.started.promise
      await expect(language(page)).toHaveAttribute('lang', 'en')
      await expect(failed).toHaveCount(0)
    } finally {
      forward.release.resolve()
    }
    await expect(failed).toBeVisible()
    await page.getByRole('button', { name: 'Spróbuj ponownie' }).press('Enter')
    await expect(page.getByText('Profile language saved.')).toBeVisible()
    expect(api.activities.filter(([method]) => method === 'POST')).toEqual([
      ['POST', 'interactive'],
      ['POST', undefined],
    ])
    expect(api.discoveries()).toBe(3)
  } finally {
    save.release.resolve()
    back.release.resolve()
    read.release.resolve()
  }
})

test('recovers a save interrupted by Back after reconfirming the same learner', async ({
  context,
  page,
}) => {
  const api = await fixture(context, 'pl', 'family', 'en')
  await page.goto(nestedApp + '#/access')
  await expect(language(page)).toHaveAttribute('lang', 'pl')
  await page.locator('header a[href="#/exercises"]').first().click()
  await expect(page).toHaveURL(/#\/exercises$/)
  // Fragment navigation moves focus after the URL changes.
  await expect(page.getByRole('heading', { name: 'Zadania' })).toBeFocused()

  const save = api.delayNextSave('delay-fail')
  const discovery = api.delayNextDiscovery()
  const read = api.delayNextRead()
  const failed = page.getByText('Nie udało się zapisać języka profilu.')
  try {
    await headerChoice(page, 'EN').press('Enter')
    await expect(page.getByText('Zapisywanie języka profilu…')).toBeVisible()
    await save.started.promise
    await page.goBack()
    await expect(page).toHaveURL(/#\/access$/)
    await discovery.started.promise
    await expect(language(page)).toHaveAttribute('lang', 'en')
    await expect(failed).toHaveCount(0)
    discovery.release.resolve()
    await read.started.promise
    await expect(failed).toHaveCount(0)
    read.release.resolve()
    await expect(failed).toBeVisible()
    expect(api.values.get(orbit.profileId)).toBe('pl')
    expect(api.activities.filter(([method]) => method === 'POST')).toEqual([
      ['POST', 'interactive'],
    ])
    save.release.resolve()
    await save.responded.promise
    await page.getByRole('button', { name: 'Spróbuj ponownie' }).press('Enter')
    await expect(page.getByText('Profile language saved.')).toBeVisible()
    expect(api.activities.filter(([method]) => method === 'POST')).toEqual([
      ['POST', 'interactive'],
      ['POST', undefined],
    ])
    expect(api.values.get(orbit.profileId)).toBe('en')
  } finally {
    save.release.resolve()
    discovery.release.resolve()
    read.release.resolve()
  }
})

test('shows a persistent denial, leaves guest language usable and retries passively', async ({
  context,
  page,
}) => {
  const api = await fixture(context, 'pl', 'individual', 'en')
  api.denyPreferences()
  await page.goto(nestedApp + '#/access')
  const error = page.getByRole('alert')
  await expect(error).toHaveText('Profile language is unavailable.')
  expect(api.discoveries()).toBe(2)
  await expect(page.getByText('Profile language', { exact: true })).toHaveCount(
    0,
  )
  await headerChoice(page, 'PL').click()
  await expect(error).toHaveText('Język profilu jest niedostępny.')
  expect(
    await page.evaluate(() => localStorage.getItem('pudelkowo-language')),
  ).toBe('pl')
  await page.getByRole('button', { name: 'Spróbuj ponownie' }).click()
  await expect(error).toBeVisible()
  expect(api.discoveries()).toBe(2)
  api.allowPreferences()
  await page.getByRole('button', { name: 'Spróbuj ponownie' }).click()
  await expect(page.getByText('Wczytano język profilu.')).toBeVisible()
  await expect(page.locator('[data-language-settings] summary')).toBeFocused()
  expect(api.activities).toEqual([
    ['GET', undefined],
    ['GET', undefined],
    ['GET', undefined],
  ])
})

test('conceals the retired binding synchronously and waits for discovery and a read on resume', async ({
  context,
  page,
}) => {
  const api = await fixture(context, 'pl', 'family', 'en')
  await page.goto(nestedApp + '#/access')
  await expect(language(page)).toHaveAttribute('lang', 'pl')
  api.failNextSave()
  await headerChoice(page, 'EN').click()
  const failed = page.getByText('Nie udało się zapisać języka profilu.')
  await expect(failed).toBeVisible()

  const concealed = await page.evaluate(() => {
    window.dispatchEvent(
      new PageTransitionEvent('pagehide', { persisted: true }),
    )
    return {
      locale: document.documentElement.lang,
      profileVisible: document.body.textContent?.includes('Synthetic Orbit'),
    }
  })
  expect(concealed).toEqual({ locale: 'en', profileVisible: false })
  await expect(failed).toHaveCount(0)

  const discovery = api.delayNextDiscovery()
  const read = api.delayNextRead()
  try {
    await page.evaluate(() => {
      window.dispatchEvent(
        new PageTransitionEvent('pageshow', { persisted: true }),
      )
    })
    await discovery.started.promise
    await expect(activeLearner(page, orbit.alias)).toHaveCount(0)
    await expect(language(page)).toHaveAttribute('lang', 'en')
    discovery.release.resolve()
    await read.started.promise
    await expect(language(page)).toHaveAttribute('lang', 'en')
    await expect(failed).toHaveCount(0)
    read.release.resolve()
    await expect(language(page)).toHaveAttribute('lang', 'pl')
    await expect(activeLearner(page, orbit.alias)).toBeVisible()
    await expect(failed).toHaveCount(0)
  } finally {
    discovery.release.resolve()
    read.release.resolve()
  }
})

async function switchLearner(page: Page, locale: Locale, alias: string) {
  const [change, current, open] =
    locale === 'en'
      ? ([
          'Switch learner',
          'Current password',
          'Open the family picker',
        ] as const)
      : (['Zmień ucznia', 'Aktualne hasło', 'Otwórz wybór ucznia'] as const)
  const main = page.getByRole('main')
  await main.getByRole('button', { name: change, exact: true }).press('Enter')
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: change, exact: true })
    .press('Enter')
  await main.getByLabel(current, { exact: true }).fill(password)
  await main.getByRole('button', { name: open, exact: true }).press('Enter')
  // Opening the manager picker clears the active profile and restores guest PL.
  await main.getByRole('combobox', { name: 'Wybierz ucznia' }).press('Enter')
  await page.getByRole('option', { name: alias, exact: true }).click()
  await main
    .getByRole('button', {
      name: 'Przejdź do profilu ucznia',
      exact: true,
    })
    .press('Enter')
  await expect(activeLearner(page, alias)).toBeVisible()
}

test('saves the profile locale, retries passively, and restores guest PL across tabs', async ({
  context,
  page,
}) => {
  const api = await fixture(context)
  await page.setViewportSize({ width: 390, height: 640 })
  const second = await context.newPage()
  await page.goto(nestedApp + '#/access')
  await second.goto(nestedApp + '#/access')
  await expect(activeLearner(page, orbit.alias)).toBeVisible()
  await expect(activeLearner(second, orbit.alias)).toBeVisible()
  await expect(language(page)).toHaveAttribute('lang', 'pl')
  await expect.poll(() => api.activities.length).toBeGreaterThanOrEqual(2)
  expect(
    api.activities.every(
      ([method, activity]) => method === 'GET' && activity === undefined,
    ),
  ).toBe(true)

  await page
    .locator('summary')
    .filter({ has: page.getByText('Język profilu', { exact: true }) })
    .press('Enter')
  await expect.poll(() => api.activities).toContainEqual(['GET', 'interactive'])
  api.failNextSave()
  const choice = page
    .getByRole('group', { name: 'Język profilu' })
    .getByRole('button', { name: 'EN · English', exact: true })
  await choice.press('Enter')
  await expect(page.getByRole('alert')).toHaveText(
    'Nie udało się zapisać języka profilu.',
  )
  await expect(language(page)).toHaveAttribute('lang', 'pl')
  await expect(choice).toBeFocused()
  await page.getByRole('button', { name: 'Spróbuj ponownie' }).press('Enter')
  await expect(page.getByText('Profile language saved.')).toBeVisible()
  await expect(language(page)).toHaveAttribute('lang', 'en')
  expect(api.activities.filter(([method]) => method === 'POST')).toEqual([
    ['POST', 'interactive'],
    ['POST', undefined],
  ])
  expect(
    await page.evaluate(() => localStorage.getItem('pudelkowo-language')),
  ).toBe('pl')

  await second.bringToFront()
  await second.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(language(second)).toHaveAttribute('lang', 'en')
  expect(
    api.activities.filter(
      ([method, activity]) => method === 'GET' && activity === 'interactive',
    ),
  ).toHaveLength(1)
  await second
    .getByRole('button', { name: 'Sign out', exact: true })
    .press('Enter')
  await second
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Sign out', exact: true })
    .press('Enter')
  for (const tab of [page, second]) {
    await expect(language(tab)).toHaveAttribute('lang', 'pl')
    await expect(tab.getByText('Profile language saved.')).toHaveCount(0)
    expect(
      await tab.evaluate(() => localStorage.getItem('pudelkowo-language')),
    ).toBe('pl')
  }
})

test('drops late acknowledgements and rejects stale writes across a two-tab learner handoff', async ({
  context,
  page,
}) => {
  const api = await fixture(context, 'en')
  const second = await context.newPage()
  await page.goto(nestedApp + '#/access')
  await second.goto(nestedApp + '#/access')
  await expect(language(page)).toHaveAttribute('lang', 'en')
  await expect(language(second)).toHaveAttribute('lang', 'en')

  const late = api.delayNextSave('delay-ack')
  await headerChoice(page, 'PL').press('Enter')
  await late.started.promise
  await expect(page.getByText('Saving profile language…')).toBeVisible()
  await expect(headerChoice(page, 'PL')).toBeDisabled()
  await expect(headerChoice(page, 'PL')).toBeFocused()
  await switchLearner(second, 'en', comet.alias)
  await expect(activeLearner(page, comet.alias)).toBeVisible()
  await expect(language(page)).toHaveAttribute('lang', 'en')
  late.release.resolve()
  await late.responded.promise
  await expect.poll(() => api.decisions).toEqual(['Synthetic Orbit pl'])
  await expect(page.getByText('Profile language saved.')).toHaveCount(0)
  await expect(language(page)).toHaveAttribute('lang', 'en')

  const stale = api.delayNextSave('delay-commit')
  await headerChoice(page, 'PL').press('Enter')
  await stale.started.promise
  await switchLearner(second, 'en', orbit.alias)
  await expect(activeLearner(page, orbit.alias)).toBeVisible()
  await expect(language(page)).toHaveAttribute('lang', 'pl')
  stale.release.resolve()
  await stale.responded.promise
  await expect
    .poll(() => api.decisions)
    .toEqual(['Synthetic Orbit pl', 'stale 3'])
  expect(api.values.get(comet.profileId)).toBe('en')
  await expect(page.getByText('Zapisano język profilu.')).toHaveCount(0)
  await expect(
    page.getByText('Nie udało się zapisać języka profilu.'),
  ).toHaveCount(0)
})

test('keeps guest language and family privacy while logout and a preference reply are delayed', async ({
  context,
  page,
}) => {
  const api = await fixture(context, 'en')
  const peer = await context.newPage()
  const access = nestedApp + '#/access?returnTo=%23%2Fhome'
  for (const tab of [page, peer]) {
    await tab.goto(access)
    await expect(activeLearner(tab, orbit.alias)).toBeVisible()
    await expect(language(tab)).toHaveAttribute('lang', 'en')
  }

  const late = api.delayNextSave('delay-ack')
  await headerChoice(page, 'PL').press('Enter')
  await late.started.promise
  await expect(page.getByText('Saving profile language…')).toBeVisible()

  const logout = api.delayLogout()
  const signOut = { name: 'Sign out', exact: true }
  await peer.getByRole('button', signOut).press('Enter')
  await peer
    .getByRole('alertdialog')
    .getByRole('button', signOut)
    .press('Enter')
  await logout.started.promise
  for (const tab of [page, peer]) {
    await expect(language(tab)).toHaveAttribute('lang', 'pl')
    await expect(
      tab.getByText(/Wylogowanie oczekuje na potwierdzenie/),
    ).toBeVisible()
    await expect(tab.getByText(orbit.alias, { exact: true })).toHaveCount(0)
    await expect(tab.getByText('Język profilu', { exact: true })).toHaveCount(0)
    await expect(tab.getByText('Zapisywanie języka profilu…')).toHaveCount(0)
  }

  late.release.resolve()
  await late.responded.promise
  await page.goto('about:blank')
  await page.goBack({ waitUntil: 'domcontentloaded' })
  await expect(language(page)).toHaveAttribute('lang', 'pl')
  await expect(
    page.getByText(/Wylogowanie oczekuje na potwierdzenie/),
  ).toBeVisible()
  await expect(page.getByText(orbit.alias, { exact: true })).toHaveCount(0)
  await expect(page.getByText('Zapisano język profilu.')).toHaveCount(0)
  expect(api.values.get(orbit.profileId)).toBe('pl')

  logout.release.resolve()
  await expect(page.getByRole('button', { name: 'Zaloguj się' })).toBeVisible()
  await expect(peer.getByRole('button', { name: 'Wykonaj krok' })).toBeVisible()
  await expect(
    peer.getByText(/Wylogowanie oczekuje na potwierdzenie/),
  ).toHaveCount(0)
})
