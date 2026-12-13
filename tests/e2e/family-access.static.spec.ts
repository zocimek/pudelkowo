import { expect, test, type BrowserContext } from '@playwright/test'
import axe from 'axe-core'
import type { components } from '../../src/api/family-access/generated/schema'
import { deferred } from '../fixtures/deferred'
import { nestedApp } from './deployment'

type Profile = components['schemas']['AliasProfile']
const email = 'family-32@example.test'
const password = 'Synthetic-family-password-32'
const proof = 'synthetic-picker-proof'
const id = '30000000-0000-4000-8000-000000000001'
const accountId = '30000000-0000-4000-8000-000000000002'

const orbit = {
  profileId: '30000000-0000-4000-8001-000000000001',
  alias: 'Synthetic Orbit',
}
const comet = {
  profileId: '30000000-0000-4000-8001-000000000002',
  alias: 'Synthetic Comet',
}

async function familyFixture(
  context: BrowserContext,
  initial?: 'picker' | 'learner',
) {
  let activated = false
  let loggedIn = Boolean(initial)
  let authorized = false
  let version = 1
  let pickerProof = false
  let securityProof = false
  let selected = initial === 'learner' ? orbit : undefined
  let expire: 'profile' | 'session' | undefined
  let pausedResponse: { action: string; until: Promise<void> } | undefined
  const profiles: Profile[] = initial ? [comet, orbit] : []
  const exit = initial ? deferred<void>() : undefined
  const actions: string[] = []
  const session = () => ({
    accountId,
    sessionInstanceId: id,
    contextVersion: String(version),
    csrfToken: 'fixture-csrf',
    trustedDevice: false,
    activeProfile: selected,
  })
  const access = () => ({
    session: session(),
    managementProof: {
      proof,
      scope: 'profile-picker',
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
    },
  })

  await context.route(/\/api\/v1\/(?:family-)?access\//, async (route) => {
    const req = route.request()
    const { pathname, search } = new URL(req.url())
    expect(search).toBe('')
    const family = pathname.startsWith('/api/v1/family-access/')
    const action = pathname.split('/').slice(4).join('/')
    const headers = req.headers()
    const respond = (status: number, json?: unknown) =>
      route.fulfill({
        status,
        json,
        headers: { 'cache-control': 'private, no-store' },
      })
    const problem = (status: number, code: string) => respond(status, { code })

    if (family && pausedResponse?.action === action) await pausedResponse.until
    if (action === 'session') {
      expect(headers['x-management-proof']).toBeUndefined()
      return family && loggedIn && expire !== 'session'
        ? respond(200, session())
        : problem(401, 'session_required')
    }

    if (action === 'profile/preferences') {
      expect(req.method()).toBe('GET')
      expect(headers['learner-activity']).toBeUndefined()
      if (headers['x-context-version'] !== String(version))
        return problem(409, 'context_changed')
      return loggedIn && selected && expire !== 'session'
        ? respond(200, {})
        : problem(401, 'session_required')
    }
    actions.push(action === 'profiles' ? req.method() + ' profiles' : action)
    if (action === 'enrollment') {
      expect(req.postDataJSON()).toEqual({ email })
      return respond(202)
    }
    if (action === 'enrollment/activate') {
      expect(family).toBe(true)
      expect(req.postDataJSON()).toEqual({
        challengeProof: 'synthetic-activation-proof',
        accountKind: 'family',
        newPassword: password,
      })
      if (!authorized) return problem(403, 'family_not_authorized')
      activated = true
      return respond(204)
    }
    if (action === 'login') {
      expect(family).toBe(true)
      expect(req.postDataJSON()).toEqual({
        email,
        password,
        trustDevice: false,
      })
      expect(activated).toBe(true)
      loggedIn = true
      pickerProof = true
      return respond(200, { accountKind: 'family', ...access() })
    }
    if (!loggedIn || expire === 'session')
      return problem(401, 'session_required')
    expect(headers['x-session-instance']).toBe(id)
    if (action === 'session/logout') {
      await exit?.promise
      loggedIn = false
      return respond(204)
    }
    expect(headers['x-context-version']).toBe(String(version))
    if (action === 'session/activity') return respond(204)
    if (
      action === 'session/picker-proof' ||
      action === 'session/management-proof'
    ) {
      expect(headers['x-csrf-token']).toBe('fixture-csrf')
      if (req.postDataJSON().currentPassword !== password)
        return problem(401, 'invalid_credentials')
      if (selected) version++
      selected = undefined
      securityProof = action === 'session/management-proof'
      pickerProof = !securityProof
      return respond(
        200,
        securityProof
          ? {
              proof: 'synthetic-account-security',
              scope: 'account-security',
              expiresAt: new Date(Date.now() + 300_000).toISOString(),
            }
          : access(),
      )
    }
    if (action === 'session/revoke-others') {
      expect(securityProof).toBe(true)
      expect(headers['x-management-proof']).toBe('synthetic-account-security')
      expect(req.postDataJSON()).toEqual({ currentPassword: password })
      return respond(204)
    }
    if (!pickerProof || expire === 'profile') {
      expire = undefined
      return problem(403, 'proof_required')
    }
    expect(headers['x-management-proof']).toBe(proof)
    if (action === 'profiles' && req.method() === 'GET')
      return respond(200, { profiles })
    expect(headers['x-csrf-token']).toBe('fixture-csrf')
    if (action === 'profiles') {
      expect(headers['idempotency-key']).toMatch(/^[a-f0-9-]{36}$/)
      const alias = req.postDataJSON().alias
      const profile = {
        profileId: `30000000-0000-4000-8001-00000000000${profiles.length + 1}`,
        alias,
      }
      profiles.push(profile)
      profiles.sort((a, b) =>
        Buffer.compare(Buffer.from(a.alias), Buffer.from(b.alias)),
      )
      return respond(200, profile)
    }
    expect(action).toBe('session/profile')
    selected = profiles.find(
      ({ profileId }) => profileId === req.postDataJSON().profileId,
    )
    if (!selected) return problem(403, 'profile_denied')
    version++
    pickerProof = false
    return respond(200, session())
  })
  return {
    actions,
    finishExit: () => exit?.resolve(),
    pauseResponse(action: string) {
      const paused = deferred<void>()
      pausedResponse = { action, until: paused.promise }
      return () => {
        pausedResponse = undefined
        paused.resolve()
      }
    },
    authorize: () => {
      authorized = true
    },
    expireProof: () => {
      expire = 'profile'
    },
    expireSession: () => {
      expire = 'session'
    },
  }
}

