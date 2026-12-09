import { randomUUID } from 'node:crypto'
import { unlink } from 'node:fs/promises'
import {
  expect,
  test,
  type Browser,
  type BrowserContext,
  type Page,
} from '@playwright/test'
import {
  expectAccount,
  fillPassword,
  findMail,
  heading,
  main,
  openAccess,
  registerAccount,
  submitLogin,
} from './account-fixtures'
import { readAccountDescriptor } from './account-preview'

// Start the short-window environment with:
//   npm run qa:env:up -- --accounts --session-idle 120
const maxIdleSeconds = 180
const deadlineHeader = 'session-expires-at'
const discoveryPath = '/api/v1/access/session'

const sessionIdleSeconds = Number(readAccountDescriptor().sessionIdleSeconds)

type Concealment = { __concealedAt?: number }

interface Account {
  email: string
  password: string
}

function newAccount(): Account {
  return {
    email: `expiry-${randomUUID()}@classroom.test`,
    password: randomUUID(),
  }
}

// Records, in the page itself, when the private Account heading first leaves
// the document after having been shown.
async function observeConcealment(context: BrowserContext) {
  await context.addInitScript(() => {
    const target = window as unknown as Concealment
    let shown = false
    const present = () =>
      [...document.querySelectorAll('main h1, main h2, main h3')].some(
        (node) => node.textContent?.trim() === 'Account',
      )
    new MutationObserver(() => {
      if (present()) shown = true
      else if (shown && target.__concealedAt === undefined)
        target.__concealedAt = Date.now()
    }).observe(document, {
      childList: true,
      subtree: true,
      characterData: true,
    })
  })
}

// Tracks the latest advertised deadline of a page, in epoch milliseconds.
function trackDeadline(page: Page) {
  const state = { deadline: NaN }
  page.on('response', (response) => {
    const value = response.headers()[deadlineHeader]
    if (value) state.deadline = Date.parse(value)
  })
  return state
}

function isDiscovery(request: { method(): string; url(): string }) {
  return (
    request.method() === 'GET' &&
    new URL(request.url()).pathname === discoveryPath
  )
}

async function signIn(context: BrowserContext, { email, password }: Account) {
  const page = await context.newPage()
  const tracked = trackDeadline(page)
  await page.goto('/#/access?returnTo=%23%2Fprogress')
  await page.getByRole('button', { name: 'EN', exact: true }).click()
  await submitLogin(page, email, password)
  await expectAccount(page)
  expect(tracked.deadline).not.toBeNaN()
  return { page, tracked }
}

async function register(context: BrowserContext, account: Account) {
  const page = await context.newPage()
  await registerAccount(page, account.email, account.password)
  await page.close()
}

async function idleUntilConcealed(browser: Browser, account: Account) {
  const context = await browser.newContext()
  try {
    await observeConcealment(context)
    await register(context, account)
    const { page, tracked } = await signIn(context, account)
    const discoveries: number[] = []
    page.on('request', (request) => {
      if (isDiscovery(request)) discoveries.push(Date.now())
    })
    const deadline = tracked.deadline
    const remaining = deadline - Date.now()
    await page.waitForFunction(
      () => (globalThis as unknown as Concealment).__concealedAt !== undefined,
      undefined,
      { timeout: Math.max(remaining, 0) + 20_000, polling: 250 },
    )
    const concealedAt = await page.evaluate(
      () => (globalThis as unknown as Concealment).__concealedAt as number,
    )
    expect(concealedAt).toBeLessThanOrEqual(deadline + 1000)
    // The shell derives a conservative deadline, so it may conceal a little early.
    expect(concealedAt).toBeGreaterThanOrEqual(deadline - 5000)
    await expect(heading(page, 'Account')).toHaveCount(0)
    const late = discoveries.filter((time) => time > deadline)
    for (const time of late) expect(concealedAt).toBeLessThanOrEqual(time)
  } finally {
    await context.close()
  }
}

async function concealBeforeDiscoveryResolves(
  browser: Browser,
  account: Account,
) {
  const context = await browser.newContext()
  try {
    await register(context, account)
    const page = await context.newPage()
    await page.clock.install()
    const tracked = trackDeadline(page)
    await page.goto('/#/access?returnTo=%23%2Fprogress')
    await page.getByRole('button', { name: 'EN', exact: true }).click()
    await submitLogin(page, account.email, account.password)
    await expectAccount(page)
    expect(tracked.deadline).toBeGreaterThan(Date.now())

    let release = () => {}
    const gate = new Promise<void>((resolve) => (release = resolve))
    let started = 0
    let resolved = 0
    await page.route(`**${discoveryPath}`, async (route) => {
      if (!isDiscovery(route.request())) return route.continue()
      started++
      await gate
      return route.continue()
    })
    page.on('response', (response) => {
      if (isDiscovery(response.request())) resolved++
    })

    // Move the wall clock past the deadline without waiting for timers.
    await page.clock.setSystemTime(new Date(tracked.deadline + 5000))
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))

    await expect(heading(page, 'Account')).toHaveCount(0)
    await expect(
      main(page).getByRole('heading', { name: 'Account security' }),
    ).toHaveCount(0)
    expect(resolved).toBe(0)
    // The held discovery began only after the view was already gone.
    await expect.poll(() => started).toBeGreaterThan(0)
    expect(resolved).toBe(0)
    release()
  } finally {
    await context.close()
  }
}

async function renewFromAnotherTab(browser: Browser, account: Account) {
  const context = await browser.newContext()
  try {
    await register(context, account)
    const { page: tabA, tracked } = await signIn(context, account)
    const originalDeadline = tracked.deadline
    const tabB = await openAccess(context)
    await expectAccount(tabB)
    expect(Date.now()).toBeLessThan(originalDeadline - 10_000)

    // Confirming the password is an interactive operation that renews the session.
    await fillPassword(tabB, 'Current password', account.password)
    await main(tabB).getByRole('button', { name: 'Confirm password' }).click()
    await expect(
      main(tabB).getByRole('button', { name: 'Sign out other sessions' }),
    ).toBeVisible()

    await tabA.waitForTimeout(Math.max(originalDeadline + 3000 - Date.now(), 0))
    expect(Date.now()).toBeGreaterThan(originalDeadline)
    await expectAccount(tabA)
    await expectAccount(tabB)
  } finally {
    await context.close()
  }
}

test('untrusted session expiry follows the configured idle window', async ({
  browser,
}) => {
  test.skip(
    !(sessionIdleSeconds <= maxIdleSeconds),
    `Needs an environment started with --session-idle of at most ${maxIdleSeconds} seconds; the descriptor reports ${
      Number.isFinite(sessionIdleSeconds) ? sessionIdleSeconds : 'no value'
    }.`,
  )
  const accounts = [newAccount(), newAccount(), newAccount()] as const
  try {
    // The cases run concurrently so the whole test waits for one idle window.
    const results = await Promise.allSettled([
      idleUntilConcealed(browser, accounts[0]),
      concealBeforeDiscoveryResolves(browser, accounts[1]),
      renewFromAnotherTab(browser, accounts[2]),
    ])
    for (const result of results)
      if (result.status === 'rejected') throw result.reason
  } finally {
    for (const { email } of accounts)
      for (const { file } of await findMail(email)) await unlink(file)
  }
})
