import { randomUUID } from 'node:crypto'
import { unlink } from 'node:fs/promises'
import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { deferred } from '../fixtures/deferred'
import {
  completeMailChallenge,
  expectAccount,
  expectGuest,
  fillPassword,
  findMail,
  heading,
  main,
  openAccess,
  openMail,
  requestMail,
  individualEnrollmentLink,
  submitLogin,
} from './account-fixtures'

const access = '/#/access?returnTo=%23%2Fhome'
const sessionPath = '/api/v1/access/session'
const logoutPath = sessionPath + '/logout'
const logoutRoute = '**' + logoutPath
const markerPrefix = 'pudelkowo-pending-logout:'
const pending = /Sign-out is pending/
const incomplete = /Device sign-out is incomplete/
const signOut = { name: 'Sign out', exact: true } as const
const accountLink = { name: 'Account', exact: true } as const

const exitTest = test.extend<{
  makeAccount: () => Promise<{ email: string; password: string }>
}>({
  async makeAccount({ page }, provide) {
    const emails: string[] = []
    try {
      await provide(async () => {
        const email = `exit-${randomUUID()}@classroom.test`
        const password = randomUUID()
        emails.push(email)
        await page.goto(access)
        await page.getByRole('button', { name: 'EN', exact: true }).click()
        await expectGuest(page)
        await requestMail(
          page,
          email,
          individualEnrollmentLink,
          'If this address can be used, an activation link will be sent.',
        )
        await openMail(page, email, 'activate', 'Activate your account')
        await completeMailChallenge(
          page,
          'Activate your account',
          password,
          'Your account is ready. Sign in with the password you just chose.',
        )
        await page.goto(access)
        return { email, password }
      })
    } finally {
      for (const email of emails) {
        for (const { file } of await findMail(email)) await unlink(file)
      }
    }
  },
})

async function currentSession(context: BrowserContext) {
  const response = await context.request.get(sessionPath)
  expect(response.status()).toBe(200)
  const { sessionInstanceId, accountId } = await response.json()
  expect(sessionInstanceId).toMatch(/^[a-f0-9-]{36}$/)
  expect(accountId).toMatch(/^[a-f0-9-]{36}$/)
  return { sessionInstanceId, accountId }
}

function requestLogout(context: BrowserContext, page: Page, id: string) {
  return context.request.post(logoutPath, {
    headers: {
      Origin: new URL(page.url()).origin,
      'X-Access-Request': 'same-origin',
      'X-Session-Instance': id,
    },
  })
}

function openExit(page: Page) {
  return main(page).getByRole('button', signOut).click()
}

function confirmExit(page: Page) {
  return page.getByRole('alertdialog').getByRole('button', signOut).click()
}

async function expectClosed(page: Page) {
  await expect(
    page.getByRole('navigation').getByRole('link', accountLink),
  ).toHaveCount(0)
  await expect(heading(page, 'Account security')).toHaveCount(0)
}

function nextLogout(page: Page) {
  return page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === logoutPath &&
      response.request().method() === 'POST',
  )
}

