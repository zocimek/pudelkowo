import { execFileSync, spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  unlink,
  writeFile,
} from 'node:fs/promises'
import { join } from 'node:path'
import { chromium, expect, test, type Page } from '@playwright/test'
import type { components } from '../../src/api/family-access/generated/schema'
import { deferred } from '../fixtures/deferred'

type FamilySession = components['schemas']['FamilySession']

const mailbox = '.ai/qa/test-mail'
const evidence = '/private/tmp/p32-owner-evidence'
const access = '/#/access'
const familyAPI = '/api/v1/family-access'
const individualAPI = '/api/v1/access'
const orbit = 'Synthetic Orbit'
const comet = 'Synthetic Comet'
const picker = 'Choose a learner'
const openPicker = 'Open the family picker'
const security = 'Account security'

// From the checkout root, start the HTTPS stack with
// sh .ai/scripts/test-env-up.sh --accounts
// and run npx playwright test -c tests/qa/family-access.config.ts.

test.beforeEach(async ({ context, baseURL }) => {
  if (!baseURL) throw new Error('Checkout-owned HTTPS preview is required')
  const origin = new URL(baseURL).origin
  await context.route('**/*', (route) =>
    new URL(route.request().url()).origin === origin
      ? route.continue()
      : route.abort(),
  )
})

function controls(page: Page) {
  const main = page.getByRole('main')
  return {
    main,
    button: (name: string) => main.getByRole('button', { name, exact: true }),
    field: (name: string) => main.getByLabel(name, { exact: true }),
    heading: (name: string) =>
      main.getByRole('heading', { name, exact: true, level: 1 }),
    async choose(label: string, option: string) {
      const select = main.getByRole('combobox', { name: label, exact: true })
      await select.press('Enter')
      await page.getByRole('option', { name: option, exact: true }).click()
      await expect(page.getByRole('listbox', { name: label })).toHaveCount(0)
      await expect(select).toHaveText(option)
      await expect(select).toBeFocused()
    },
  }
}

async function fillSecret(page: Page, label: string, value: string) {
  try {
    await controls(page).field(label).fill(value)
  } catch {
    throw new Error(`Could not fill the ${label} field`)
  }
}

async function requestActivation(page: Page, email: string, url = access) {
  const ui = controls(page)
  await page.goto(url)
  await page.getByRole('button', { name: 'EN', exact: true }).click()
  await ui.main
    .getByRole('link', { name: 'Create a test account', exact: true })
    .click()
  await expect(ui.heading('Create a test account')).toBeVisible()
  await ui.field('Email address').fill(email)
  await ui.button('Send email').press('Enter')
  await expect(ui.main.getByRole('status')).toHaveText(
    'If this address can be used, an activation link will be sent.',
  )
}

async function activationMail(email: string) {
  let delivered: { path: string; body: string } | undefined
  await expect
    .poll(
      async () => {
        const names = (await readdir(mailbox)).filter((name) =>
          /^[a-f0-9]{64}\.json$/.test(name),
        )
        for (const name of names) {
          const path = join(mailbox, name)
          let message
          try {
            message = JSON.parse(await readFile(path, 'utf8'))
          } catch (error) {
            if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue
            throw new Error('Could not read the completed local QA mail')
          }
          if (
            message.to === email &&
            message.subject === 'Verify your QA account'
          ) {
            if (typeof message.body !== 'string')
              throw new Error('Local QA mail is missing its activation link')
            delivered = { path, body: message.body }
            return true
          }
        }
        return false
      },
      { message: 'Local activation mail arrived for the synthetic recipient' },
    )
    .toBe(true)
  if (!delivered) throw new Error('Local activation mail is unavailable')
  return delivered
}

async function openActivation(page: Page, body: string) {
  let proof: string | null
  try {
    const url = new URL(body)
    const [route, query] = url.hash.split('?')
    proof = new URLSearchParams(query).get('token')
    if (
      url.origin !== new URL(page.url()).origin ||
      url.pathname !== '/' ||
      url.username ||
      url.password ||
      url.search ||
      route !== '#/access/activate' ||
      !proof
    )
      throw new Error('Unexpected activation link')
    await page.goto(url.href)
  } catch {
    throw new Error('Could not open checkout-owned activation mail')
  }
  await expect(controls(page).heading('Activate your account')).toBeVisible()
  await expect
    .poll(() => page.evaluate(() => !location.hash.includes('token=')))
    .toBe(true)
  return proof
}

