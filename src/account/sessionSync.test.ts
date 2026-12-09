// @vitest-environment happy-dom
// Regression guards for the PR #67 sync with main: delayed logins, conflicted
// logouts, learner changes and an unavailable BroadcastChannel.
import { deferred } from '../../tests/fixtures/deferred'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { OwnSession } from '../api/individual-access/client'
import { createSession } from './session'

const id = '30000000-0000-4000-8000-000000000001'
const accountId = '30000000-0000-4000-8000-000000000002'
const orbitId = '30000000-0000-4000-8000-000000000003'
const newer = '30000000-0000-4000-8000-000000000004'
const third = '30000000-0000-4000-8000-000000000005'
const cometId = '30000000-0000-4000-8000-000000000006'
const exitKey = 'pudelkowo-pending-logout'
const email = 'learner@example.test'
const password = 'Synthetic-password-31'
const own = {
  sessionInstanceId: id,
  accountId,
  profileId: orbitId,
  trustedDevice: true,
  contextVersion: '1',
  csrfToken: 'fixture-csrf',
} satisfies OwnSession
const { profileId: _, ...unselected } = own
const orbit = { profileId: orbitId, alias: 'Synthetic Orbit' }
const comet = { profileId: cometId, alias: 'Synthetic Comet' }
const learner = { ...unselected, contextVersion: '2', activeProfile: orbit }

class Channel extends EventTarget {
  static current: Channel
  postMessage = vi.fn()
  close = vi.fn()
  constructor() {
    super()
    Channel.current = this
  }
  receive(data: unknown) {
    this.dispatchEvent(new MessageEvent('message', { data }))
  }
}

class Unsupported {
  constructor() {
    throw new Error('BroadcastChannel is unavailable')
  }
}

const fetch = vi.fn<(request: Request) => Promise<Response>>()
const stop: Array<() => void> = []
const response = (status: number, code: string) =>
  Response.json({ code }, { status })
const noSession = () => response(401, 'session_required')
const conflict = () => response(409, 'context_changed')
const ok = () => new Response(null, { status: 204 })
const requests = () =>
  fetch.mock.calls.map(
    ([request]) => `${request.method} ${new URL(request.url).pathname}`,
  )
const discoveries = () =>
  requests().filter((request) => request.startsWith('GET')).length
const logoutInstances = () =>
  fetch.mock.calls
    .filter(([request]) => request.url.endsWith('/session/logout'))
    .map(([request]) => request.headers.get('x-session-instance'))

function started(family = false) {
  const account = createSession(family)
  stop.push(account.start())
  return account
}

async function settle() {
  for (let i = 0; i < 20; i++) await Promise.resolve()
}