exitTest(
  'offline logout keeps guest work and durable intent through Back and reload',
  async ({ page, context, makeAccount }) => {
    const { email, password } = await makeAccount()
    await page.goto('/#/home')
    await main(page).getByRole('button', { name: 'Take one step' }).click()
    await page
      .getByRole('navigation')
      .getByRole('link', { name: 'Sign in' })
      .click()
    await submitLogin(page, email, password)
    await expectAccount(page)
    const { sessionInstanceId } = await currentSession(context)
    const marker = markerPrefix + sessionInstanceId
    await openExit(page)
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Cancel' })
      .click()
    await expectAccount(page)
    expect(
      await page.evaluate((key) => localStorage.getItem(key), marker),
    ).toBeNull()

    await openExit(page)
    await context.setOffline(true)
    expect(await page.evaluate(() => navigator.onLine)).toBe(false)
    const failed = page.waitForEvent(
      'requestfailed',
      (request) => new URL(request.url()).pathname === logoutPath,
    )
    await confirmExit(page)
    expect((await failed).headers()['x-session-instance']).toBe(
      sessionInstanceId,
    )
    await expect(main(page).getByText(pending)).toBeVisible()
    await expect(main(page).locator('[data-box="A"] strong')).toHaveText('3')
    await expect(main(page).locator('[data-box="A"] strong')).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expectClosed(page)
    expect(
      await page.evaluate((key) => localStorage.getItem(key), marker),
    ).toBe('pending')

    await page.goBack()
    await expect(
      heading(page, 'See how a program changes numbers'),
    ).toBeVisible()
    await expectClosed(page)
    // Reopen the shell with assets reachable while account API traffic stays interrupted.
    const interrupted: string[] = []
    const accessApi = '**/api/v1/access/**'
    await context.route(accessApi, async (route) => {
      interrupted.push(new URL(route.request().url()).pathname)
      await route.abort('internetdisconnected')
    })
    await context.setOffline(false)
    await page
      .getByRole('navigation')
      .getByRole('link', { name: 'Sign in' })
      .click()
    const before = interrupted.length
    await page.reload()
    await expect(main(page).getByText(pending)).toBeVisible()
    await expectClosed(page)
    await expect(main(page).getByLabel('Email address')).toHaveCount(0)
    await expect.poll(() => interrupted.length).toBeGreaterThan(before)
    expect(new Set(interrupted.slice(before))).toEqual(new Set([logoutPath]))
    expect(
      await page.evaluate((key) => localStorage.getItem(key), marker),
    ).toBe('pending')

    await context.unroute(accessApi)
    const [logout] = await Promise.all([
      nextLogout(page),
      main(page).getByRole('button', { name: 'Try again' }).click(),
    ])
    expect(logout.status()).toBe(204)
    await expectGuest(page)
    expect(
      await page.evaluate((key) => localStorage.getItem(key), marker),
    ).toBeNull()
    expect((await context.request.get(sessionPath)).status()).toBe(401)
    await page.reload()
    await expectGuest(page)
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  },
)

for (const trusted of [false, true]) {
  exitTest(
    `storage write denial keeps ${trusted ? 'remembered' : 'shared'} exit in memory until reconnect`,
    async ({ page, context, makeAccount }) => {
      const { email, password } = await makeAccount()
      if (trusted)
        await main(page)
          .getByRole('checkbox', { name: 'Keep me signed in on this device' })
          .check()
      await submitLogin(page, email, password)
      await expect(heading(page, 'Account security')).toBeVisible()
      await expect(
        main(page).getByText(
          trusted
            ? 'This browser has a remembered session.'
            : 'You are signed in to your individual account.',
        ),
      ).toBeVisible()
      const { sessionInstanceId } = await currentSession(context)
      const peer = await openAccess(context)
      await expect(heading(peer, 'Account security')).toBeVisible()
      await page.bringToFront()
      await expect(heading(page, 'Account security')).toBeVisible()

      await page.evaluate(() => {
        Storage.prototype.setItem = () => {
          throw new DOMException('QA storage denial', 'SecurityError')
        }
      })
      await openExit(page)
      await context.setOffline(true)
      const failed = page.waitForEvent(
        'requestfailed',
        (request) => new URL(request.url()).pathname === logoutPath,
      )
      await confirmExit(page)
      await failed
      const restoreWarning = trusted
        ? 'Reopening this page may restore your account for the longer lifetime of this remembered session.'
        : 'Reopening this page may restore your account until the session expires after 30 minutes of inactivity or 8 hours from sign-in, whichever comes first.'
      for (const tab of [page, peer]) {
        await expect(main(tab).getByText(incomplete)).toBeVisible()
        await expect(
          main(tab).getByText(restoreWarning, { exact: true }),
        ).toBeVisible()
        await expectClosed(tab)
      }
      expect(
        await page.evaluate(
          (key) => localStorage.getItem(key),
          markerPrefix + sessionInstanceId,
        ),
      ).toBeNull()
      await expect(
        main(page).getByRole('button', { name: 'Take one step' }),
      ).toBeVisible()
      await main(page).getByRole('button', { name: 'Take one step' }).click()
      await expect(main(page).locator('[data-box="A"] strong')).toHaveText('3')
      await expect(main(page).locator('[data-box="A"] strong')).toBeVisible()
      await page
        .getByRole('navigation')
        .getByRole('link', { name: 'Sign in' })
        .click()
      await expect(main(page).getByLabel('Email address')).toHaveCount(0)

      await context.setOffline(false)
      await expectGuest(page)
      await expectGuest(peer)
      await expect(main(page).getByText(incomplete)).toHaveCount(0)
      expect((await context.request.get(sessionPath)).status()).toBe(401)
    },
  )
}