function familyGrant(action: 'family-grant' | 'family-revoke', email: string) {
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
    throw new Error(`Checkout-owned ${action} failed for the synthetic fixture`)
  }
}

async function activateFamily(page: Page, password: string, status: number) {
  const ui = controls(page)
  await ui.choose('Account type', 'Test family')
  await fillSecret(page, 'New password', password)
  await fillSecret(page, 'Repeat new password', password)
  const reply = responseTo(page, familyAPI + '/enrollment/activate', 'POST')
  await ui.button('Activate your account').press('Enter')
  const response = await reply
  expect(response.status()).toBe(status)
  if (status === 403)
    expect((await response.json()).code).toBe('family_not_authorized')
}

function responseTo(page: Page, path: string, method: string) {
  return page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === path &&
      response.request().method() === method,
  )
}

async function signIn(
  page: Page,
  email: string,
  password: string,
  accountKind: 'family' | 'individual',
) {
  const ui = controls(page)
  await expect(
    ui.main.getByRole('combobox', { name: 'Account type' }),
  ).toHaveCount(0)
  await ui.field('Email address').fill(email)
  await fillSecret(page, 'Password', password)
  const reply = responseTo(page, familyAPI + '/login', 'POST')
  await ui.button('Sign in').press('Enter')
  const response = await reply
  expect(response.status()).toBe(200)
  expect(Object.hasOwn(response.request().postDataJSON(), 'accountKind')).toBe(
    false,
  )
  expect((await response.json()).accountKind).toBe(accountKind)
}

async function confirmPrompt(page: Page, action: string) {
  await controls(page).button(action).press('Enter')
  const dialog = page.getByRole('alertdialog')
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await dialog.getByRole('button', { name: action, exact: true }).press('Enter')
  await expect(controls(page).field('Current password')).toBeFocused()
}

async function expectLearner(page: Page, alias: string, sibling: string) {
  const ui = controls(page)
  await expect(ui.heading(alias)).toBeVisible()
  await expect(ui.main.getByText(sibling, { exact: true })).toHaveCount(0)
  await expect(ui.button('Add learner')).toHaveCount(0)
  await expect(ui.button('Sign out other sessions')).toHaveCount(0)
}

async function liveSession(page: Page): Promise<FamilySession> {
  const session = await page.evaluate(async (path) => {
    const response = await fetch(path)
    return response.ok ? response.json() : null
  }, familyAPI + '/session')
  if (!session) throw new Error('Family session discovery failed')
  return session
}

// These same-origin requests carry a real browser cookie and no valid proof.
// The v1 security route requires the proof header even for a rejected request.
async function probeAuthority(
  page: Page,
  session: FamilySession,
  path: string,
  body?: object,
) {
  return page.evaluate(
    async ({ path, body, session }) => {
      const response = await fetch(path, {
        method: body ? 'POST' : 'GET',
        headers: {
          'X-Session-Instance': session.sessionInstanceId,
          'X-Context-Version': session.contextVersion,
          ...(body && {
            'Content-Type': 'application/json',
            'X-CSRF-Token': session.csrfToken,
          }),
          ...(path.endsWith('/revoke-others') && {
            'X-Management-Proof': 'invalid-synthetic-proof',
          }),
        },
        body: body && JSON.stringify(body),
      })
      const data = await response.json()
      const privateData = [
        'profiles',
        'activeProfile',
        'profileId',
        'alias',
        'managementProof',
        'proof',
      ].some((key) => Object.hasOwn(data, key))
      return { status: response.status, code: data.code, privateData }
    },
    { path, body, session },
  )
}

const proofRequired = {
  status: 403,
  code: 'proof_required',
  privateData: false,
}