const wording = {
  en: {
    signIn: 'Sign in',
    enroll: 'Create a test account',
    send: 'Send email',
    activate: 'Activate your account',
    denied: 'Family activation is unavailable',
    kind: 'Account type',
    family: 'Test family',
    email: 'Email address',
    password: 'Password',
    current: 'Current password',
    newPassword: 'New password',
    repeat: 'Repeat new password',
    picker: 'Choose a learner',
    alias: 'Learner alias',
    add: 'Add learner',
    enter: 'Continue with this learner',
    switch: 'Switch learner',
    open: 'Open the family picker',
    cancel: 'Cancel',
    empty: 'This family has no learner profiles yet.',
    expired: 'Family access expired.',
    invalid: 'The email or password could not be verified.',
    guest: 'Continue as a guest',
    resume: 'Return to learning',
    activeNavigation: 'Navigation · Synthetic Orbit',
    learningNavigation: 'Navigation · Home',
    step: 'Take one step',
    security: 'Account security',
    confirm: 'Confirm password',
    revoke: 'Sign out other sessions',
    revoked: 'All other sessions were signed out.',
    back: 'Back to family access',
  },
  pl: {
    signIn: 'Zaloguj się',
    enroll: 'Utwórz konto testowe',
    send: 'Wyślij e-mail',
    activate: 'Aktywuj konto',
    denied: 'To konto testowe nie ma dostępu',
    kind: 'Rodzaj konta',
    family: 'Rodzinne testowe',
    email: 'Adres e-mail',
    password: 'Hasło',
    current: 'Aktualne hasło',
    newPassword: 'Nowe hasło',
    repeat: 'Powtórz nowe hasło',
    picker: 'Wybierz ucznia',
    alias: 'Pseudonim ucznia',
    add: 'Dodaj ucznia',
    enter: 'Przejdź do profilu ucznia',
    switch: 'Zmień ucznia',
    open: 'Otwórz wybór ucznia',
    cancel: 'Anuluj',
    empty: 'Ta rodzina nie ma jeszcze profili uczniów.',
    expired: 'Dostęp rodzinny wygasł.',
    invalid: 'Nie udało się potwierdzić adresu e-mail lub hasła.',
    guest: 'Ucz się dalej jako gość',
    resume: 'Wróć do nauki',
    activeNavigation: 'Nawigacja · Synthetic Orbit',
    learningNavigation: 'Nawigacja · Start',
    step: 'Wykonaj krok',
    security: 'Bezpieczeństwo konta',
    confirm: 'Potwierdź hasło',
    revoke: 'Zakończ inne sesje',
    revoked: 'Wszystkie pozostałe sesje zostały zakończone.',
    back: 'Wróć do dostępu rodzinnego',
  },
} as const