exitTest(
  'a real delayed A logout response and a stale A retry both preserve B across tabs',
  async ({ page, context, makeAccount }) => {
    const accountA = await makeAccount()
    const accountB = await makeAccount()
    await submitLogin(page, accountA.email, accountA.password)
    await expectAccount(page)
    const sessionA = await currentSession(context)
    const peer = await openAccess(context)
    await expectAccount(peer)
    await page.bringToFront()
    await expectAccount(page)
    const upstream = deferred<void>()
    const release = deferred<void>()
    const delivered = deferred<void>()
    await page.route(
      logoutRoute,
      async (route) => {
        const response = await route.fetch()
        try {
          expect(route.request().headers()['x-session-instance']).toBe(
            sessionA.sessionInstanceId,
          )
          expect(response.status()).toBe(204)
          expect(response.headers()['set-cookie']).toBeUndefined()
          upstream.resolve()
          await release.promise
          await route.fulfill({ response })
          delivered.resolve()
        } finally {
          await response.dispose()
        }
      },
      { times: 1 },
    )
    await peer.route(
      logoutRoute,
      async (route) => {
        await upstream.promise
        await route.continue()
      },
      { times: 1 },
    )
    try {
      await openExit(page)
      const peerAck = nextLogout(peer)
      await confirmExit(page)
      await upstream.promise
      expect((await peerAck).status()).toBe(204)
      await expectGuest(peer)
      await expect(
        heading(page, 'See how a program changes numbers'),
      ).toBeVisible()
      expect((await context.request.get(sessionPath)).status()).toBe(401)
      await submitLogin(peer, accountB.email, accountB.password)
      await expectAccount(peer)
      const sessionB = await currentSession(context)
      expect(sessionB.sessionInstanceId).not.toBe(sessionA.sessionInstanceId)
      expect(sessionB.accountId).not.toBe(sessionA.accountId)
      await page.getByRole('navigation').getByRole('link', accountLink).click()
      await expectAccount(page)
      const late = nextLogout(page)
      release.resolve()
      await delivered.promise
      expect((await late).status()).toBe(204)
      expect(await currentSession(context)).toEqual(sessionB)

      const stale = await requestLogout(
        context,
        page,
        sessionA.sessionInstanceId,
      )
      expect(stale.status()).toBe(409)
      expect(stale.headers()['set-cookie']).toBeUndefined()
      expect(await currentSession(context)).toEqual(sessionB)
      await expectAccount(page)
      await peer.reload()
      await expectAccount(peer)
    } finally {
      release.resolve()
    }
  },
)