test('a granted credential holder hands off across tabs and revoked authority stays closed', async ({
  page,
  context,
}, info) => {
  const email = `family-${randomUUID()}@classroom.test`
  const password = randomUUID()
  const ui = controls(page)

  await requestActivation(page, email)
  const mail = await activationMail(email)
  try {
    familyGrant('family-grant', email)
    await openActivation(page, mail.body)
    await expect(
      page
        .getByRole('navigation')
        .getByRole('link', { name: 'Sign in', exact: true }),
    ).toBeVisible()
    await activateFamily(page, password, 204)
    const empty = responseTo(page, familyAPI + '/profiles', 'GET')
    await signIn(page, email, password, 'family')
    const emptyRoster = await empty
    expect(emptyRoster.status()).toBe(200)
    expect(await emptyRoster.json()).toEqual({ profiles: [] })
    await expect(
      ui.main.getByText('This family has no learner profiles yet.', {
        exact: false,
      }),
    ).toBeVisible()

    const other = await context.newPage()
    await other.goto(access)
    const otherUI = controls(other)
    await expect(otherUI.button(openPicker)).toBeVisible()
    await expect(otherUI.button('Add learner')).toHaveCount(0)
    const original = await liveSession(other)
    expect(Boolean(original.activeProfile)).toBe(false)
    expect(
      await probeAuthority(other, original, familyAPI + '/profiles'),
    ).toEqual(proofRequired)

    const roster = []
    for (const alias of [orbit, comet]) {
      await ui.field('Learner alias').fill(alias)
      const creation = responseTo(page, familyAPI + '/profiles', 'POST')
      await ui.button('Add learner').press('Enter')
      const result = await creation
      expect(result.status()).toBe(200)
      const profile: components['schemas']['AliasProfile'] = await result.json()
      expect(profile.alias).toBe(alias)
      roster.push(profile)
      await expect(ui.field('Learner alias')).toHaveValue('')
    }
    const siblingId = roster.find(
      (profile) => profile.alias === comet,
    )?.profileId
    if (!siblingId) throw new Error('The sibling alias was not created')

    await ui.choose(picker, orbit)
    await ui.button('Continue with this learner').press('Enter')
    await expectLearner(page, orbit, comet)
    await expectLearner(other, orbit, comet)
    const selected = await liveSession(other)
    expect(selected.activeProfile?.alias).toBe(orbit)
    expect(
      await probeAuthority(other, selected, familyAPI + '/profiles'),
    ).toEqual(proofRequired)
    expect(
      await probeAuthority(other, selected, familyAPI + '/session/profile', {
        profileId: siblingId,
      }),
    ).toEqual(proofRequired)
    expect(
      await probeAuthority(other, original, familyAPI + '/session/profile', {
        profileId: siblingId,
      }),
    ).toEqual({
      status: 409,
      code: 'context_changed',
      privateData: false,
    })
    expect(
      await probeAuthority(
        other,
        selected,
        individualAPI + '/session/revoke-others',
        { currentPassword: randomUUID() },
      ),
    ).toEqual(proofRequired)

    await confirmPrompt(page, security)
    await expect(ui.heading(security)).toHaveCount(0)
    await expect(ui.button('Sign out other sessions')).toHaveCount(0)
    await expect(ui.heading(orbit)).toBeVisible()

    await page.reload()
    await expectLearner(page, orbit, comet)
    await confirmPrompt(page, 'Switch learner')
    await fillSecret(page, 'Current password', randomUUID())
    await ui.button(openPicker).press('Enter')
    await expect(ui.main.getByRole('alert')).toHaveText(
      'The email or password could not be verified.',
    )
    await expectLearner(page, orbit, comet)

    await fillSecret(page, 'Current password', password)
    await ui.button(openPicker).press('Enter')
    await ui.choose(picker, comet)
    await ui.button('Continue with this learner').press('Enter')
    await expectLearner(page, comet, orbit)
    await expectLearner(other, comet, orbit)

    let screenshot: Buffer | undefined
    if (process.env.PUDELKOWO_FAMILY_EVIDENCE === '1') {
      await expect(ui.main.locator('input')).toHaveCount(0)
      await expect(ui.main.getByText(email, { exact: false })).toHaveCount(0)
      screenshot = await ui.main.screenshot()
    }

    const preferenceRoute = individualAPI + '/profile/preferences'
    const save = responseTo(page, preferenceRoute, 'POST')
    await page
      .getByRole('banner')
      .getByRole('button', { name: 'PL', exact: true })
      .press('Enter')
    expect((await save).status()).toBe(200)
    await expect(page.locator('html')).toHaveAttribute('lang', 'pl')
    await expect(ui.main.getByText('Zapisano język profilu.')).toBeVisible()
    await other.reload()
    await expect(other.locator('html')).toHaveAttribute('lang', 'pl')

    const logout = responseTo(page, individualAPI + '/session/logout', 'POST')
    await ui.button('Wyloguj się').press('Enter')
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Wyloguj się', exact: true })
      .press('Enter')
    const acknowledgement = await logout
    expect(acknowledgement.status()).toBe(204)
    expect(await acknowledgement.headerValue('set-cookie')).toBeNull()
    for (const tab of [page, other]) {
      await expect(tab.locator('html')).toHaveAttribute('lang', 'en')
      await expect(tab.getByText(comet, { exact: true })).toHaveCount(0)
      await expect(
        tab.getByText('Profile language', { exact: true }),
      ).toHaveCount(0)
      await expect(tab.getByText('Zapisano język profilu.')).toHaveCount(0)
      expect(
        await tab.evaluate(() => localStorage.getItem('pudelkowo-language')),
      ).toBe('en')
    }

    await page.goto(access)
    await signIn(page, email, password, 'family')
    await ui.choose(picker, comet)
    await ui.button('Continue with this learner').press('Enter')
    await expectLearner(page, comet, orbit)
    await expect(page.locator('html')).toHaveAttribute('lang', 'pl')

    familyGrant('family-revoke', email)
    for (const tab of [page, other]) {
      await tab.reload()
      const tabUI = controls(tab)
      await expect(tabUI.button('Sign in')).toBeVisible()
      await expect(tabUI.main.getByText(comet, { exact: true })).toHaveCount(0)
      await expect(tabUI.button(openPicker)).toHaveCount(0)
    }
    await ui.main.getByRole('link', { name: 'Continue as a guest' }).click()
    await expect(page).toHaveURL(/#\/playground$/)
    await expect(ui.heading('Playground')).toBeVisible()

    if (screenshot) {
      await mkdir(evidence, { recursive: true, mode: 0o700 })
      await writeFile(
        join(evidence, `family-learner-${info.project.name}.png`),
        screenshot,
        { mode: 0o600 },
      )
    }
  } finally {
    await unlink(mail.path)
  }
})

test('an ungranted family is refused and the original individual flow still works', async ({
  page,
  context,
}) => {
  const email = `individual-control-${randomUUID()}@classroom.test`
  const password = randomUUID()
  const ui = controls(page)
  await requestActivation(page, email)
  const mail = await activationMail(email)
  try {
    const proof = await openActivation(page, mail.body)
    await activateFamily(page, password, 403)
    await expect(ui.main.getByRole('alert')).toContainText(
      'Family activation is unavailable',
    )
    // An old client can still complete this challenge and sign in on v1.
    const legacy = await page.evaluate(
      async ({ api, proof, email, password }) => {
        async function send(path: string, body: object) {
          const response = await fetch(api + path, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Access-Request': 'same-origin',
            },
            body: JSON.stringify(body),
          })
          return response.status
        }
        const activation = await send('/enrollment/activate', {
          challengeProof: proof,
          newPassword: password,
        })
        const login = await send('/login', { email, password })
        return { activation, login }
      },
      { api: individualAPI, proof, email, password },
    )
    expect(legacy).toEqual({ activation: 204, login: 200 })
    await page.goto(access)
    await page.reload()
    await expect(ui.heading('Account')).toBeVisible()
    await expect(
      ui.main.getByText('You are signed in to your individual account.', {
        exact: true,
      }),
    ).toBeVisible()
    await expect(
      ui.main.getByRole('heading', { name: security, exact: true }),
    ).toBeVisible()
    await context.clearCookies()
    await page.reload()
    await expect(ui.button('Sign in')).toBeVisible()
    await signIn(page, email, password, 'individual')
    await expect(ui.heading('Account')).toBeVisible()
  } finally {
    await unlink(mail.path)
  }
})

