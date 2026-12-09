// Shared harness for session contract tests: a stubbed service, a
// BroadcastChannel stand-in and signed-in starting points.
import { afterEach, beforeEach, expect, vi } from 'vitest'
import type { OwnSession } from '../../src/api/individual-access/client'
import { createSession } from '../../src/account/session'
import { deferred } from './deferred'

export const minute = 60_000
export const start = Date.parse('2026-12-09T12:00:00Z')
export const id = '30000000-0000-4000-8000-000000000001'
export const newer = '30000000-0000-4000-8000-000000000004'
export const password = 'Synthetic-password-31'
export const changeKey = 'pudelkowo-access-changed'
export const exitKey = 'pudelkowo-pending-logout'
export const own: OwnSession = {
  sessionInstanceId: id,
  accountId: '30000000-0000-4000-8000-000000000002',
  profileId: '30000000-0000-4000-8000-000000000003',
  trustedDevice: false,
  contextVersion: '1',
  csrfToken: 'fixture-csrf',
}
export const replacement = { ...own, sessionInstanceId: newer }
export const familyOwn = {
  sessionInstanceId: id,
  accountId: own.accountId,
  contextVersion: '1',
  csrfToken: 'fixture-csrf',
  trustedDevice: false,
}
export const learner = { profileId: own.profileId!, alias: 'Orbita' }

export type Account = ReturnType<typeof createSession>

// BroadcastChannel stand-in that delivers to every other open channel.
export class Bus extends EventTarget {
  static open = new Set<Bus>()
  constructor() {
    super()
    Bus.open.add(this)
  }
  postMessage(data: unknown) {
    Bus.open.forEach((peer) => {
      if (peer !== this)
        peer.dispatchEvent(new MessageEvent('message', { data }))
    })
  }
  close() {
    Bus.open.delete(this)
  }
}

export class Unsupported {
  constructor() {
    throw new Error('BroadcastChannel is unavailable')
  }
}

export const fetch = vi.fn<(request: Request) => Promise<Response>>()
const stop: Array<() => void> = []
export const status = (account: { getState(): { status: string } }) =>
  account.getState().status
export const noSession = () =>
  Response.json({ code: 'session_required' }, { status: 401 })
export const conflict = () =>
  Response.json({ code: 'context_changed' }, { status: 409 })
export const unavailable = () =>
  Response.json({ code: 'service_unavailable' }, { status: 503 })

export function live(body: unknown, expiresAt: number | null) {
  const headers = new Headers({ Date: new Date(Date.now()).toUTCString() })
  if (expiresAt !== null)
    headers.set('Session-Expires-At', new Date(expiresAt).toISOString())
  return Response.json(body, { headers })
}

export const requests = () =>
  fetch.mock.calls.map(
    ([request]) => `${request.method} ${new URL(request.url).pathname}`,
  )

type Route = () => Response | Promise<Response>

// Routes requests by method and path; anything unlisted stalls forever.
export function routes(table: Record<string, Route>) {
  fetch.mockImplementation(async (request) => {
    const route = table[`${request.method} ${new URL(request.url).pathname}`]
    return route ? route() : deferred<Response>().promise
  })
}

export function started(family = false) {
  const account = createSession(family)
  stop.push(account.start())
  return account
}

export async function settle() {
  for (let i = 0; i < 20; i++) await Promise.resolve()
}

export function peerNotices() {
  const notices: unknown[] = []
  new Bus().addEventListener('message', (event) =>
    notices.push((event as MessageEvent).data),
  )
  return () => notices.filter((notice) => notice === 'changed').length
}

export function pickerLogin(deadline: number | null) {
  return () =>
    live(
      {
        accountKind: 'family',
        session: familyOwn,
        managementProof: {
          proof: 'fixture-picker',
          scope: 'profile-picker',
          expiresAt: new Date(start + 5 * minute).toISOString(),
        },
      },
      deadline,
    )
}

export async function signedInFamily(deadline: number | null) {
  routes({
    'GET /api/v1/family-access/session': noSession,
    'GET /api/v1/access/session': noSession,
  })
  const account = started(true)
  await settle()
  routes({
    'POST /api/v1/family-access/login': pickerLogin(deadline),
    'GET /api/v1/family-access/profiles': () =>
      Response.json({ profiles: [learner] }),
  })
  expect(await account.login('family@classroom.test', password, false)).toBe(
    'success',
  )
  await settle()
  expect(account.getState().family?.profiles).toEqual([learner])
  return account
}

export async function openIndividual(deadline: number) {
  routes({ 'GET /api/v1/access/session': () => live(own, deadline) })
  const account = started()
  await settle()
  expect(status(account)).toBe('active')
  return account
}

export function assertActive<T>(
  context: T | 'suspended' | null,
): asserts context is T {
  expect(context).not.toBeNull()
  expect(context).not.toBe('suspended')
}

export function installSessionHarness() {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(start)
    Bus.open.clear()
    vi.stubGlobal('BroadcastChannel', Bus)
    vi.stubGlobal('fetch', fetch)
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
  })

  afterEach(() => {
    stop.splice(0).forEach((cleanup) => cleanup())
    localStorage.clear()
    fetch.mockReset()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })
}
