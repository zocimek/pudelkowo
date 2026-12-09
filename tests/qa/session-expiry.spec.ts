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
  protectedRoute,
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

type Probe = {
  __concealedAt?: number
  __concealments?: number[]
  __discoveryCalls?: { privateMounted: boolean }[]
}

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

// Records, in every page of the context, each time the private Account
// heading leaves the document after having been shown.
async function observeConcealment(context: BrowserContext) {
  await context.addInitScript(() => {
    const target = window as unknown as Probe
    target.__concealments = []
    let shown = false
    const present = () =>
      [...document.querySelectorAll('main h1, main h2, main h3')].some(
        (node) => node.textContent?.trim() === 'Account',
      )
    new MutationObserver(() => {
      if (present()) shown = true
      else if (shown) {
        shown = false
        target.__concealments!.push(Date.now())
        target.__concealedAt ??= Date.now()
      }
    }).observe(document, {
      childList: true,
      subtree: true,
      characterData: true,
    })
  })
}

// Wraps fetch before the application loads, so its client sees the wrapper.
// At the instant a discovery request is made it records whether any private
// control was still mounted.
async function probeDiscoveryCalls(context: BrowserContext, path: string) {
  await context.addInitScript((discovery) => {
    const target = window as unknown as Probe
    target.__discoveryCalls = []
    const original = window.fetch
    window.fetch = function (input: RequestInfo | URL, init?: RequestInit) {
      const request = input instanceof Request ? input : undefined
      const url = new URL(request ? request.url : String(input), location.href)
      const method = (init?.method ?? request?.method ?? 'GET').toUpperCase()
      if (method === 'GET' && url.pathname === discovery) {
        const privateMounted =
          [...document.querySelectorAll('main h1, main h2, main h3')].some(
            (node) =>
              ['Account', 'Account security'].includes(
                node.textContent?.trim() ?? '',
              ),
          ) || document.querySelector('main input[type="password"]') !== null
        target.__discoveryCalls!.push({ privateMounted })
      }
      return original.call(window, input, init)
    }
  }, path)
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

// Holds every discovery request until released; nothing is fulfilled early.
async function holdDiscovery(page: Page) {
  let release = () => {}
  const gate = new Promise<void>((resolve) => (release = resolve))
  const held: number[] = []
  await page.route(`**${discoveryPath}`, async (route) => {
    if (!isDiscovery(route.request())) return route.continue()
    held.push(Date.now())
    await gate
    // The page may have aborted or closed the request by now.
    await route.continue().catch(() => undefined)
  })
  return { held, release }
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

const readConcealments = (page: Page) =>
  page.evaluate(() => (globalThis as unknown as Probe).__concealments ?? [])

async function idleUntilConcealed(browser: Browser, account: Account) {
  const context = await browser.newContext()
  try {
    await observeConcealment(context)
    await register(context, account)
    const { page, tracked } = await signIn(context, account)
    const deadline = tracked.deadline
    // From here no discovery is ever answered: only the clock can conceal.
    const hold = await holdDiscovery(page)
    let answered = 0
    page.on('response', (response) => {
      if (isDiscovery(response.request())) answered++
    })
    await expect
      .poll(() => hold.held.length, {
        message: 'A discovery poll is outstanding before the deadline',
        timeout: Math.max(deadline - Date.now() - 5000, 1000),
      })
      .toBeGreaterThan(0)
    const outstandingAt = Date.now()
    expect(outstandingAt).toBeLessThan(deadline - 2000)
    await expect(heading(page, 'Account')).toBeVisible()

    await page.waitForFunction(
      () => (globalThis as unknown as Probe).__concealedAt !== undefined,
      undefined,
      { timeout: Math.max(deadline - Date.now(), 0) + 20_000, polling: 250 },
    )
    const concealments = await readConcealments(page)
    const concealedAt = concealments[0]
    expect(concealedAt).toBeLessThanOrEqual(deadline + 1000)
    // The shell derives a conservative deadline, so it may conceal a little early.
    expect(concealedAt).toBeGreaterThanOrEqual(deadline - 5000)
    expect(concealedAt).toBeGreaterThan(outstandingAt)
    // The poll that was outstanding before the deadline never got an answer.
    expect(answered).toBe(0)
    await expect(heading(page, 'Account')).toHaveCount(0)
    hold.release()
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
    await probeDiscoveryCalls(context, discoveryPath)
    await register(context, account)
    const page = await context.newPage()
    await page.clock.install()
    const tracked = trackDeadline(page)
    await page.goto('/#/access?returnTo=%23%2Fprogress')
    await page.getByRole('button', { name: 'EN', exact: true }).click()
    await submitLogin(page, account.email, account.password)
    await expectAccount(page)
    expect(tracked.deadline).toBeGreaterThan(Date.now())
    const callsBefore = await page.evaluate(
      () => (globalThis as unknown as Probe).__discoveryCalls!.length,
    )

    let resolved = 0
    const hold = await holdDiscovery(page)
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
    await expect.poll(() => hold.held.length).toBeGreaterThan(0)
    expect(resolved).toBe(0)

    // The discovery was started only after the private view was unmounted.
    const calls = await page.evaluate(
      () => (globalThis as unknown as Probe).__discoveryCalls!,
    )
    const afterWake = calls.slice(callsBefore)
    expect(afterWake.length).toBeGreaterThan(0)
    expect(afterWake.every((call) => !call.privateMounted)).toBe(true)
    hold.release()
  } finally {
    await context.close()
  }
}

// Opens a second tab on the protected route. The language is already stored
// by the first tab, so no click can race the session check; wait for the
// first discovery and give the restored session time to render.
async function openRestoredTab(context: BrowserContext) {
  const page = await context.newPage()
  const tracked = trackDeadline(page)
  const statuses: number[] = []
  page.on('response', (response) => {
    if (isDiscovery(response.request())) statuses.push(response.status())
  })
  await page.goto(protectedRoute)
  const english = page.getByRole('button', { name: 'EN', exact: true })
  if ((await english.getAttribute('aria-pressed')) !== 'true')
    await english.click()
  try {
    await expect(heading(page, 'Account')).toBeVisible({ timeout: 20_000 })
  } catch (error) {
    throw new Error(
      `The second tab did not restore the session; discovery statuses: ${statuses.join(',') || 'none'}`,
      { cause: error },
    )
  }
  await expectAccount(page)
  return { page, tracked }
}

async function renewFromAnotherTab(browser: Browser, account: Account) {
  const context = await browser.newContext()
  try {
    await observeConcealment(context)
    await register(context, account)
    const { page: tabA, tracked } = await signIn(context, account)
    const originalDeadline = tracked.deadline
    const windowMs = sessionIdleSeconds * 1000
    const { page: tabB, tracked: renewed } = await openRestoredTab(context)

    // Renew with a deliberate margin: at about 55% of the idle window.
    const confirmAt = originalDeadline - windowMs * 0.45
    await tabB.waitForTimeout(Math.max(confirmAt - Date.now(), 0))
    expect(Date.now()).toBeLessThan(originalDeadline - windowMs * 0.3)
    await fillPassword(tabB, 'Current password', account.password)
    await main(tabB).getByRole('button', { name: 'Confirm password' }).click()
    await expect(
      main(tabB).getByRole('button', { name: 'Sign out other sessions' }),
    ).toBeVisible()
    // The renewing discovery of tab B reports the later deadline.
    await expect
      .poll(() => renewed.deadline, { message: 'Renewed deadline observed' })
      .toBeGreaterThan(originalDeadline + windowMs * 0.3)

    // Observe well after the old deadline and well before the renewed one.
    const observeAt = originalDeadline + windowMs * 0.15
    await tabA.waitForTimeout(Math.max(observeAt - Date.now(), 0))
    const observedAt = Date.now()
    expect(observedAt).toBeGreaterThan(originalDeadline + 5000)
    expect(renewed.deadline - observedAt).toBeGreaterThan(windowMs * 0.2)
    await expectAccount(tabA)
    await expectAccount(tabB)
    // Fresh discovery cannot hide a concealment: tab A never lost the view
    // from shortly before the old deadline until now.
    const lost = (await readConcealments(tabA)).filter(
      (time) => time >= originalDeadline - 5000,
    )
    expect(lost).toEqual([])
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