test.describe('native sign-in tab switching', () => {
  test.skip(
    ({ browserName }) => browserName !== 'chromium',
    'Needs Chromium CDP',
  )
  test.use({
    context: async ({ baseURL }, run) => {
      const { baseUrl, tls } = JSON.parse(
        await readFile('.ai/qa/test-env.json', 'utf8'),
      )
      expect(new URL(baseUrl).href).toBe(baseURL)
      const profile = await mkdtemp('.ai/qa/login-draft-browser-')
      const chrome = spawn(
        chromium.executablePath(),
        [
          `--user-data-dir=${profile}`,
          '--remote-debugging-address=127.0.0.1',
          '--remote-debugging-port=0',
          `--ignore-certificate-errors-spki-list=${tls.spki}`,
          '--no-first-run',
          'about:blank',
        ],
        { stdio: 'ignore' },
      )
      const stopped = new Promise<void>((resolve) =>
        chrome.once('close', resolve),
      )
      try {
        await once(chrome, 'spawn')
        let port = ''
        await expect
          .poll(
            async () => {
              if (chrome.exitCode !== null || chrome.signalCode !== null)
                throw new Error('Chromium exited before opening its CDP port')
              const endpoint = await readFile(
                join(profile, 'DevToolsActivePort'),
                'utf8',
              ).catch(() => '')
              port = endpoint.split('\n')[0]!
              return port
            },
            { timeout: 15_000 },
          )
          .toMatch(/^\d+$/)
        // The default Playwright context emulates focus even in background tabs.
        const browser = await chromium.connectOverCDP(
          `http://127.0.0.1:${port}`,
          {
            noDefaults: true,
          },
        )
        try {
          await run(browser.contexts()[0]!)
        } finally {
          await browser.close()
        }
      } finally {
        if (
          chrome.pid !== undefined &&
          chrome.exitCode === null &&
          chrome.signalCode === null
        )
          chrome.kill()
        await stopped
        await rm(profile, { recursive: true, force: true })
      }
    },
  })

  async function switchTabs(from: Page, to: Page) {
    await to.bringToFront()
    await from.waitForFunction(() => document.hidden && !document.hasFocus())
    await to.waitForFunction(() => !document.hidden && document.hasFocus())
  }

  for (const kind of ['family', 'individual'] as const) {
    test(`${kind} sign-in preserves a draft and completes after a delayed reply`, async ({
      context,
      page,
      baseURL,
      request,
    }) => {
      const email = `draft-${randomUUID()}@classroom.test`
      const password = randomUUID()
      const ui = controls(page)
      const passwordField = ui.field('Password')
      await requestActivation(page, email, new URL(access, baseURL!).href)
      const mail = await activationMail(email)
      const release = deferred<void>()
      try {
        if (kind === 'family') familyGrant('family-grant', email)
        await openActivation(page, mail.body)
        if (kind === 'family') {
          await activateFamily(page, password, 204)
        } else {
          await fillSecret(page, 'New password', password)
          await fillSecret(page, 'Repeat new password', password)
          await ui.button('Activate your account').press('Enter')
        }
        await expect(ui.button('Sign in')).toBeEnabled()
        const other = context.pages().find((tab) => tab !== page)!
        await page.bringToFront()
        await ui.field('Email address').fill(email)
        await fillSecret(page, 'Password', password)
        await expect(passwordField).toBeFocused()

        const familyDiscovery = new URL(familyAPI + '/session', baseURL!).href
        await page.route(familyDiscovery, (route) =>
          route.fulfill({ status: 503, json: { code: 'unavailable' } }),
        )
        await switchTabs(page, other)
        const outage = responseTo(page, familyAPI + '/session', 'GET')
        await switchTabs(other, page)
        expect((await outage).status()).toBe(503)
        await expect(ui.field('Email address')).toHaveValue(email)
        expect((await passwordField.inputValue()) === password).toBe(true)
        await expect(passwordField).toBeFocused()

        await context.setOffline(true)
        await page.waitForFunction(() => !navigator.onLine)
        await page.unroute(familyDiscovery)
        const discovery = responseTo(page, individualAPI + '/session', 'GET')
        await context.setOffline(false)
        await page.waitForFunction(() => navigator.onLine)
        expect((await discovery).status()).toBe(401)
        await expect(ui.field('Email address')).toHaveValue(email)
        expect((await passwordField.inputValue()) === password).toBe(true)
        await expect(passwordField).toBeFocused()

        const received = deferred<number>()
        await page.route(
          new URL(familyAPI + '/login', baseURL!).href,
          async (route) => {
            const response = await request.fetch(route.request(), {
              maxRedirects: 0,
            })
            received.resolve(response.status())
            await release.promise
            await route.fulfill({ response })
          },
        )
        await page.keyboard.press('Enter')
        await expect(ui.button('Sign in')).toBeDisabled()
        expect(await received.promise).toBe(200)
        await switchTabs(page, other)
        await switchTabs(other, page)
        await expect(ui.button('Sign in')).toBeDisabled()
        await expect(passwordField).toHaveValue('')
        release.resolve()
        await expect(
          ui.heading(kind === 'family' ? picker : 'Account'),
        ).toBeVisible()
      } finally {
        release.resolve()
        if (kind === 'family') familyGrant('family-revoke', email)
        await unlink(mail.path)
      }
    })
  }

  test('a learner restored from the page cache keeps focus on Switch learner in the profile language', async ({
    page,
    baseURL,
  }) => {
    const email = `cache-${randomUUID()}@classroom.test`
    const password = randomUUID()
    const ui = controls(page)
    await page.addInitScript(() => {
      window.addEventListener('pageshow', (event) => {
        if (event.persisted) document.documentElement.dataset.qaRestored = ''
      })
    })
    await requestActivation(page, email, new URL(access, baseURL!).href)
    const mail = await activationMail(email)
    try {
      familyGrant('family-grant', email)
      await openActivation(page, mail.body)
      await activateFamily(page, password, 204)
      await signIn(page, email, password, 'family')
      for (const alias of [orbit, comet]) {
        await ui.field('Learner alias').fill(alias)
        const creation = responseTo(page, familyAPI + '/profiles', 'POST')
        await ui.button('Add learner').press('Enter')
        expect((await creation).status()).toBe(200)
        await expect(ui.field('Learner alias')).toHaveValue('')
      }
      await ui.choose(picker, orbit)
      await ui.button('Continue with this learner').press('Enter')
      await expectLearner(page, orbit, comet)

      // The guest language stays English, so the concealed view on return
      // speaks a different language from the learner's Polish profile.
      await ui.main.getByText('Profile language', { exact: true }).click()
      const saved = responseTo(
        page,
        individualAPI + '/profile/preferences',
        'POST',
      )
      await ui.button('PL · Polski').press('Enter')
      expect((await saved).status()).toBe(200)
      await page.reload()
      const switcher = ui.button('Zmień ucznia')
      await expect(switcher).toBeVisible()
      await ui.heading(orbit).click()
      for (let step = 0; step < 12; step++) {
        if (await switcher.evaluate((node) => node === document.activeElement))
          break
        await page.keyboard.press('Tab')
      }
      await expect(switcher).toBeFocused()

      // A query string makes a separate document, so Back restores the
      // learner page from the page cache rather than reloading it.
      await page.goto(new URL('/?page-cache=1#/playground', baseURL!).href)
      await expect(ui.heading('Pracownia')).toBeVisible()
      // A page-cache restore fires pageshow but no new load event.
      await page.goBack({ waitUntil: 'commit' })
      await expect(page.locator('html[data-qa-restored]')).toHaveCount(1)
      await expect(ui.heading(orbit)).toBeVisible()
      await expect(switcher).toBeFocused()
    } finally {
      familyGrant('family-revoke', email)
      await unlink(mail.path)
    }
  })
})
