// @vitest-environment happy-dom
import { deferred } from '../../tests/fixtures/deferred'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { OwnSession } from '../api/individual-access/client'
import { canTrustDevice, createSession } from './session'

const accountId = '30000000-0000-4000-8000-000000000002'
const profileId = '30000000-0000-4000-8000-000000000003'
const id = '30000000-0000-4000-8000-000000000001'
const newer = '30000000-0000-4000-8000-000000000004'
const exitKey = 'pudelkowo-pending-logout'
const email = 'learner@example.test'
const password = 'Synthetic-password-31'
const own = {
  sessionInstanceId: id,
  accountId,
  profileId,
  trustedDevice: true,
  contextVersion: '1',
  csrfToken: 'fixture-csrf',
} satisfies OwnSession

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

const fetch = vi.fn<(request: Request) => Promise<Response>>()
const stop: Array<() => void> = []
const backingStorage = localStorage
const storage = {
  getItem: vi.fn((key: string) => backingStorage.getItem(key)),
  setItem: vi.fn((key: string, value: string) =>
    backingStorage.setItem(key, value),
  ),
  removeItem: vi.fn((key: string) => backingStorage.removeItem(key)),
}
function dispatch(type: string, properties: Record<string, unknown> = {}) {
  window.dispatchEvent(Object.assign(new Event(type), properties))
}
const response = (status: number, code: string) =>
  Response.json({ code }, { status })
const noSession = () => response(401, 'session_required')
const ok = () => new Response(null, { status: 204 })
const trustedInput = { isTrusted: true } as Event
const makeProof = (offset: number) => ({
  proof: 'fixture-security',
  scope: 'account-security',
  expiresAt: new Date(Date.now() + offset).toISOString(),
})

function started() {
  const account = createSession()
  stop.push(account.start())
  return account
}

async function settle() {
  for (let i = 0; i < 20; i++) await Promise.resolve()
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-09T12:00:00Z'))
  vi.stubGlobal('BroadcastChannel', Channel)
  vi.stubGlobal('fetch', fetch)
  vi.stubGlobal('localStorage', storage)
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
})

