// @vitest-environment happy-dom
import { deferred } from '../../tests/fixtures/deferred'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { OwnSession } from '../api/individual-access/client'
import { createSession } from './session'

const minute = 60_000
const start = Date.parse('2026-12-09T12:00:00Z')
const instance = '30000000-0000-4000-8000-000000000001'
const otherInstance = '30000000-0000-4000-8000-000000000004'
const own: OwnSession = {
  sessionInstanceId: instance,
  accountId: '30000000-0000-4000-8000-000000000002',
  profileId: '30000000-0000-4000-8000-000000000003',
  trustedDevice: false,
  contextVersion: '1',
  csrfToken: 'fixture-csrf',
}
const trustedInput = { isTrusted: true } as Event
const password = 'Synthetic-password-31'

// BroadcastChannel stand-in that delivers to every other open channel.
class Bus extends EventTarget {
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

const fetch = vi.fn<(request: Request) => Promise<Response>>()
const stop: Array<() => void> = []
const status = (account: { getState(): { status: string } }) =>
  account.getState().status

function live(body: unknown, expiresAt: number | null, withDate = true) {
  const headers = new Headers()
  if (expiresAt !== null)
    headers.set('Session-Expires-At', new Date(expiresAt).toISOString())
  if (withDate) headers.set('Date', new Date(Date.now()).toUTCString())
  return Response.json(body, { headers })
}
const noSession = () =>
  Response.json({ code: 'session_required' }, { status: 401 })

// The service stand-in: discovery reports whatever the test last set.
const server = { expiresAt: 0, session: own as OwnSession }
function serve() {
  fetch.mockImplementation(async (request) => {
    const path = new URL(request.url).pathname
    if (request.method === 'GET') return live(server.session, server.expiresAt)
    if (path.endsWith('/activity')) return new Response(null, { status: 204 })
    if (path.endsWith('/management-proof'))
      return Response.json({
        proof: 'fixture-security',
        scope: 'account-security',
        expiresAt: new Date(Date.now() + 5 * minute).toISOString(),
      })
    if (path.endsWith('/revoke-others'))
      return new Response(null, { status: 204 })
    return live({ session: server.session }, server.expiresAt)
  })
}
const discoveries = () =>
  fetch.mock.calls.filter(([request]) => request.method === 'GET').length

function started() {
  const account = createSession()
  stop.push(account.start())
  return account
}
async function settle() {
  for (let i = 0; i < 20; i++) await Promise.resolve()
}
async function open(expiresAt: number | null, session = own) {
  server.expiresAt = expiresAt ?? 0
  fetch.mockResolvedValueOnce(live(session, expiresAt))
  const account = started()
  await settle()
  return account
}
function wake(event: 'focus' | 'visibilitychange' | 'pageshow' | 'online') {
  if (event === 'visibilitychange') document.dispatchEvent(new Event(event))
  else
    window.dispatchEvent(
      Object.assign(new Event(event), { persisted: event === 'pageshow' }),
    )
}
function notice(wall: number, id = instance, version = '1') {
  Array.from(Bus.open).forEach((channel) =>
    channel.dispatchEvent(
      new MessageEvent('message', {
        data: {
          deadline: { sessionInstanceId: id, contextVersion: version, wall },
        },
      }),
    ),
  )
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(start)
  Bus.open.clear()
  server.session = own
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

it('conceals the open account at its deadline with polling and fetch stalled', async () => {
  const account = await open(start + 30 * minute)
  expect(status(account)).toBe('active')
  const stalled: Array<ReturnType<typeof deferred<Response>>> = []
  fetch.mockImplementation(() => {
    stalled.push(deferred<Response>())
    return stalled.at(-1)!.promise
  })
  await vi.advanceTimersByTimeAsync(30 * minute - 1000 - 1)
  expect(status(account)).toBe('active')
  await vi.advanceTimersByTimeAsync(1)
  expect(status(account)).toBe('checking')
  const calls = fetch.mock.calls.length
  expect(await account.confirm(password)).toBe('expired')
  await account.activity(trustedInput)
  expect(fetch).toHaveBeenCalledTimes(calls)
  // Only a live discovery result shows private material again.
  stalled.forEach((reply) => reply.resolve(live(own, start + 90 * minute)))
  await settle()
  expect(status(account)).toBe('active')
})

it('conceals an individual signed in through the family-aware shell at its deadline', async () => {
  // Family discovery finds no family session; individual discovery finds none either.
  fetch.mockImplementation(async () => noSession())
  const account = createSession(true)
  stop.push(account.start())
  await settle()
  expect(status(account)).toBe('guest')
  fetch.mockResolvedValueOnce(
    live({ accountKind: 'individual', session: own }, start + 30 * minute),
  )
  expect(await account.login('fixture@example.test', password, false)).toBe(
    'success',
  )
  expect(new URL(fetch.mock.calls.at(-1)![0].url).pathname).toBe(
    '/api/v1/family-access/login',
  )
  expect(status(account)).toBe('active')
  // From here nothing answers: only the sign-in deadline can conceal the view.
  fetch.mockImplementation(() => deferred<Response>().promise)
  await vi.advanceTimersByTimeAsync(30 * minute - 1000 - 1)
  expect(status(account)).toBe('active')
  await vi.advanceTimersByTimeAsync(1)
  expect(status(account)).toBe('checking')
})

const familyOwn = {
  sessionInstanceId: instance,
  accountId: own.accountId,
  contextVersion: '1',
  csrfToken: 'fixture-csrf',
  trustedDevice: false,
}
const learner = { profileId: own.profileId!, alias: 'Orbita' }

// Routes a family-aware shell's requests; anything unlisted stalls forever.
function familyRoutes(routes: Record<string, () => Response>) {
  fetch.mockImplementation(async (request) => {
    const key = request.method + ' ' + new URL(request.url).pathname
    const route = routes[key]
    return route ? route() : deferred<Response>().promise
  })
}

async function signedInFamily(deadline: number) {
  familyRoutes({
    'GET /api/v1/family-access/session': noSession,
    'GET /api/v1/access/session': noSession,
  })
  const account = createSession(true)
  stop.push(account.start())
  await settle()
  familyRoutes({
    'POST /api/v1/family-access/login': () =>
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
      ),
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

it('conceals an open family picker at the sign-in deadline', async () => {
  const account = await signedInFamily(start + 30 * minute)
  // Nothing answers from here: only the sign-in deadline can conceal the roster.
  familyRoutes({})
  // The picker proof lapses after five minutes, but the session view remains.
  await vi.advanceTimersByTimeAsync(30 * minute - 1000 - 1)
  expect(status(account)).toBe('active')
  await vi.advanceTimersByTimeAsync(1)
  expect(status(account)).toBe('checking')
})

it('keeps a selected learner on the clock with the deadline of its new context', async () => {
  const account = await signedInFamily(start + 30 * minute)
  const selected = { ...familyOwn, contextVersion: '2', activeProfile: learner }
  familyRoutes({
    // Selection is activity, so the selected context reports a later deadline.
    'POST /api/v1/family-access/session/profile': () =>
      live(selected, start + 40 * minute),
  })
  expect(await account.selectAlias(learner.profileId)).toBe('success')
  await settle()
  expect(account.getState().family?.profile).toEqual(learner)
  familyRoutes({})
  await vi.advanceTimersByTimeAsync(40 * minute - 1000 - 1)
  expect(status(account)).toBe('active')
  await vi.advanceTimersByTimeAsync(1)
  expect(status(account)).toBe('checking')
})

it('carries a learned deadline into a selection that reports none', async () => {
  const account = await signedInFamily(start + 30 * minute)
  const selected = { ...familyOwn, contextVersion: '2', activeProfile: learner }
  familyRoutes({
    // An older service omits the optional header on selection.
    'POST /api/v1/family-access/session/profile': () => Response.json(selected),
  })
  expect(await account.selectAlias(learner.profileId)).toBe('success')
  familyRoutes({})
  // The same session cannot outlive the deadline it already reported.
  await vi.advanceTimersByTimeAsync(30 * minute - 1000 - 1)
  expect(status(account)).toBe('active')
  await vi.advanceTimersByTimeAsync(1)
  expect(status(account)).toBe('checking')
})

it('keeps a learned deadline when a same-context discovery reports none', async () => {
  const account = await signedInFamily(start + 30 * minute)
  familyRoutes({
    'GET /api/v1/family-access/session': () => Response.json(familyOwn),
  })
  await account.revalidate()
  await settle()
  expect(status(account)).toBe('active')
  familyRoutes({})
  await vi.advanceTimersByTimeAsync(30 * minute - 1000)
  expect(status(account)).toBe('checking')
})

it.each([
  ['picker confirmation', 'confirmPicker'],
  ['learner selection', 'selectAlias'],
] as const)(
  'never shows a family %s that arrived after its own deadline',
  async (_name, action) => {
    const account = await signedInFamily(start + 30 * minute)
    const selected = {
      ...familyOwn,
      contextVersion: '2',
      activeProfile: learner,
    }
    familyRoutes({
      'POST /api/v1/family-access/session/profile': () =>
        live(selected, start - minute),
      'POST /api/v1/family-access/session/picker-proof': () =>
        live(
          {
            session: familyOwn,
            managementProof: {
              proof: 'fixture-picker-2',
              scope: 'profile-picker',
              expiresAt: new Date(start + 5 * minute).toISOString(),
            },
          },
          start - minute,
        ),
    })
    const shownLearners: string[] = []
    account.subscribe(() => {
      const alias = account.getState().family?.profile?.alias
      if (status(account) === 'active' && alias) shownLearners.push(alias)
    })
    const before = fetch.mock.calls.length
    const result =
      action === 'selectAlias'
        ? await account.selectAlias(learner.profileId)
        : await account.confirmPicker(password)
    expect(result).toBe('expired')
    expect(status(account)).toBe('guest')
    // The expired context was never rendered or used to read the roster.
    expect(shownLearners).toEqual([])
    const after = fetch.mock.calls
      .slice(before)
      .map(([request]) => new URL(request.url).pathname)
    expect(after).not.toContain('/api/v1/family-access/profiles')
  },
)

it('never shows a headerless selection that arrives after the carried deadline', async () => {
  const account = await signedInFamily(start + 30 * minute)
  const reply = deferred<Response>()
  familyRoutes({})
  fetch.mockImplementationOnce(() => reply.promise)
  const selection = account.selectAlias(learner.profileId)
  // The wall clock passes the deadline before the expiry timer gets to run.
  vi.setSystemTime(start + 31 * minute)
  const shownLearners: string[] = []
  account.subscribe(() => {
    const alias = account.getState().family?.profile?.alias
    if (status(account) === 'active' && alias) shownLearners.push(alias)
  })
  reply.resolve(
    Response.json({
      ...familyOwn,
      contextVersion: '2',
      activeProfile: learner,
    }),
  )
  expect(await selection).toBe('expired')
  expect(shownLearners).toEqual([])
  expect(status(account)).not.toBe('active')
})

it('lets a replacement family sign-in ignore the previous session deadline', async () => {
  const account = await signedInFamily(start + 30 * minute)
  // The old deadline passes before its timer runs; a new session signs in.
  vi.setSystemTime(start + 31 * minute)
  const other = { ...familyOwn, sessionInstanceId: otherInstance }
  familyRoutes({
    // A headerless reply: only the new session's own deadline could refuse it.
    'POST /api/v1/family-access/login': () =>
      Response.json({
        accountKind: 'family',
        session: other,
        managementProof: {
          proof: 'fixture-picker-2',
          scope: 'profile-picker',
          expiresAt: new Date(start + 36 * minute).toISOString(),
        },
      }),
    'GET /api/v1/family-access/profiles': () =>
      Response.json({ profiles: [learner] }),
  })
  expect(await account.login('family@classroom.test', password, false)).toBe(
    'success',
  )
  expect(status(account)).toBe('active')
})

it('never opens family account security when its context arrived expired', async () => {
  const account = await signedInFamily(start + 30 * minute)
  familyRoutes({
    'POST /api/v1/access/session/management-proof': () =>
      Response.json({
        proof: 'fixture-security',
        scope: 'account-security',
        expiresAt: new Date(start + 5 * minute).toISOString(),
      }),
    'GET /api/v1/family-access/session': () => live(familyOwn, start - minute),
  })
  expect(await account.confirm(password)).toBe('expired')
  expect(status(account)).toBe('guest')
  expect(account.getState().proof).toBeNull()
})

it('keeps the guest form while a sign-in is pending and another tab changes', async () => {
  familyRoutes({
    'GET /api/v1/family-access/session': noSession,
    'GET /api/v1/access/session': noSession,
  })
  const account = createSession(true)
  stop.push(account.start())
  await settle()
  const reply = deferred<Response>()
  fetch.mockImplementationOnce(() => reply.promise)
  const login = account.login('family@classroom.test', password, false)
  const seen: string[] = []
  account.subscribe(() => seen.push(status(account)))
  new Bus().postMessage('changed')
  reply.resolve(Response.json({ code: 'invalid_credentials' }, { status: 401 }))
  await login
  await settle()
  expect(seen).not.toContain('checking')
  expect(status(account)).toBe('guest')
})

it('renews a selected learner through family discovery after activity', async () => {
  const account = await signedInFamily(start + 30 * minute)
  const selected = { ...familyOwn, contextVersion: '2', activeProfile: learner }
  familyRoutes({
    'POST /api/v1/family-access/session/profile': () =>
      live(selected, start + 30 * minute),
  })
  expect(await account.selectAlias(learner.profileId)).toBe('success')
  await vi.advanceTimersByTimeAsync(10 * minute)
  familyRoutes({
    'POST /api/v1/access/session/activity': () =>
      new Response(null, { status: 204 }),
    // Activity moved the idle deadline later; only family discovery reports it.
    'GET /api/v1/family-access/session': () =>
      live(selected, start + 40 * minute),
  })
  await account.activity(trustedInput)
  await settle()
  familyRoutes({})
  await vi.advanceTimersByTimeAsync(20 * minute)
  expect(status(account)).toBe('active')
  await vi.advanceTimersByTimeAsync(10 * minute)
  expect(status(account)).toBe('checking')
})

it('keeps a guest view mounted when another family-aware tab reports a change', async () => {
  familyRoutes({
    'GET /api/v1/family-access/session': noSession,
    'GET /api/v1/access/session': noSession,
  })
  const account = createSession(true)
  stop.push(account.start())
  await settle()
  expect(status(account)).toBe('guest')
  const seen: string[] = []
  account.subscribe(() => seen.push(status(account)))
  new Bus().postMessage('changed')
  await settle()
  // A guest has nothing private to conceal, so its sign-in form stays mounted.
  expect(seen).not.toContain('checking')
  expect(status(account)).toBe('guest')
})

it('shows a guest when the revalidation after expiry finds no session', async () => {
  const account = await open(start + 30 * minute)
  fetch.mockResolvedValue(noSession())
  await vi.advanceTimersByTimeAsync(30 * minute)
  await settle()
  expect(status(account)).toBe('guest')
})

it.each(['focus', 'visibilitychange', 'pageshow', 'online'] as const)(
  'conceals a slept tab on %s before any request when the wall clock passed the deadline',
  async (event) => {
    const account = await open(start + 30 * minute)
    server.expiresAt = start + 3 * 60 * minute
    const seen: string[] = []
    fetch.mockImplementation(async () => {
      seen.push(status(account))
      return live(own, server.expiresAt)
    })
    vi.setSystemTime(start + 31 * minute)
    wake(event)
    expect(status(account)).toBe('checking')
    await settle()
    expect(seen).toEqual(['checking'])
    expect(status(account)).toBe('active')
  },
)

it('conceals on wake before the online check and sends nothing while offline', async () => {
  const account = await open(start + 30 * minute)
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  vi.setSystemTime(start + 31 * minute)
  const calls = fetch.mock.calls.length
  wake('focus')
  expect(status(account)).toBe('checking')
  expect(fetch).toHaveBeenCalledTimes(calls)
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
  serve()
  server.expiresAt = start + 3 * 60 * minute
  wake('online')
  await settle()
  expect(status(account)).toBe('active')
})

it('conceals a hidden tab at its deadline but revalidates only when it is shown', async () => {
  const account = await open(start + 30 * minute)
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  const calls = fetch.mock.calls.length
  await vi.advanceTimersByTimeAsync(30 * minute)
  expect(status(account)).toBe('checking')
  expect(fetch).toHaveBeenCalledTimes(calls)
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
  serve()
  server.expiresAt = start + 3 * 60 * minute
  wake('visibilitychange')
  await settle()
  expect(status(account)).toBe('active')
})

it('conceals when only the monotonic elapsed time passed the deadline', async () => {
  const account = await open(start + 30 * minute)
  const real = performance.now.bind(performance)
  vi.spyOn(performance, 'now').mockImplementation(() => real() + 31 * minute)
  const calls = fetch.mock.calls.length
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  wake('focus')
  expect(status(account)).toBe('checking')
  expect(fetch).toHaveBeenCalledTimes(calls)
})

it('conceals after a backward wall clock jump and when elapsed time is unverifiable', async () => {
  const account = await open(start + 30 * minute)
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  vi.setSystemTime(start - 5 * minute)
  wake('focus')
  expect(status(account)).toBe('checking')
  serve()
  server.expiresAt = start + 90 * minute
  vi.setSystemTime(start)
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
  wake('online')
  await settle()
  expect(status(account)).toBe('active')
  const real = performance.now.bind(performance)
  vi.spyOn(performance, 'now').mockImplementation(() => real() - 10 * minute)
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  wake('focus')
  expect(status(account)).toBe('checking')
  vi.spyOn(performance, 'now').mockImplementation(() => Number.NaN)
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
  wake('online')
  await settle()
  expect(status(account)).toBe('active')
  vi.spyOn(performance, 'now').mockImplementation(() => Number.NaN)
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  wake('focus')
  expect(status(account)).toBe('checking')
})

it('does not conceal on wake before the deadline', async () => {
  const account = await open(start + 30 * minute)
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  // A visible focus rediscovers a shared-device session regardless of its
  // deadline; a hidden one runs only the deadline check.
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  vi.setSystemTime(start + minute)
  wake('focus')
  expect(status(account)).toBe('active')
})

it('conceals before an offline focus revalidates and keeps the deadline after recovery', async () => {
  const account = await open(start + 30 * minute)
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  vi.setSystemTime(start + minute)
  const discovery = deferred<Response>()
  let statusAtRequest = ''
  fetch.mockImplementationOnce(() => {
    statusAtRequest = status(account)
    return discovery.promise
  })
  wake('focus')
  // Private state is gone before the discovery request leaves.
  expect(statusAtRequest).toBe('checking')
  expect(account.getState()).toMatchObject({
    status: 'checking',
    trusted: false,
  })
  serve()
  discovery.resolve(live(own, start + 30 * minute))
  await settle()
  expect(status(account)).toBe('active')
  // The recovered binding still ends at its deadline, even offline.
  await vi.advanceTimersByTimeAsync(29 * minute - 1)
  expect(status(account)).toBe('active')
  await vi.advanceTimersByTimeAsync(1)
  expect(status(account)).toBe('checking')
})

it('adopts a later same-binding deadline from the passive discovery after an activity acknowledgement', async () => {
  const account = await open(start + 30 * minute)
  serve()
  await vi.advanceTimersByTimeAsync(20 * minute)
  server.expiresAt = start + 50 * minute
  const before = fetch.mock.calls.length
  await account.activity(trustedInput)
  await settle()
  expect(fetch.mock.calls.slice(before).map(([r]) => r.method)).toEqual([
    'POST',
    'GET',
  ])
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  await vi.advanceTimersByTimeAsync(10 * minute + 1000)
  expect(status(account)).toBe('active')
  await vi.advanceTimersByTimeAsync(20 * minute - 1000)
  expect(status(account)).toBe('checking')
})

it('keeps the known deadline until the renewal is learned and restores through discovery', async () => {
  const account = await open(start + 30 * minute)
  serve()
  server.expiresAt = start + 90 * minute
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  await vi.advanceTimersByTimeAsync(30 * minute)
  expect(status(account)).toBe('checking')
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
  wake('focus')
  await settle()
  expect(status(account)).toBe('active')
})

it('ignores an earlier or equal deadline for the same binding', async () => {
  const account = await open(start + 30 * minute)
  serve()
  server.expiresAt = start + 10 * minute
  await account.revalidate()
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  await vi.advanceTimersByTimeAsync(20 * minute)
  expect(status(account)).toBe('active')
  await vi.advanceTimersByTimeAsync(10 * minute)
  expect(status(account)).toBe('checking')
})

it('adopts a later deadline from a notice in either order with the discovery reply', async () => {
  const account = await open(start + 30 * minute)
  serve()
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  notice(start + 60 * minute - 1000)
  await vi.advanceTimersByTimeAsync(30 * minute)
  expect(status(account)).toBe('active')
  server.expiresAt = start + 60 * minute
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
  await account.revalidate()
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  notice(start + 60 * minute - 1000)
  await vi.advanceTimersByTimeAsync(29 * minute)
  expect(status(account)).toBe('active')
  await vi.advanceTimersByTimeAsync(minute)
  expect(status(account)).toBe('checking')
})

it('ignores stale, reordered, foreign and malformed notices', async () => {
  const account = await open(start + 30 * minute)
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  notice(start + 80 * minute)
  notice(start + 50 * minute)
  notice(start + 10 * minute)
  notice(start + 200 * minute, otherInstance)
  notice(start + 200 * minute, instance, '2')
  Array.from(Bus.open).forEach((channel) =>
    [
      null,
      'changed-ish',
      { deadline: null },
      { deadline: { sessionInstanceId: instance, contextVersion: '1' } },
      {
        deadline: {
          sessionInstanceId: instance,
          contextVersion: '1',
          wall: 'tomorrow',
        },
      },
    ].forEach((data) =>
      channel.dispatchEvent(new MessageEvent('message', { data })),
    ),
  )
  await vi.advanceTimersByTimeAsync(79 * minute)
  expect(status(account)).toBe('active')
  await vi.advanceTimersByTimeAsync(minute)
  expect(status(account)).toBe('checking')
})

it('does not apply a notice while signed out', async () => {
  fetch.mockResolvedValue(noSession())
  const account = started()
  await settle()
  notice(start + minute)
  await vi.advanceTimersByTimeAsync(2 * minute)
  expect(status(account)).toBe('guest')
})

it('starts a new generation for a direct login with an earlier or later deadline', async () => {
  const account = await open(start + 120 * minute)
  server.session = { ...own, sessionInstanceId: otherInstance }
  server.expiresAt = start + 10 * minute
  serve()
  expect(await account.login('a@example.test', password, false)).toBe('success')
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  await vi.advanceTimersByTimeAsync(10 * minute - 1001)
  expect(status(account)).toBe('active')
  await vi.advanceTimersByTimeAsync(1)
  expect(status(account)).toBe('checking')

  const later = await open(start + 20 * minute)
  server.session = { ...own, sessionInstanceId: instance }
  server.expiresAt = start + 100 * minute
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
  expect(await later.login('a@example.test', password, false)).toBe('success')
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  await vi.advanceTimersByTimeAsync(89 * minute)
  expect(status(later)).toBe('active')
})

it('lets a new session or context version replace the old timer in either direction', async () => {
  const account = await open(start + 30 * minute)
  serve()
  server.session = { ...own, contextVersion: '2' }
  server.expiresAt = start + 10 * minute
  await account.revalidate()
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  await vi.advanceTimersByTimeAsync(10 * minute)
  expect(status(account)).toBe('checking')
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
  server.session = { ...own, contextVersion: '3' }
  server.expiresAt = start + 200 * minute
  await account.revalidate()
  server.session = { ...own, sessionInstanceId: otherInstance }
  server.expiresAt = start + 300 * minute
  await account.revalidate()
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  await vi.advanceTimersByTimeAsync(150 * minute)
  expect(status(account)).toBe('active')
})

it('renders nothing private from a response that arrives past its own deadline', async () => {
  fetch.mockResolvedValue(live(own, start + 1000))
  const account = started()
  await settle()
  expect(status(account)).toBe('guest')
  expect(account.getState().trusted).toBe(false)
  await vi.advanceTimersByTimeAsync(5 * minute)
  expect(fetch).toHaveBeenCalledTimes(1)
})

it('refuses a login reply that arrives past its own deadline', async () => {
  fetch.mockResolvedValueOnce(noSession())
  const account = started()
  await settle()
  fetch.mockResolvedValueOnce(
    Response.json(
      { session: own },
      {
        headers: {
          'Session-Expires-At': new Date(start + 500).toISOString(),
          Date: new Date(start).toUTCString(),
        },
      },
    ),
  )
  expect(await account.login('a@example.test', password, false)).toBe('expired')
  expect(status(account)).toBe('guest')
})

it.each([
  ['the deadline header is missing', () => live(own, null)],
  ['the Date header is missing', () => live(own, start + 5 * minute, false)],
])('keeps the discovery bound when %s', async (_name, reply) => {
  fetch.mockImplementation(async () => reply())
  const account = started()
  await settle()
  await vi.advanceTimersByTimeAsync(31 * minute)
  expect(status(account)).toBe('active')
  expect(fetch).toHaveBeenCalledTimes(32)
  await account.activity(trustedInput)
  expect(fetch).toHaveBeenCalledTimes(33)
})

it('forgets a deadline when a later response omits the header', async () => {
  const account = await open(start + 5 * minute)
  fetch.mockImplementation(async () => live(own, null))
  await account.revalidate()
  await vi.advanceTimersByTimeAsync(10 * minute)
  expect(status(account)).toBe('active')
})

it('re-arms in bounded intervals for a 30-day trusted lifetime', async () => {
  const delays: number[] = []
  const timeout = globalThis.setTimeout
  vi.spyOn(globalThis, 'setTimeout').mockImplementation(((
    handler: TimerHandler,
    delay?: number,
  ) => {
    delays.push(delay ?? 0)
    return timeout(handler, delay)
  }) as typeof setTimeout)
  const day = 24 * 60 * minute
  const account = await open(start + 30 * day, { ...own, trustedDevice: true })
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  vi.advanceTimersByTime(30 * day - 1001)
  expect(status(account)).toBe('active')
  vi.advanceTimersByTime(1)
  expect(status(account)).toBe('checking')
  expect(Math.max(...delays)).toBeLessThanOrEqual(2 ** 31 - 1)
  expect(Math.max(...delays)).toBeLessThanOrEqual(60 * minute)
})

it('still expires locally when the notification channel cannot be constructed', async () => {
  vi.stubGlobal(
    'BroadcastChannel',
    class {
      constructor() {
        throw new Error('unavailable')
      }
    },
  )
  const account = await open(start + 30 * minute)
  expect(status(account)).toBe('active')
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  serve()
  await account.activity(trustedInput).catch(() => undefined)
  await vi.advanceTimersByTimeAsync(30 * minute)
  expect(status(account)).toBe('checking')
})

it('shares an adopted later deadline with another tab through the channel', async () => {
  const first = await open(start + 30 * minute)
  fetch.mockResolvedValueOnce(live(own, start + 30 * minute))
  const second = started()
  await settle()
  serve()
  server.expiresAt = start + 60 * minute
  await first.activity(trustedInput)
  await settle()
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  await vi.advanceTimersByTimeAsync(30 * minute)
  expect([status(first), status(second)]).toEqual(['active', 'active'])
  await vi.advanceTimersByTimeAsync(30 * minute)
  expect([status(first), status(second)]).toEqual(['checking', 'checking'])
})

it('runs exactly one passive discovery after an acknowledgement or an interactive success', async () => {
  const account = await open(start + 30 * minute)
  serve()
  let before = fetch.mock.calls.length
  await account.activity(trustedInput)
  await settle()
  expect(fetch.mock.calls.length - before).toBe(2)
  before = fetch.mock.calls.length
  await account.confirm(password)
  await settle()
  expect(fetch.mock.calls.length - before).toBe(2)
  before = fetch.mock.calls.length
  await account.revoke(password)
  await settle()
  expect(fetch.mock.calls.length - before).toBe(2)
})

it('runs no renewal discovery for passive reads or failed acknowledgements', async () => {
  const account = await open(start + 30 * minute)
  serve()
  let before = discoveries()
  await account.revalidate()
  expect(discoveries() - before).toBe(1)
  await vi.advanceTimersByTimeAsync(5 * minute)
  expect(discoveries() - before).toBe(6)
  vi.setSystemTime(Date.now() + 10 * minute)
  fetch.mockResolvedValueOnce(
    Response.json({ code: 'unavailable' }, { status: 503 }),
  )
  before = discoveries()
  await account.activity(trustedInput)
  await settle()
  expect(discoveries() - before).toBe(0)
})

it('runs no renewal discovery when the service sent no deadline', async () => {
  const account = await open(null)
  fetch.mockImplementation(async (request) =>
    request.method === 'GET'
      ? live(own, null)
      : new Response(null, { status: 204 }),
  )
  const before = fetch.mock.calls.length
  await account.activity(trustedInput)
  await settle()
  expect(fetch.mock.calls.length - before).toBe(1)
})

it('ignores a renewal discovery that fails, changes binding or carries no later deadline', async () => {
  const account = await open(start + 30 * minute)
  vi.setSystemTime(start + 10 * minute)
  fetch.mockImplementation(async (request) =>
    request.method === 'GET'
      ? noSession()
      : new Response(null, { status: 204 }),
  )
  await account.activity(trustedInput)
  await settle()
  expect(status(account)).toBe('active')
  vi.setSystemTime(start + 16 * minute)
  fetch.mockImplementation(async (request) =>
    request.method === 'GET'
      ? live({ ...own, contextVersion: '2' }, start + 120 * minute)
      : new Response(null, { status: 204 }),
  )
  await account.activity(trustedInput)
  await settle()
  vi.setSystemTime(start + 22 * minute)
  fetch.mockImplementation(async (request) =>
    request.method === 'GET'
      ? live(own, start + 5 * minute)
      : new Response(null, { status: 204 }),
  )
  await account.activity(trustedInput)
  await settle()
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  vi.setSystemTime(start)
  await vi.advanceTimersByTimeAsync(30 * minute)
  expect(status(account)).toBe('checking')
})

it('closes private access without claiming expiry when discovery is unavailable', async () => {
  fetch.mockResolvedValue(
    Response.json({ code: 'unavailable' }, { status: 503 }),
  )
  const account = started()
  await settle()
  expect(status(account)).toBe('unavailable')
})

function stall() {
  const replies: Array<ReturnType<typeof deferred<Response>>> = []
  fetch.mockImplementation(() => {
    replies.push(deferred<Response>())
    return replies.at(-1)!.promise
  })
  return replies
}

it('conceals and revalidates instead of adopting a notice that arrives after the old deadline', async () => {
  const account = await open(start + 30 * minute)
  stall()
  // The input task runs before the delayed expiry timer.
  vi.setSystemTime(start + 31 * minute)
  const before = discoveries()
  notice(start + 90 * minute)
  expect(status(account)).toBe('checking')
  expect(discoveries()).toBe(before + 1)
})

it('conceals and revalidates instead of adopting a renewal reply that arrives after the old deadline', async () => {
  const account = await open(start + 30 * minute)
  let reads = 0
  fetch.mockImplementation(async (request) => {
    if (request.method === 'POST') return new Response(null, { status: 204 })
    reads++
    if (reads > 1) return new Promise<Response>(() => {})
    vi.setSystemTime(start + 31 * minute)
    return live(own, start + 90 * minute)
  })
  await account.activity(trustedInput)
  await settle()
  expect(reads).toBe(2)
  expect(status(account)).toBe('checking')
})

it.each(['activity', 'confirm', 'revoke'] as const)(
  'sends no private request from %s after the deadline and before the expiry callback',
  async (entry) => {
    const account = await open(start + 30 * minute)
    serve()
    expect(await account.confirm(password)).toBe('success')
    await settle()
    stall()
    vi.setSystemTime(start + 31 * minute)
    const posts = () =>
      fetch.mock.calls.filter(([request]) => request.method === 'POST').length
    const before = posts()
    const reads = discoveries()
    if (entry === 'activity') await account.activity(trustedInput)
    else if (entry === 'confirm')
      expect(await account.confirm(password)).toBe('expired')
    else expect(await account.revoke(password)).toBe('expired')
    expect(posts()).toBe(before)
    expect(status(account)).toBe('checking')
    expect(discoveries()).toBe(reads + 1)
  },
)

it('retires the previous session when a replacement login arrives past its own deadline', async () => {
  const account = await open(start + 30 * minute)
  const peer = vi.fn()
  new Bus().addEventListener('message', (event) =>
    peer((event as MessageEvent).data),
  )
  const generation = account.getState().contextGeneration
  fetch.mockResolvedValueOnce(
    Response.json(
      { session: { ...own, sessionInstanceId: otherInstance } },
      {
        headers: {
          'Session-Expires-At': new Date(start + 500).toISOString(),
          Date: new Date(start).toUTCString(),
        },
      },
    ),
  )
  expect(await account.login('a@example.test', password, false)).toBe('expired')
  expect(status(account)).toBe('guest')
  expect(account.getState().contextGeneration).toBeGreaterThan(generation)
  expect(peer).toHaveBeenCalledWith('changed')
  // The old timer and proof are gone: nothing happens at the old deadline.
  const calls = fetch.mock.calls.length
  await vi.advanceTimersByTimeAsync(40 * minute)
  expect(status(account)).toBe('guest')
  expect(fetch.mock.calls.length).toBe(calls)
  expect(await account.confirm(password)).toBe('expired')
})

it('conceals before applying a poll reply that outlived the known deadline with a later one', async () => {
  const account = await open(start + 30 * minute)
  const replies = stall()
  const seen: string[] = []
  account.subscribe(() => seen.push(status(account)))
  const poll = account.revalidate()
  // The input task runs before the delayed expiry timer.
  vi.setSystemTime(start + 31 * minute)
  replies[0]!.resolve(live(own, start + 90 * minute))
  await poll
  await settle()
  expect(seen).toContain('checking')
  expect(status(account)).toBe('checking')
  // A fresh discovery decides; only its live reply restores the view.
  expect(replies).toHaveLength(2)
  replies[1]!.resolve(live(own, start + 90 * minute))
  await settle()
  expect(status(account)).toBe('active')
})

type Entry = 'activity' | 'confirm' | 'revoke'
it.each(['activity', 'confirm', 'revoke'] as Entry[])(
  'conceals and publishes no proof when the %s acknowledgement arrives after the deadline',
  async (entry) => {
    const account = await open(start + 30 * minute)
    serve()
    if (entry === 'revoke')
      expect(await account.confirm(password)).toBe('success')
    await settle()
    const ack = deferred<Response>()
    const seen: Array<{ status: string; proof: unknown }> = []
    fetch.mockImplementation(async (request) => {
      if (request.method === 'POST') return ack.promise
      seen.push({
        status: status(account),
        proof: account.getState().proof,
      })
      return new Promise<Response>(() => {})
    })
    const sent =
      entry === 'activity'
        ? account.activity(trustedInput)
        : entry === 'confirm'
          ? account.confirm(password)
          : account.revoke(password)
    await settle()
    vi.setSystemTime(start + 31 * minute)
    ack.resolve(
      entry === 'confirm'
        ? Response.json({
            proof: 'fixture-security',
            scope: 'account-security',
            expiresAt: new Date(start + 36 * minute).toISOString(),
          })
        : new Response(null, { status: 204 }),
    )
    const outcome = await sent
    await settle()
    if (entry !== 'activity') expect(outcome).toBe('expired')
    expect(account.getState().proof).toBeNull()
    expect(status(account)).toBe('checking')
    // Exactly one discovery, started after the view was concealed.
    expect(seen).toEqual([{ status: 'checking', proof: null }])
  },
)