exitTest(
  'cross-document Back revalidates the live cookie and records genuine BFCache restores',
  async ({ page, context, makeAccount }, testInfo) => {
    await page.addInitScript(() => {
      window.addEventListener('pageshow', (event) => {
        if (window.location.pathname === '/') {
          sessionStorage.setItem(
            'qa-exit-show',
            JSON.stringify({
              trusted: event.isTrusted,
              persisted: event.persisted,
              privateControls: Boolean(
                document.querySelector(
                  '[data-learner-main] input[name="current-password"], [data-confirmation]',
                ),
              ),
            }),
          )
        }
      })
    })
    const { email, password } = await makeAccount()
    await submitLogin(page, email, password)
    await expectAccount(page)
    const peer = await openAccess(context)
    await expectAccount(peer)
    await page.bringToFront()
    await expectAccount(page)
    await fillPassword(page, 'Current password', password)
    await main(page).getByRole('button', { name: 'Confirm password' }).click()
    await expect(
      main(page).getByRole('button', { name: 'Sign out other sessions' }),
    ).toBeVisible()

    async function leavePrivateDocument() {
      await page.evaluate(() => {
        const hasPrivateControls = () =>
          Boolean(
            document.querySelector(
              '[data-learner-main] input[name="current-password"], [data-confirmation]',
            ),
          )
        sessionStorage.removeItem('qa-exit-show')
        const privateBefore = hasPrivateControls()
        window.addEventListener(
          'pagehide',
          (event) => {
            sessionStorage.setItem(
              'qa-exit-hide',
              JSON.stringify({
                trusted: event.isTrusted,
                persisted: event.persisted,
                privateBefore,
                privateControls: hasPrivateControls(),
              }),
            )
          },
          { once: true },
        )
      })
      await page.goto('/licenses/shadcn-ui.txt')
    }

    async function back(label: string) {
      // Playwright's navigation helpers assume a network navigation. Use real
      // history traversal and observe what the engine actually restores.
      await page.evaluate(() => {
        setTimeout(() => window.history.back(), 0)
      })
      await page.waitForFunction(
        () =>
          window.location.pathname === '/' &&
          sessionStorage.getItem('qa-exit-show') !== null,
      )
      const observed = await page.evaluate(() => {
        const navigation = performance.getEntriesByType('navigation')[0] as
          | (PerformanceNavigationTiming & { notRestoredReasons?: unknown })
          | undefined
        return {
          hide: JSON.parse(sessionStorage.getItem('qa-exit-hide') ?? 'null'),
          show: JSON.parse(sessionStorage.getItem('qa-exit-show') ?? 'null'),
          navigationType: navigation?.type ?? null,
          notRestoredReasons: navigation?.notRestoredReasons ?? null,
        }
      })
      await testInfo.attach(label, {
        body: JSON.stringify(observed),
        contentType: 'application/json',
      })
      expect(observed).toMatchObject({
        hide: { trusted: true, privateBefore: true, privateControls: false },
        show: { trusted: true, privateControls: false },
      })
      if (observed.show.persisted === true) {
        expect(observed.hide.persisted).toBe(true)
      } else {
        expect(observed.show.persisted).toBe(false)
        expect(observed.navigationType).toBe('back_forward')
        testInfo.annotations.push({
          type: 'BFCache gap',
          description: label + ' reloaded the document',
        })
      }
    }

    await leavePrivateDocument()
    await back('back-with-live-session')
    await expectAccount(page)
    await expect(
      main(page).getByRole('button', { name: 'Confirm password' }),
    ).toBeVisible()

    const session = await currentSession(context)
    await leavePrivateDocument()
    // Revoke on the real server while this document is away. This request
    // models an exit notification the cached browser document never received.
    const silentExit = await requestLogout(
      context,
      page,
      session.sessionInstanceId,
    )
    expect(silentExit.status()).toBe(204)
    await back('back-after-server-exit-without-notice')
    await expectGuest(page)

    await submitLogin(page, email, password)
    await expectAccount(page)
    await peer.reload()
    await expectAccount(peer)
    await leavePrivateDocument()
    await openExit(peer)
    const [logout] = await Promise.all([nextLogout(peer), confirmExit(peer)])
    expect(logout.status()).toBe(204)
    expect((await context.request.get(sessionPath)).status()).toBe(401)
    await back('back-after-peer-exit')
    await expectGuest(page)
  },
)