for (const locale of ['pl', 'en'] as const) {
  test(`caregiver activates and hands off a family profile in ${locale}`, async ({
    page,
    context,
  }) => {
    const api = await familyFixture(context)
    const t = wording[locale]
    await page.setViewportSize({ width: 390, height: 640 })
    await page.addInitScript(
      (lang) => localStorage.setItem('pudelkowo-language', lang),
      locale,
    )
    const main = page.getByRole('main')
    const button = (name: string) =>
      main.getByRole('button', { name, exact: true })
    const field = (name: string) => main.getByLabel(name, { exact: true })
    const heading = (name: string) =>
      main.getByRole('heading', { name, exact: true, level: 1 })
    async function choose(label: string, option: string) {
      const select = main.getByRole('combobox', { name: label })
      await select.press('Enter')
      await page.getByRole('option', { name: option, exact: true }).click()
      await expect(page.getByRole('listbox', { name: label })).toHaveCount(0)
      await expect(select).toHaveText(option)
      await expect(select).toBeFocused()
    }

    await page.goto(nestedApp + '#/access')
    await main.getByRole('link', { name: t.enroll }).press('Enter')
    await expect(heading(t.enroll)).toBeFocused()
    await expect(main.getByRole('combobox')).toHaveCount(0)
    await field(t.email).fill(email)
    await button(t.send).press('Enter')
    await expect.poll(() => api.actions).toEqual(['enrollment'])

    await page.goto(
      nestedApp +
        '#/access/activate?token=synthetic-activation-proof&returnTo=%23%2Fhome',
    )
    await expect(heading(t.activate)).toBeFocused()
    expect(page.url()).not.toContain('synthetic-activation-proof')
    expect(api.actions).toEqual(['enrollment'])
    const kind = main.getByRole('combobox', { name: t.kind })
    await kind.press('Enter')
    const individual = page.getByRole('option', {
      name: locale === 'pl' ? 'Indywidualne' : 'Individual',
      exact: true,
    })
    await expect(individual).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('option', { name: t.family })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('listbox', { name: t.kind })).toHaveCount(0)
    await expect(kind).toHaveText(t.family)
    await expect(kind).toBeFocused()
    await field(t.newPassword).fill(password)
    await field(t.repeat).fill(password)
    await button(t.activate).press('Enter')
    await expect(main.getByRole('alert')).toContainText(t.denied)
    api.authorize()
    await button(t.activate).press('Enter')
    await expect(button(t.signIn)).toBeVisible()
    await expect(main.getByRole('combobox', { name: t.kind })).toHaveCount(0)
    await field(t.email).fill(email)
    await field(t.password).fill(password)
    await button(t.signIn).press('Enter')

    await expect(main.getByText(t.empty, { exact: false })).toBeVisible()
    await expect(heading(t.picker)).toBeFocused()
    const other = await context.newPage()
    await other.goto(nestedApp + '#/access')
    await expect(other.getByRole('button', { name: t.open })).toBeVisible()
    await expect(other.getByRole('button', { name: t.add })).toHaveCount(0)
    expect(
      api.actions.filter((action) => action === 'GET profiles'),
    ).toHaveLength(1)

    for (const alias of ['Synthetic Orbit', 'Synthetic Comet']) {
      await field(t.alias).fill(alias)
      await button(t.add).press('Enter')
      await expect(field(t.alias)).toHaveValue('')
      await expect(heading(t.picker)).toBeVisible()
    }

    const aliasDraft = field(t.alias)
    await aliasDraft.fill('Synthetic draft')
    await expect(aliasDraft).toBeFocused()
    const resumeDiscovery = api.pauseResponse('session')
    try {
      await page.evaluate(() => window.dispatchEvent(new Event('focus')))
      await expect(aliasDraft).toHaveCount(0)
      await expect(heading(t.picker)).toHaveCount(0)
    } finally {
      resumeDiscovery()
    }
    await expect(aliasDraft).toBeFocused()
    await expect(aliasDraft).toHaveValue('Synthetic draft')
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.type('Updated synthetic draft')
    await expect(aliasDraft).toHaveValue('Updated synthetic draft')
    await aliasDraft.clear()

    await choose(t.picker, 'Synthetic Orbit')
    api.expireProof()
    await button(t.enter).press('Enter')
    await expect(main.getByRole('alert')).toContainText(t.expired)
    await expect(main.getByRole('combobox')).toHaveCount(0)
    await expect(main.getByText('Synthetic Orbit')).toHaveCount(0)
    await field(t.current).fill(password)
    await button(t.open).press('Enter')
    await choose(t.picker, 'Synthetic Orbit')
    await button(t.enter).press('Enter')
    await expect(heading('Synthetic Orbit')).toBeFocused()
    await expect(main.getByText('Synthetic Comet')).toHaveCount(0)
    await expect(
      other.getByRole('heading', { name: 'Synthetic Orbit', level: 1 }),
    ).toBeVisible()
    await expect(other.getByText('Synthetic Comet')).toHaveCount(0)
    await other.close()

    await button(t.switch).press('Enter')
    const dialog = page.getByRole('alertdialog')
    await expect(dialog.getByRole('button', { name: t.cancel })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(button(t.switch)).toBeFocused()
    await button(t.switch).press('Enter')
    await dialog.getByRole('button', { name: t.switch }).press('Enter')
    await expect(field(t.current)).toBeFocused()
    await field(t.current).fill('wrong-synthetic-password')
    const resumeConfirmation = api.pauseResponse('session/picker-proof')
    try {
      await button(t.open).press('Enter')
      await page.evaluate(() => window.dispatchEvent(new Event('focus')))
      await expect(field(t.current)).toHaveCount(0)
      await expect(main.getByRole('alert')).toHaveCount(0)
    } finally {
      resumeConfirmation()
    }
    await expect(main.getByRole('alert')).toHaveText(t.invalid)
    await expect(heading('Synthetic Orbit')).toBeVisible()

    const navigation = page.getByRole('button', {
      name: t.activeNavigation,
      exact: true,
    })
    await expect(navigation).toHaveText('Synthetic Orbit')
    await navigation.press('Enter')
    await expect(navigation).toHaveAttribute('aria-expanded', 'true')
    await expect(
      page
        .getByRole('navigation')
        .getByRole('link', { name: 'Synthetic Orbit' }),
    ).toHaveAttribute('aria-current', 'page')
    await navigation.press('Escape')
    await expect(navigation).toBeFocused()
    await expect(navigation).toHaveAttribute('aria-expanded', 'false')
    await expect(main.getByRole('link', { name: t.guest })).toHaveCount(0)
    const resume = main.getByRole('link', { name: t.resume, exact: true })
    await expect(resume).toHaveCount(1)
    await resume.press('Enter')
    await expect(
      page.getByRole('button', { name: t.learningNavigation, exact: true }),
    ).toBeVisible()
    await button(t.step).press('Enter')
    await expect(main.locator('[data-box="A"] strong')).toHaveText('3')
    await expect(main.locator('[data-box="A"] strong')).toBeVisible()
    await page.goto(nestedApp + '#/access?returnTo=%23%2Fhome')
    await expect(heading('Synthetic Orbit')).toBeVisible()
    await button(t.switch).press('Enter')
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: t.switch })
      .press('Enter')
    await field(t.current).fill(password)
    await button(t.open).press('Enter')
    await choose(t.picker, 'Synthetic Comet')
    await button(t.enter).press('Enter')
    await expect(heading('Synthetic Comet')).toBeFocused()
    await expect(main.getByText('Synthetic Orbit')).toHaveCount(0)

    await page.clock.setFixedTime(new Date(Date.now() + 10 * 60_000))
    await button(t.security).press('Enter')
    await dialog.getByRole('button', { name: t.security }).press('Enter')
    await field(t.current).fill(password)
    await button(t.confirm).press('Enter')
    await expect(heading(t.security)).toBeVisible()
    await expect(main.getByText('Synthetic Comet')).toHaveCount(0)
    await field(t.current).fill(password)
    await button(t.revoke).press('Enter')
    await expect(
      main.getByRole('status').filter({ hasText: t.revoked }),
    ).toBeVisible()
    await button(t.back).press('Enter')
    await expect(button(t.open)).toBeVisible()
    const browserStorage = await page.evaluate(() =>
      JSON.stringify([localStorage, sessionStorage]),
    )
    expect(browserStorage).not.toContain(proof)
    expect(browserStorage).not.toContain('Synthetic Orbit')

    await field(t.current).fill(password)
    await button(t.open).press('Enter')
    await expect(main.getByRole('combobox', { name: t.picker })).toBeVisible()
    await page.evaluate(axe.source)
    const audit = await page.evaluate(() => axe.run())
    expect(audit.violations).toEqual([])
    expect(audit.incomplete).toEqual([])
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true)
    await page.reload()
    await expect(button(t.open)).toBeVisible()
    await expect(main.getByRole('combobox')).toHaveCount(0)
    api.expireSession()
    await page.reload()
    await expect(button(t.signIn)).toBeVisible()
    await main.getByRole('link', { name: t.guest }).press('Enter')
    await expect(button(t.step)).toBeVisible()
  })
}