afterEach(() => {
  stop.splice(0).forEach((cleanup) => cleanup())
  backingStorage.clear()
  Object.values(storage).forEach((mock) => mock.mockReset())
  fetch.mockReset()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

it('tests whether durable storage can round trip an exit record', () => {
  expect(canTrustDevice()).toBe(true)
  expect(backingStorage.length).toBe(0)
  storage.getItem.mockReturnValueOnce(null)
  expect(canTrustDevice()).toBe(false)
  storage.setItem.mockImplementation(() => {
    throw new Error('denied')
  })
  expect(canTrustDevice()).toBe(false)
})

it('deduplicates login and ignores a late discovery from before login', async () => {
  const delayed = deferred<Response>()
  fetch.mockReturnValueOnce(delayed.promise)
  const account = started()
  const subscriber = vi.fn()
  const unsubscribe = account.subscribe(subscriber)
  const signIn = deferred<Response>()
  fetch.mockReturnValueOnce(signIn.promise)
  const result = account.login(email, password, true)
  expect(await account.login(email, password, true)).toBe('unavailable')
  signIn.resolve(Response.json({ session: own }))
  expect(await result).toBe('success')
  const login = fetch.mock.calls[1]![0]
  expect((await login.json()).trustDevice).toBe(true)
  expect(Channel.current.postMessage).toHaveBeenCalledWith('changed')
  expect(account.getState()).toMatchObject({ status: 'active', trusted: true })
  delayed.resolve(noSession())
  await settle()
  expect(account.getState().status).toBe('active')
  expect(subscriber).toHaveBeenCalled()
  unsubscribe()
})

it('fails login generically or proceeds untrusted when the probe fails at submit', async () => {
  fetch.mockResolvedValueOnce(noSession())
  const account = started()
  await settle()
  fetch.mockResolvedValueOnce(response(401, 'invalid_credentials'))
  expect(await account.login(email, password, false)).toBe('credentials')
  storage.setItem.mockImplementation(() => {
    throw new Error('denied')
  })
  fetch.mockResolvedValueOnce(
    Response.json({ session: { ...own, trustedDevice: false } }),
  )
  expect(await account.login(email, password, true)).toBe('success')
  expect((await fetch.mock.calls[2]![0].json()).trustDevice).toBe(false)
  expect(account.getState().trusted).toBe(false)
})

it('passes no authority to a profile-less session and allows its logout', async () => {
  const { profileId: _, ...withoutProfile } = own
  fetch
    .mockResolvedValueOnce(Response.json(withoutProfile))
    .mockResolvedValueOnce(ok())
  const account = started()
  await settle()
  expect(account.getState()).toMatchObject({
    status: 'active',
    hasProfile: false,
  })
  expect(await account.confirm(password)).toBe('expired')
  expect(await account.revoke(password)).toBe('proof')
  await account.activity(trustedInput)
  expect(fetch).toHaveBeenCalledTimes(1)
  account.logout()
  expect(account.getState().status).toBe('exiting')
  await settle()
  expect(account.getState().status).toBe('guest')
  expect(localStorage.getItem(exitKey)).toBeNull()
})

it('keeps unsent activity absent while offline or hidden, throttles real input and revalidates stale context', async () => {
  fetch.mockResolvedValueOnce(Response.json(own))
  const account = started()
  await settle()
  await account.activity(new Event('keydown'))
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValueOnce('hidden')
  await account.activity(trustedInput)
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValueOnce(false)
  await account.activity(trustedInput)
  expect(fetch).toHaveBeenCalledTimes(1)
  fetch.mockResolvedValueOnce(ok())
  await account.activity(trustedInput)
  vi.setSystemTime(Date.now() + 299_999)
  await account.activity(trustedInput)
  expect(fetch).toHaveBeenCalledTimes(2)
  vi.setSystemTime(Date.now() + 1)
  fetch
    .mockResolvedValueOnce(response(409, 'context_changed'))
    .mockResolvedValueOnce(noSession())
  await account.activity(trustedInput)
  await settle()
  expect(account.getState().status).toBe('guest')
  await account.activity(trustedInput)
  expect(fetch).toHaveBeenCalledTimes(4)
})

it('drops an activity response after a context transition', async () => {
  fetch.mockResolvedValueOnce(Response.json(own))
  const account = started()
  await settle()
  const signal = deferred<Response>()
  fetch.mockReturnValueOnce(signal.promise)
  const sent = account.activity(trustedInput)
  fetch.mockResolvedValueOnce(Response.json({ ...own, contextVersion: '2' }))
  await account.revalidate()
  signal.resolve(noSession())
  await sent
  expect(fetch).toHaveBeenCalledTimes(3)
  expect(account.getState().status).toBe('active')
})

it('discovery and navigation revalidate passively and conceal on BFCache restore', async () => {
  fetch.mockImplementation(async () => Response.json(own))
  const account = started()
  await settle()
  window.dispatchEvent(new Event('popstate'))
  expect(account.getState().status).toBe('checking')
  await settle()
  Channel.current.receive('changed')
  await settle()
  document.dispatchEvent(new Event('visibilitychange'))
  await settle()
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValueOnce('hidden')
  window.dispatchEvent(new Event('focus'))
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValueOnce(false)
  window.dispatchEvent(new Event('focus'))
  expect(fetch).toHaveBeenCalledTimes(4)
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValueOnce('hidden')
  await vi.advanceTimersByTimeAsync(60_000)
  expect(fetch).toHaveBeenCalledTimes(4)
  await vi.advanceTimersByTimeAsync(60_000)
  expect(fetch).toHaveBeenCalledTimes(5)
  window.dispatchEvent(new PageTransitionEvent('pagehide'))
  expect(account.getState()).toMatchObject({ status: 'checking', proof: null })
  await account.revalidate()
  window.dispatchEvent(new PageTransitionEvent('pageshow'))
  expect(fetch).toHaveBeenCalledTimes(5)
  dispatch('pageshow', { persisted: true })
  await settle()
  expect(fetch).toHaveBeenCalledTimes(6)
  expect(account.getState().status).toBe('active')
})

it('does not apply login from a concealed document', async () => {
  fetch.mockResolvedValueOnce(noSession())
  const account = started()
  await settle()
  const delayed = deferred<Response>()
  fetch.mockReturnValueOnce(delayed.promise)
  const result = account.login(email, password, false)
  await account.revalidate()
  expect(fetch).toHaveBeenCalledTimes(2)
  window.dispatchEvent(new PageTransitionEvent('pagehide'))
  delayed.resolve(Response.json({ session: own }))
  expect(await result).toBe('unavailable')
  expect(account.getState().status).toBe('checking')
})

it('expires elevated proof independently of activity and requires a fresh password', async () => {
  fetch.mockImplementation(async () => Response.json(own))
  const account = started()
  await settle()
  fetch.mockResolvedValueOnce(Response.json(makeProof(-1)))
  expect(await account.confirm(password)).toBe('proof')
  fetch.mockResolvedValueOnce(Response.json(makeProof(300_001)))
  expect(await account.confirm(password)).toBe('success')
  fetch.mockResolvedValueOnce(ok())
  expect(await account.revoke(password)).toBe('success')
  expect(Channel.current.postMessage).toHaveBeenCalledWith('changed')
  expect(account.getState().proof?.proof).toBe('fixture-security')
  await vi.advanceTimersByTimeAsync(300_000)
  expect(account.getState().proof).toBeNull()
})

it('recovers from security failures and refuses a late security result after replacement', async () => {
  fetch.mockResolvedValueOnce(Response.json(own))
  const account = started()
  await settle()
  fetch.mockResolvedValueOnce(response(401, 'invalid_credentials'))
  expect(await account.confirm(password)).toBe('credentials')
  expect(account.getState().status).toBe('active')
  fetch.mockResolvedValueOnce(Response.json(makeProof(1000)))
  await account.confirm(password)
  fetch.mockResolvedValueOnce(response(403, 'proof_required'))
  expect(await account.revoke(password)).toBe('proof')
  expect(account.getState().proof).toBeNull()
  const confirm = deferred<Response>()
  fetch.mockReturnValueOnce(confirm.promise)
  const elevation = account.confirm(password)
  fetch.mockResolvedValueOnce(Response.json({ ...own, accountId: newer }))
  await account.revalidate()
  confirm.resolve(Response.json(makeProof(1000)))
  expect(await elevation).toBe('expired')
  fetch.mockResolvedValueOnce(Response.json(makeProof(1000)))
  await account.confirm(password)
  const revoke = deferred<Response>()
  fetch.mockReturnValueOnce(revoke.promise)
  const revocation = account.revoke(password)
  fetch.mockResolvedValueOnce(
    Response.json({ ...own, accountId: newer, profileId: id }),
  )
  await account.revalidate()
  revoke.resolve(ok())
  expect(await revocation).toBe('expired')
  expect(account.getState().proof).toBeNull()
})

it('blocks login and retries durable logout without any private discovery', async () => {
  localStorage.setItem(exitKey, id)
  fetch.mockRejectedValueOnce(new Error('offline'))
  const account = started()
  expect(await account.login(email, password, false)).toBe('unavailable')
  await settle()
  expect(account.getState()).toMatchObject({
    status: 'exiting',
    exitIncomplete: true,
  })
  expect(localStorage.getItem(exitKey)).toBe(id)
  fetch.mockResolvedValueOnce(ok())
  window.dispatchEvent(new Event('online'))
  await settle()
  expect(localStorage.getItem(exitKey)).toBeNull()
  expect(account.getState()).toMatchObject({
    status: 'guest',
    exitIncomplete: false,
  })
  expect(fetch.mock.calls.map(([req]) => new URL(req.url).pathname)).toEqual([
    '/api/v1/access/session/logout',
    '/api/v1/access/session/logout',
  ])
})

it('handles ignored messages, storage races and replaced cookie logout conflict', async () => {
  localStorage.setItem(exitKey, 'bogus-value')
  const delayed = deferred<Response>()
  fetch.mockReturnValueOnce(delayed.promise)
  const account = started()
  window.dispatchEvent(new Event('popstate'))
  expect(fetch).toHaveBeenCalledTimes(1)
  Channel.current.receive({ exit: 'bogus' })
  dispatch('storage', { key: 'other', newValue: id })
  dispatch('storage', { key: exitKey })
  dispatch('storage', { key: exitKey, newValue: 'bogus' })
  localStorage.setItem(exitKey, id)
  const revocation = deferred<Response>()
  fetch.mockReturnValueOnce(revocation.promise)
  delayed.resolve(Response.json(own))
  await settle()
  expect(account.getState().status).toBe('exiting')
  Channel.current.receive({ exit: newer })
  dispatch('storage', { key: exitKey, newValue: newer })
  expect(fetch).toHaveBeenCalledTimes(2)
  fetch.mockResolvedValueOnce(response(409, 'context_changed'))
  fetch.mockResolvedValueOnce(noSession())
  // The older exit is acknowledged even though the newer one superseded it,
  // and storage cannot remove its marker.
  storage.removeItem.mockImplementation(() => {
    throw new Error('read-only')
  })
  revocation.resolve(ok())
  await settle()
  expect(account.getState().status).toBe('guest')
  // Exactly one revocation per session, then discovery of the replaced cookie.
  expect(
    fetch.mock.calls
      .slice(1)
      .map(([request]) => request.headers.get('x-session-instance')),
  ).toEqual([id, newer, null])
  expect(localStorage.getItem(exitKey)).toBe(id)
  // The surviving marker must not block the next sign-in.
  fetch.mockResolvedValueOnce(Response.json({ session: own }))
  expect(await account.login(email, password, false)).toBe('success')
})

it('finishes online logout when storage is denied or becomes unwritable', async () => {
  fetch.mockResolvedValueOnce(Response.json(own))
  const account = started()
  await settle()
  account.logout()
  await settle()
  expect(account.getState().exitIncomplete).toBe(true)
  storage.removeItem.mockImplementationOnce(() => {
    throw new Error('read-only')
  })
  fetch.mockResolvedValueOnce(ok())
  await account.revalidate()
  await settle()
  expect(account.getState()).toMatchObject({
    status: 'guest',
    exitIncomplete: false,
  })
  localStorage.removeItem(exitKey)
  storage.getItem.mockImplementation(() => {
    throw new Error('denied')
  })
  // The service issues a new instance ID for every login.
  fetch
    .mockResolvedValueOnce(Response.json({ ...own, sessionInstanceId: newer }))
    .mockResolvedValueOnce(ok())
  await account.revalidate()
  account.logout()
  await settle()
  expect(account.getState()).toMatchObject({
    status: 'guest',
    exitIncomplete: false,
  })
  account.logout()
  expect(fetch).toHaveBeenCalledTimes(5)
})

it('notifies other tabs after a credential change and discovers session expiry', async () => {
  fetch
    .mockResolvedValueOnce(Response.json(own))
    .mockResolvedValueOnce(noSession())
  const account = started()
  await settle()
  account.credentialsChanged()
  expect(Channel.current.postMessage).toHaveBeenCalledWith('changed')
  await settle()
  expect(account.getState().status).toBe('guest')
})

it('conceals the replaced account while discovery confirms a credential change', async () => {
  fetch.mockResolvedValueOnce(Response.json(own))
  const account = started()
  await settle()
  const discovery = deferred<Response>()
  fetch.mockReturnValueOnce(discovery.promise)
  account.credentialsChanged()
  expect(account.getState()).toMatchObject({
    status: 'checking',
    trusted: false,
  })
  discovery.resolve(noSession())
  await settle()
  expect(account.getState().status).toBe('guest')
})

it('discards a late login after another tab changes credentials and trusts discovery instead', async () => {
  fetch.mockResolvedValueOnce(noSession())
  const account = started()
  await settle()
  const signIn = deferred<Response>()
  fetch.mockReturnValueOnce(signIn.promise)
  const result = account.login(email, password, false)
  Channel.current.receive('changed')
  fetch.mockResolvedValueOnce(noSession())
  signIn.resolve(Response.json({ session: own }))
  expect(await result).toBe('unavailable')
  expect(Channel.current.postMessage).not.toHaveBeenCalledWith('changed')
  await settle()
  expect(account.getState().status).toBe('guest')
  expect(fetch).toHaveBeenCalledTimes(3)
})

it('checks a durable exit marker written by another tab before applying a login reply', async () => {
  fetch.mockResolvedValueOnce(noSession())
  const account = started()
  await settle()
  const signIn = deferred<Response>()
  fetch.mockReturnValueOnce(signIn.promise)
  const result = account.login(email, password, false)
  backingStorage.setItem(exitKey, newer)
  const revocation = deferred<Response>()
  fetch.mockReturnValueOnce(revocation.promise)
  signIn.resolve(Response.json({ session: own }))
  expect(await result).toBe('unavailable')
  expect(account.getState().status).toBe('exiting')
  expect(fetch.mock.calls.at(-1)![0].headers.get('x-session-instance')).toBe(
    newer,
  )
  fetch.mockResolvedValueOnce(Response.json(own))
  revocation.resolve(ok())
  await settle()
  expect(backingStorage.getItem(exitKey)).toBeNull()
  expect(account.getState()).toMatchObject({ status: 'active', trusted: true })
})

it('rediscovers a newer login once the overlapping exit of the older session is acknowledged', async () => {
  fetch.mockResolvedValueOnce(noSession())
  const account = started()
  await settle()
  const signIn = deferred<Response>()
  fetch.mockReturnValueOnce(signIn.promise)
  const result = account.login(email, password, false)
  const revocation = deferred<Response>()
  fetch.mockReturnValueOnce(revocation.promise)
  Channel.current.receive({ exit: newer })
  signIn.resolve(Response.json({ session: own }))
  expect(await result).toBe('unavailable')
  await settle()
  expect(account.getState().status).toBe('exiting')
  fetch.mockResolvedValueOnce(Response.json(own))
  revocation.resolve(ok())
  await settle()
  expect(account.getState().status).toBe('active')
  fetch.mockResolvedValueOnce(ok())
  account.logout()
  await settle()
  expect(account.getState().status).toBe('guest')
  expect(fetch).toHaveBeenCalledTimes(5)
})

it('resumes deferred discovery when a login fails after a same-tab credential change', async () => {
  fetch.mockResolvedValueOnce(noSession())
  const account = started()
  await settle()
  const signIn = deferred<Response>()
  fetch.mockReturnValueOnce(signIn.promise)
  const result = account.login(email, password, false)
  account.credentialsChanged()
  expect(account.getState().status).toBe('checking')
  fetch.mockResolvedValueOnce(noSession())
  signIn.resolve(response(401, 'invalid_credentials'))
  expect(await result).toBe('credentials')
  await settle()
  expect(account.getState().status).toBe('guest')
})

it('keeps a newer session when the service reports that a delayed exit no longer matches', async () => {
  fetch.mockResolvedValueOnce(Response.json(own))
  const account = started()
  await settle()
  fetch.mockResolvedValueOnce(response(409, 'context_changed'))
  fetch.mockResolvedValueOnce(Response.json(own))
  Channel.current.receive({ exit: newer })
  expect(account.getState().status).toBe('exiting')
  await settle()
  expect(fetch.mock.calls[1]![0].headers.get('x-session-instance')).toBe(newer)
  expect(account.getState()).toMatchObject({ status: 'active', trusted: true })
})

it('does not repeat an acknowledged exit when storage cannot remove its marker', async () => {
  backingStorage.setItem(exitKey, id)
  storage.removeItem.mockImplementation(() => {
    throw new Error('denied')
  })
  fetch.mockResolvedValueOnce(response(409, 'context_changed'))
  fetch.mockResolvedValueOnce(
    Response.json({ ...own, sessionInstanceId: newer }),
  )
  const account = started()
  await settle()
  expect(account.getState().status).toBe('active')
  expect(fetch.mock.calls.map(([req]) => new URL(req.url).pathname)).toEqual([
    '/api/v1/access/session/logout',
    '/api/v1/access/session',
  ])
})

it('allows a new sign-in after successive exits whose markers storage cannot remove', async () => {
  backingStorage.setItem(exitKey, id)
  storage.removeItem.mockImplementation(() => {
    throw new Error('denied')
  })
  fetch.mockResolvedValueOnce(response(409, 'context_changed'))
  fetch.mockResolvedValueOnce(
    Response.json({ ...own, sessionInstanceId: newer }),
  )
  const account = started()
  await settle()
  storage.setItem.mockImplementation(() => {
    throw new Error('denied')
  })
  fetch.mockResolvedValueOnce(ok())
  account.logout()
  await settle()
  expect(account.getState().status).toBe('guest')
  fetch.mockResolvedValueOnce(Response.json({ session: own }))
  expect(await account.login(email, password, false)).toBe('success')
  expect(fetch.mock.calls.at(-1)![0].url).toMatch(/\/login$/)
})

it('ignores a delayed notice for an exit this document already completed', async () => {
  fetch.mockResolvedValueOnce(Response.json(own))
  const account = started()
  await settle()
  fetch.mockResolvedValueOnce(ok())
  dispatch('storage', { key: exitKey, newValue: id })
  await settle()
  expect(account.getState().status).toBe('guest')
  fetch.mockResolvedValueOnce(
    Response.json({ ...own, sessionInstanceId: newer }),
  )
  await account.revalidate()
  expect(account.getState().status).toBe('active')
  Channel.current.receive({ exit: id })
  expect(account.getState().status).toBe('active')
  expect(fetch).toHaveBeenCalledTimes(3)
})

it('rediscovers a session announced by another tab while an older exit is pending', async () => {
  fetch.mockResolvedValueOnce(Response.json(own))
  const account = started()
  await settle()
  const revocation = deferred<Response>()
  fetch.mockReturnValueOnce(revocation.promise)
  account.logout()
  Channel.current.receive('changed')
  expect(account.getState().status).toBe('exiting')
  fetch.mockResolvedValueOnce(
    Response.json({ ...own, sessionInstanceId: newer }),
  )
  revocation.resolve(ok())
  await settle()
  expect(account.getState().status).toBe('active')
  expect(fetch).toHaveBeenCalledTimes(3)
})

it('requires a live check before a pre-hide login reply after a BFCache restore', async () => {
  fetch.mockResolvedValueOnce(noSession())
  const account = started()
  await settle()
  const signIn = deferred<Response>()
  fetch.mockReturnValueOnce(signIn.promise)
  const result = account.login(email, password, false)
  window.dispatchEvent(new PageTransitionEvent('pagehide'))
  dispatch('pageshow', { persisted: true })
  expect(account.getState().status).toBe('checking')
  fetch.mockResolvedValueOnce(noSession())
  signIn.resolve(Response.json({ session: own }))
  expect(await result).toBe('unavailable')
  expect(account.getState().status).toBe('checking')
  await settle()
  expect(account.getState().status).toBe('guest')
  expect(fetch).toHaveBeenCalledTimes(3)
})

it('discards a login reply after a same-tab credential change', async () => {
  fetch.mockResolvedValueOnce(noSession())
  const account = started()
  await settle()
  const signIn = deferred<Response>()
  fetch.mockReturnValueOnce(signIn.promise)
  const result = account.login(email, password, false)
  account.credentialsChanged()
  fetch.mockResolvedValueOnce(noSession())
  signIn.resolve(Response.json({ session: own }))
  expect(await result).toBe('unavailable')
  await settle()
  expect(account.getState().status).toBe('guest')
})

it('discards a late login after another tab exits and restores nothing before revalidation', async () => {
  fetch.mockResolvedValueOnce(noSession())
  const account = started()
  await settle()
  const signIn = deferred<Response>()
  fetch.mockReturnValueOnce(signIn.promise)
  const result = account.login(email, password, false)
  fetch.mockResolvedValueOnce(ok())
  Channel.current.receive({ exit: newer })
  await settle()
  expect(account.getState().status).toBe('guest')
  fetch.mockResolvedValueOnce(noSession())
  signIn.resolve(Response.json({ session: own }))
  expect(await result).toBe('unavailable')
  expect(account.getState().status).not.toBe('active')
  await settle()
  expect(account.getState().status).toBe('guest')
})

it.each([
  ['expired', () => noSession()],
  ['changed', () => response(409, 'context_changed')],
])(
  'conceals the private view at once when activity returns %s while rediscovery is pending',
  async (_reason, failure) => {
    fetch.mockResolvedValueOnce(Response.json(own))
    const account = started()
    await settle()
    expect(account.getState().status).toBe('active')
    fetch
      .mockResolvedValueOnce(failure())
      .mockReturnValueOnce(deferred<Response>().promise)
    await account.activity(trustedInput)
    expect(account.getState()).toMatchObject({
      status: 'checking',
      trusted: false,
    })
  },
)
