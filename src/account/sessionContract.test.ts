// @vitest-environment happy-dom
// The session contract where deadlines, exits, preferences and peer notices
// meet after the PR #67 sync with main.
import { deferred } from '../../tests/fixtures/deferred'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { OwnSession } from '../api/individual-access/client'
import { createSession } from './session'

const minute = 60_000
const start = Date.parse('2026-12-09T12:00:00Z')
const id = '30000000-0000-4000-8000-000000000001'
const newer = '30000000-0000-4000-8000-000000000004'
const password = 'Synthetic-password-31'
const changeKey = 'pudelkowo-access-changed'
const own: OwnSession = {
  sessionInstanceId: id,
  accountId: '30000000-0000-4000-8000-000000000002',
  profileId: '30000000-0000-4000-8000-000000000003',
  trustedDevice: false,
  contextVersion: '1',
  csrfToken: 'fixture-csrf',
}
const replacement = { ...own, sessionInstanceId: newer }
const familyOwn = {
  sessionInstanceId: id,
  accountId: own.accountId,
  contextVersion: '1',
  csrfToken: 'fixture-csrf',
  trustedDevice: false,
}
const learner = { profileId: own.profileId!, alias: 'Orbita' }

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

class Unsupported {
  constructor() {
    throw new Error('BroadcastChannel is unavailable')
  }
}

const fetch = vi.fn<(request: Request) => Promise<Response>>()
const stop: Array<() => void> = []
const status = (account: { getState(): { status: string } }) =>
  account.getState().status
const noSession = () =>
  Response.json({ code: 'session_required' }, { status: 401 })
const conflict = () =>
  Response.json({ code: 'context_changed' }, { status: 409 })
function live(body: unknown, expiresAt: number | null) {
  const headers = new Headers({ Date: new Date(Date.now()).toUTCString() })
  if (expiresAt !== null)
    headers.set('Session-Expires-At', new Date(expiresAt).toISOString())
  return Response.json(body, { headers })
}
const requests = () =>
  fetch.mock.calls.map(
    ([request]) => `${request.method} ${new URL(request.url).pathname}`,
  )

// Routes requests by method and path; anything unlisted stalls forever.
function routes(table: Record<string, () => Response | Promise<Response>>) {
  fetch.mockImplementation(async (request) => {
    const route = table[`${request.method} ${new URL(request.url).pathname}`]
    return route ? route() : deferred<Response>().promise
  })
}

function started(family = false) {
  const account = createSession(family)
  stop.push(account.start())
  return account
}

async function settle() {
  for (let i = 0; i < 20; i++) await Promise.resolve()
}

function peerNotices() {
  const notices: unknown[] = []
  new Bus().addEventListener('message', (event) =>
    notices.push((event as MessageEvent).data),
  )
  return () => notices.filter((notice) => notice === 'changed').length
}