for (const initial of ['picker', 'learner'] as const) {
  test(`family ${initial} stays private across tabs and Back while sign-out is pending`, async ({
    page,
    context,
  }) => {
    const api = await familyFixture(context, initial)
    await context.addInitScript(() =>
      localStorage.setItem('pudelkowo-language', 'en'),
    )
    await page.goto(nestedApp + '#/home')
    await page.getByRole('button', { name: wording.en.step }).click()
    await expect(page.locator('main [data-box="A"] strong')).toHaveText('3')
    await expect(page.locator('main [data-box="A"] strong')).toBeVisible()
    const access = nestedApp + '#/access?returnTo=%23%2Fhome'
    await page.goto(access)
    const peer = await context.newPage()
    await peer.goto(access)

    if (initial === 'picker') {
      await page.getByLabel(wording.en.current, { exact: true }).fill(password)
      await page.getByRole('button', { name: wording.en.open }).click()
      const roster = page.getByRole('combobox', { name: wording.en.picker })
      await roster.press('Enter')
      await expect(
        page.getByRole('option', { name: comet.alias }),
      ).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(
        peer.getByRole('button', { name: wording.en.open }),
      ).toBeVisible()
    } else {
      for (const tab of [page, peer]) {
        await expect(
          tab.getByRole('heading', { name: orbit.alias }),
        ).toBeVisible()
      }
    }

    const signOut = { name: 'Sign out', exact: true }
    await page.getByRole('button', signOut).click()
    await page.getByRole('alertdialog').getByRole('button', signOut).click()
    await expect(page.locator('main [data-box="A"] strong')).toHaveText('3')
    await expect(page.locator('main [data-box="A"] strong')).toBeVisible()
    for (const tab of [page, peer]) {
      await expect(
        tab.getByRole('status').filter({ hasText: 'Sign-out is pending' }),
      ).toBeVisible()
      await expect(tab.getByText(orbit.alias, { exact: true })).toHaveCount(0)
      await expect(tab.getByText(comet.alias, { exact: true })).toHaveCount(0)
      await expect(tab.getByRole('button', signOut)).toHaveCount(0)
      await expect(
        tab.getByRole('button', { name: wording.en.open }),
      ).toHaveCount(0)
    }
    await expect.poll(() => api.actions).toContain('session/logout')
    await peer.goto('about:blank')
    await peer.goBack({ waitUntil: 'domcontentloaded' })
    await expect(
      peer.getByRole('status').filter({ hasText: 'Sign-out is pending' }),
    ).toBeVisible()
    await expect(peer.getByText(orbit.alias, { exact: true })).toHaveCount(0)
    await expect(peer.getByText(comet.alias, { exact: true })).toHaveCount(0)
    await expect(
      peer.getByRole('combobox', { name: wording.en.picker }),
    ).toHaveCount(0)
    await expect(
      peer.getByRole('button', { name: wording.en.signIn }),
    ).toHaveCount(0)

    api.finishExit()
    await expect(
      peer.getByRole('button', { name: wording.en.signIn }),
    ).toBeVisible()
    await expect(
      page.getByRole('status').filter({ hasText: 'Sign-out is pending' }),
    ).toHaveCount(0)
  })
}