function track(account: ReturnType<typeof createSession>) {
  const seen: string[] = []
  account.subscribe(() => seen.push(account.getState().status))
  return seen
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-09T12:00:00Z'))
  vi.stubGlobal('BroadcastChannel', Channel)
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

describe('a delayed login that replaced the cookie', () => {
  it('notifies peers but never restores its stale local context', async () => {
    fetch.mockResolvedValueOnce(noSession())
    const account = started()
    await settle()
    const seen = track(account)
    const signIn = deferred<Response>()
    fetch.mockReturnValueOnce(signIn.promise)
    const result = account.login(email, password, true)
    Channel.current.receive('changed')
    const discovery = deferred<Response>()
    fetch.mockReturnValueOnce(discovery.promise)
    signIn.resolve(Response.json({ session: own }))
    expect(await result).toBe('unavailable')
    expect(Channel.current.postMessage).toHaveBeenCalledWith('changed')
    expect(seen).not.toContain('active')
    expect(account.preferenceContext()).toBeNull()
    discovery.resolve(
      Response.json({ ...own, sessionInstanceId: newer, trustedDevice: false }),
    )
    await settle()
    // Only the binding the service reports is shown.
    expect(account.getState()).toMatchObject({
      status: 'active',
      trusted: false,
    })
    expect(account.preferenceContext()).toMatchObject({
      scope: { sessionInstanceId: newer },
    })
    expect(discoveries()).toBe(2)
  })

  it('opens no picker for a family sign-in overtaken by a peer learner change', async () => {
    fetch.mockResolvedValueOnce(noSession()).mockResolvedValueOnce(noSession())
    const account = started(true)
    await settle()
    const signIn = deferred<Response>()
    fetch.mockReturnValueOnce(signIn.promise)
    const result = account.login('family@example.test', password, false)
    Channel.current.receive('changed')
    fetch.mockResolvedValueOnce(
      Response.json({
        ...learner,
        sessionInstanceId: newer,
        contextVersion: '3',
        activeProfile: comet,
      }),
    )
    signIn.resolve(
      Response.json({
        accountKind: 'family',
        session: unselected,
        managementProof: {
          scope: 'profile-picker',
          proof: 'synthetic-picker',
          expiresAt: new Date(Date.now() + 300_000).toISOString(),
        },
      }),
    )
    expect(await result).toBe('unavailable')
    await settle()
    expect(account.getState()).toMatchObject({
      status: 'active',
      proof: null,
      family: { profile: comet, profiles: null },
    })
    expect(account.preferenceContext()).toMatchObject({
      scope: { sessionInstanceId: newer, profileId: cometId },
    })
    expect(requests()).not.toContain('GET /api/v1/family-access/profiles')
  })

  it('waits for a storage-only exit when BroadcastChannel is unavailable', async () => {
    vi.stubGlobal('BroadcastChannel', Unsupported)
    fetch.mockResolvedValueOnce(noSession())
    const account = started()
    await settle()
    const seen = track(account)
    const signIn = deferred<Response>()
    const revocation = deferred<Response>()
    fetch.mockReturnValueOnce(signIn.promise)
    const result = account.login(email, password, false)
    fetch.mockReturnValueOnce(revocation.promise)
    localStorage.setItem(`${exitKey}:${id}`, 'pending')
    window.dispatchEvent(
      Object.assign(new Event('storage'), {
        key: `${exitKey}:${id}`,
        newValue: 'pending',
      }),
    )
    signIn.resolve(
      Response.json({ session: { ...own, sessionInstanceId: newer } }),
    )
    expect(await result).toBe('unavailable')
    expect(account.getState().status).toBe('exiting')
    fetch.mockResolvedValueOnce(
      Response.json({ ...own, sessionInstanceId: newer }),
    )
    revocation.resolve(ok())
    await settle()
    expect(seen.filter((status) => status === 'active')).toHaveLength(1)
    expect(account.getState().status).toBe('active')
    expect(account.preferenceContext()).toMatchObject({
      scope: { sessionInstanceId: newer },
    })
    expect(logoutInstances()).toEqual([id])
  })
})

describe('a logout the service rejects as a conflict', () => {
  async function exitWithConflict(discovered: Response) {
    fetch.mockResolvedValueOnce(Response.json(own))
    const account = started()
    await settle()
    const revocation = deferred<Response>()
    fetch.mockReturnValueOnce(revocation.promise)
    account.logout()
    expect(account.getState().status).toBe('exiting')
    fetch.mockResolvedValueOnce(discovered)
    revocation.resolve(conflict())
    await settle()
    return account
  }

  it('checks once and never restores the session it exited', async () => {
    const account = await exitWithConflict(Response.json(own))
    expect(account.getState()).toMatchObject({
      status: 'guest',
      trusted: false,
      hasProfile: false,
    })
    expect(account.preferenceContext()).toBeNull()
    expect(requests()).toEqual([
      'GET /api/v1/access/session',
      'POST /api/v1/access/session/logout',
      'GET /api/v1/access/session',
    ])
    expect(localStorage.getItem(`${exitKey}:${id}`)).toBeNull()
    await vi.advanceTimersByTimeAsync(5 * 60_000)
    expect(fetch).toHaveBeenCalledTimes(3)
  })

  it('keeps a newer session without revoking it', async () => {
    const account = await exitWithConflict(
      Response.json({ ...own, sessionInstanceId: newer }),
    )
    expect(account.getState().status).toBe('active')
    fetch.mockImplementation(async () =>
      Response.json({ ...own, sessionInstanceId: newer }),
    )
    await vi.advanceTimersByTimeAsync(2 * 60_000)
    expect(account.getState().status).toBe('active')
    expect(logoutInstances()).toEqual([id])
  })

  it('waits for every pending exit and ignores a discovery from before them', async () => {
    fetch.mockResolvedValueOnce(Response.json(own))
    const account = started()
    await settle()
    const late = deferred<Response>()
    fetch.mockReturnValueOnce(late.promise)
    void account.revalidate()
    const first = deferred<Response>()
    const second = deferred<Response>()
    fetch.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
    account.logout()
    Channel.current.receive({ exit: newer })
    late.resolve(Response.json(own))
    first.resolve(conflict())
    await settle()
    expect(account.getState().status).toBe('exiting')
    expect(discoveries()).toBe(2)
    fetch.mockResolvedValueOnce(
      Response.json({ ...own, sessionInstanceId: third }),
    )
    second.resolve(ok())
    await settle()
    expect(account.getState().status).toBe('active')
    expect(discoveries()).toBe(3)
    expect(logoutInstances()).toEqual([id, newer])
    expect(account.preferenceContext()).toMatchObject({
      scope: { sessionInstanceId: third },
    })
  })

  it('binds a newly selected learner discovered after the exit', async () => {
    fetch.mockResolvedValueOnce(Response.json(learner))
    const account = started(true)
    await settle()
    expect(account.getState().family).toMatchObject({ profile: orbit })
    const revocation = deferred<Response>()
    fetch.mockReturnValueOnce(revocation.promise)
    account.logout()
    expect(account.getState()).toMatchObject({
      status: 'exiting',
      family: null,
    })
    fetch.mockResolvedValueOnce(
      Response.json({
        ...learner,
        sessionInstanceId: newer,
        contextVersion: '3',
        activeProfile: comet,
      }),
    )
    revocation.resolve(conflict())
    await settle()
    expect(account.getState()).toMatchObject({
      status: 'active',
      proof: null,
      family: { profile: comet, profiles: null },
    })
    expect(account.preferenceContext()).toMatchObject({
      scope: { sessionInstanceId: newer, profileId: cometId },
    })
  })

  it('completes through storage alone when BroadcastChannel is unavailable', async () => {
    vi.stubGlobal('BroadcastChannel', Unsupported)
    const account = await exitWithConflict(noSession())
    expect(account.getState().status).toBe('guest')
    expect(discoveries()).toBe(2)
    expect(localStorage.getItem(`${exitKey}:${id}`)).toBeNull()
  })
})