async function signedInFamily(deadline: number | null) {
  routes({
    'GET /api/v1/family-access/session': noSession,
    'GET /api/v1/access/session': noSession,
  })
  const account = started(true)
  await settle()
  routes({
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

async function openIndividual(deadline: number) {
  routes({ 'GET /api/v1/access/session': () => live(own, deadline) })
  const account = started()
  await settle()
  expect(status(account)).toBe('active')
  return account
}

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

it('never publishes a resumed picker roster that arrives after its discovery deadline', async () => {
  const account = await signedInFamily(null)
  const roster = deferred<Response>()
  routes({
    'GET /api/v1/family-access/session': () =>
      live(familyOwn, start + 2 * minute),
    'GET /api/v1/family-access/profiles': () => roster.promise,
  })
  const shown: unknown[] = []
  account.subscribe(() => {
    if (status(account) === 'active') shown.push(account.getState().family)
  })
  window.dispatchEvent(new Event('focus'))
  await settle()
  expect(status(account)).toBe('checking')
  // The wall clock passes the discovery deadline before any timer runs.
  vi.setSystemTime(start + 3 * minute)
  roster.resolve(Response.json({ profiles: [learner] }))
  await settle()
  expect(shown).toEqual([])
  expect(status(account)).not.toBe('active')
  expect(account.getState().family?.profiles ?? null).toBeNull()
})

describe('cross-tab notices', () => {
  it('rediscovers in every tab when a peer forwards a conflicted logout', async () => {
    routes({ 'GET /api/v1/access/session': () => Response.json(own) })
    const first = started()
    const second = started()
    await settle()
    const replies = [deferred<Response>(), deferred<Response>()]
    let logouts = 0
    routes({
      'GET /api/v1/access/session': () => Response.json(replacement),
      'POST /api/v1/access/session/logout': () => replies[logouts++]!.promise,
    })
    first.logout()
    await settle()
    expect(logouts).toBe(2)
    expect(status(second)).toBe('exiting')
    const before = requests().length
    replies[0]!.resolve(conflict())
    await settle()
    replies[1]!.resolve(conflict())
    await settle()
    // One passive discovery per tab after its final exit, both on the
    // replacement; every revocation addressed the old instance.
    expect(
      requests()
        .slice(before)
        .filter((request) => request === 'GET /api/v1/access/session'),
    ).toHaveLength(2)
    for (const account of [first, second]) {
      expect(status(account)).toBe('active')
      expect(account.preferenceContext()).toMatchObject({
        scope: { sessionInstanceId: newer },
      })
    }
    expect(
      fetch.mock.calls
        .filter(([request]) => request.method === 'POST')
        .map(([request]) => request.headers.get('x-session-instance')),
    ).toEqual([id, id])
  })

  it('fences a delayed login with a storage notice when BroadcastChannel is unavailable', async () => {
    vi.stubGlobal('BroadcastChannel', Unsupported)
    routes({ 'GET /api/v1/access/session': noSession })
    const account = started()
    await settle()
    const scopes: unknown[] = []
    account.subscribe(() => {
      const context = account.preferenceContext()
      if (context && context !== 'suspended')
        scopes.push(context.scope.sessionInstanceId)
    })
    const signIn = deferred<Response>()
    routes({
      'POST /api/v1/access/login': () => signIn.promise,
      'GET /api/v1/access/session': () => Response.json(replacement),
    })
    const result = account.login('learner@example.test', password, false)
    // Another tab completed its own sign-in and announced it through storage.
    window.dispatchEvent(
      Object.assign(new Event('storage'), {
        key: changeKey,
        newValue: 'peer-notice',
      }),
    )
    signIn.resolve(Response.json({ session: own }))
    expect(await result).toBe('unavailable')
    await settle()
    expect(scopes).not.toContain(id)
    expect(status(account)).toBe('active')
    expect(account.preferenceContext()).toMatchObject({
      scope: { sessionInstanceId: newer },
    })
    // This tab's own replaced cookie is announced the same way.
    expect(localStorage.getItem(changeKey)).not.toBeNull()
  })

  it('ignores unrelated storage changes and tags a channel sender as dual', async () => {
    routes({ 'GET /api/v1/access/session': noSession })
    const account = started()
    await settle()
    const before = requests().length
    for (const event of [
      { key: changeKey, newValue: null },
      { key: 'unrelated', newValue: 'value' },
    ])
      window.dispatchEvent(Object.assign(new Event('storage'), event))
    await settle()
    expect(requests()).toHaveLength(before)
    routes({
      'POST /api/v1/access/login': () => Response.json({ session: own }),
    })
    expect(await account.login('learner@example.test', password, false)).toBe(
      'success',
    )
    expect(localStorage.getItem(changeKey)).toMatch(/^dual:/)
  })

  it('announces a committed learner selection that arrives after the carried deadline', async () => {
    const account = await signedInFamily(start + 30 * minute)
    const notices = peerNotices()
    const reply = deferred<Response>()
    routes({
      'POST /api/v1/family-access/session/profile': () => reply.promise,
    })
    const selection = account.selectAlias(learner.profileId)
    vi.setSystemTime(start + 31 * minute)
    reply.resolve(
      Response.json({
        ...familyOwn,
        contextVersion: '2',
        activeProfile: learner,
      }),
    )
    expect(await selection).toBe('expired')
    expect(notices()).toBe(1)
    expect(status(account)).not.toBe('active')
  })

  it('announces an expired-on-arrival sign-in once', async () => {
    routes({ 'GET /api/v1/access/session': noSession })
    const account = started()
    await settle()
    const notices = peerNotices()
    routes({
      'POST /api/v1/access/login': () => live({ session: own }, start - minute),
    })
    expect(await account.login('learner@example.test', password, false)).toBe(
      'expired',
    )
    expect(notices()).toBe(1)
  })

  it('announces an expired-on-arrival picker confirmation once', async () => {
    routes({
      'GET /api/v1/family-access/session': () =>
        live(
          { ...familyOwn, contextVersion: '2', activeProfile: learner },
          start + 30 * minute,
        ),
    })
    const account = started(true)
    await settle()
    expect(status(account)).toBe('active')
    const notices = peerNotices()
    routes({
      'POST /api/v1/family-access/session/picker-proof': () =>
        live(
          {
            session: { ...familyOwn, contextVersion: '3' },
            managementProof: {
              proof: 'fixture-picker-2',
              scope: 'profile-picker',
              expiresAt: new Date(start + 5 * minute).toISOString(),
            },
          },
          start - minute,
        ),
    })
    expect(await account.confirmPicker(password)).toBe('expired')
    expect(notices()).toBe(1)
  })
})

describe('the preference binding', () => {
  it('refuses private preference work once the known deadline passed', async () => {
    const account = await openIndividual(start + 30 * minute)
    const context = account.preferenceContext()
    assertActive(context)
    expect(context.current()).toBe(true)
    // The clock passes the deadline before the expiry timer runs.
    vi.setSystemTime(start + 31 * minute)
    expect(context.current()).toBe(false)
    expect(status(account)).toBe('checking')
    expect(context.signal.aborted).toBe(true)
  })

  it('renews the deadline once after an acknowledged learner action', async () => {
    const account = await openIndividual(start + 30 * minute)
    const context = account.preferenceContext()
    assertActive(context)
    routes({
      'GET /api/v1/access/session': () => live(own, start + 60 * minute),
    })
    const before = requests().length
    context.acknowledged()
    await settle()
    expect(requests().slice(before)).toEqual(['GET /api/v1/access/session'])
    await vi.advanceTimersByTimeAsync(31 * minute)
    expect(status(account)).toBe('active')
    // The renewed deadline still ends the view.
    await vi.advanceTimersByTimeAsync(30 * minute)
    expect(status(account)).not.toBe('active')
  })

  it('checks a selected learner against its own deadline, not the picker deadline', async () => {
    const account = await signedInFamily(start + 30 * minute)
    // A subscriber reads the binding on every change, as the store does.
    account.subscribe(() => {
      const context = account.preferenceContext()
      if (context && context !== 'suspended') context.current()
    })
    const reply = deferred<Response>()
    routes({
      'POST /api/v1/family-access/session/profile': () => reply.promise,
    })
    // Sent just before the picker deadline, answered just after it.
    vi.setSystemTime(start + 29 * minute)
    const selection = account.selectAlias(learner.profileId)
    vi.setSystemTime(start + 31 * minute)
    reply.resolve(
      live(
        { ...familyOwn, contextVersion: '2', activeProfile: learner },
        start + 90 * minute,
      ),
    )
    expect(await selection).toBe('success')
    expect(status(account)).toBe('active')
    expect(account.getState().family?.profile).toEqual(learner)
  })
})

describe('the deadline of a picker roster', () => {
  it('never publishes an initial roster that arrives after the session deadline', async () => {
    routes({
      'GET /api/v1/family-access/session': noSession,
      'GET /api/v1/access/session': noSession,
    })
    const account = started(true)
    await settle()
    const roster = deferred<Response>()
    routes({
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
          start + 2 * minute,
        ),
      'GET /api/v1/family-access/profiles': () => roster.promise,
    })
    const shown: unknown[] = []
    account.subscribe(() => {
      const profiles = account.getState().family?.profiles
      if (profiles) shown.push(profiles)
    })
    const login = account.login('family@classroom.test', password, false)
    await settle()
    vi.setSystemTime(start + 3 * minute)
    roster.resolve(Response.json({ profiles: [learner] }))
    expect(await login).toBe('expired')
    expect(shown).toEqual([])
    expect(status(account)).not.toBe('active')
  })

  const discoveryOnly = {
    'GET /api/v1/family-access/session': noSession,
    'GET /api/v1/access/session': noSession,
  }

  it.each([
    [
      'picker confirmation',
      (account: Account) => account.confirmPicker(password),
    ],
    ['alias creation', (account: Account) => account.createAlias('Kometa')],
    [
      'learner selection',
      (account: Account) => account.selectAlias(learner.profileId),
    ],
  ])(
    'refuses %s once the deadline passed before its timer ran',
    async (_, action) => {
      const account = await signedInFamily(start + 2 * minute)
      routes(discoveryOnly)
      vi.setSystemTime(start + 3 * minute)
      const before = requests().length
      const result = action(account)
      // Concealed at once, before any request could leave.
      expect(status(account)).not.toBe('active')
      expect(await result).toBe('expired')
      await settle()
      const sent = requests().slice(before)
      expect(sent.filter((request) => request.startsWith('POST'))).toEqual([])
      expect(
        sent.filter(
          (request) => request === 'GET /api/v1/family-access/session',
        ),
      ).toHaveLength(1)
    },
  )

  it('reads no roster after a creation acknowledged past the deadline', async () => {
    const account = await signedInFamily(start + 2 * minute)
    const created = deferred<Response>()
    routes({
      ...discoveryOnly,
      'POST /api/v1/family-access/profiles': () => created.promise,
    })
    const before = requests().length
    const creating = account.createAlias('Kometa')
    vi.setSystemTime(start + 3 * minute)
    created.resolve(
      Response.json({ profileId: own.profileId, alias: 'Kometa' }),
    )
    expect(await creating).toBe('expired')
    expect(status(account)).not.toBe('active')
    await settle()
    expect(requests().slice(before)).not.toContain(
      'GET /api/v1/family-access/profiles',
    )
  })
})

type Account = ReturnType<typeof createSession>

describe('notices across transports', () => {
  it('fences a storage-only tab when the signing-in tab has a channel', async () => {
    vi.stubGlobal('BroadcastChannel', Unsupported)
    routes({ 'GET /api/v1/access/session': noSession })
    const receiver = started()
    vi.stubGlobal('BroadcastChannel', Bus)
    const sender = started()
    await settle()
    const held = deferred<Response>()
    let logins = 0
    routes({
      'POST /api/v1/access/login': () =>
        logins++ === 0 ? held.promise : Response.json({ session: replacement }),
      'GET /api/v1/access/session': () => Response.json(replacement),
    })
    const stale = receiver.login('learner@example.test', password, false)
    expect(await sender.login('learner@example.test', password, false)).toBe(
      'success',
    )
    // Storage events reach other documents only; deliver the sender's notice.
    window.dispatchEvent(
      Object.assign(new Event('storage'), {
        key: changeKey,
        newValue: localStorage.getItem(changeKey),
      }),
    )
    held.resolve(Response.json({ session: own }))
    expect(await stale).toBe('unavailable')
    await settle()
    expect(receiver.preferenceContext()).toMatchObject({
      scope: { sessionInstanceId: newer },
    })
  })

  it('revalidates a channel-capable tab once for a notice sent on both transports', async () => {
    routes({ 'GET /api/v1/access/session': () => Response.json(own) })
    const receiver = started()
    const sender = started()
    await settle()
    const before = requests().length
    sender.credentialsChanged()
    window.dispatchEvent(
      Object.assign(new Event('storage'), {
        key: changeKey,
        newValue: localStorage.getItem(changeKey),
      }),
    )
    await settle()
    // One discovery from the sender and one from the receiver.
    expect(
      requests()
        .slice(before)
        .filter((request) => request === 'GET /api/v1/access/session'),
    ).toHaveLength(2)
    expect(status(receiver)).toBe('active')
  })

  it('announces a committed selection even when an exit fences this tab', async () => {
    const account = await signedInFamily(start + 30 * minute)
    const notices = peerNotices()
    const reply = deferred<Response>()
    routes({
      'POST /api/v1/family-access/session/profile': () => reply.promise,
    })
    const selection = account.selectAlias(learner.profileId)
    // Another tab records a durable exit while the selection is in flight.
    localStorage.setItem(`pudelkowo-pending-logout:${newer}`, 'pending')
    reply.resolve(
      Response.json({
        ...familyOwn,
        contextVersion: '2',
        activeProfile: learner,
      }),
    )
    expect(await selection).toBe('changed')
    expect(status(account)).toBe('exiting')
    expect(notices()).toBe(1)
  })
})

function assertActive<T>(
  context: T | 'suspended' | null,
): asserts context is T {
  expect(context).not.toBeNull()
  expect(context).not.toBe('suspended')
}
