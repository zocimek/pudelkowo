// @vitest-environment happy-dom
import { deferred } from '../../tests/fixtures/deferred'
import { afterEach, assert, beforeEach, expect, it, vi } from 'vitest'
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
  get length() {
    return backingStorage.length
  },
  key: vi.fn((index: number) => backingStorage.key(index)),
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

function started(family = false) {
  const account = createSession(family)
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
  for (const mock of [
    storage.key,
    storage.getItem,
    storage.setItem,
    storage.removeItem,
  ])
    mock.mockReset()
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

it('distinguishes fragment visits from traversal and revalidates passively on resume', async () => {
  fetch.mockImplementation(async () => Response.json(own))
  history.replaceState({ otherState: 'preserved' }, '')
  const account = started()
  await settle()
  const initialEntry = history.state
  expect(initialEntry).toMatchObject({ otherState: 'preserved' })
  history.pushState(null, '', '#/exercises')
  window.dispatchEvent(new PopStateEvent('popstate'))
  expect(account.getState().status).toBe('active')
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(history.state).not.toBeNull()
  history.replaceState(initialEntry, '', '#/home')
  window.dispatchEvent(new PopStateEvent('popstate', { state: initialEntry }))
  expect(account.getState().status).toBe('checking')
  expect(account.preferenceContext()).toBe('suspended')
  await settle()
  Channel.current.receive('changed')
  expect(account.preferenceContext()).toBe('suspended')
  await settle()
  document.dispatchEvent(new Event('visibilitychange'))
  await settle()
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValueOnce('hidden')
  window.dispatchEvent(new Event('focus'))
  expect(fetch).toHaveBeenCalledTimes(4)
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValueOnce(false)
  fetch.mockRejectedValueOnce(new Error('offline'))
  window.dispatchEvent(new Event('focus'))
  expect(account.getState().status).toBe('checking')
  await settle()
  expect(account.getState().status).toBe('unavailable')
  expect(account.preferenceContext()).toBe('suspended')
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValueOnce(false)
  window.dispatchEvent(new Event('focus'))
  expect(fetch).toHaveBeenCalledTimes(5)
  window.dispatchEvent(new Event('online'))
  await settle()
  expect(fetch).toHaveBeenCalledTimes(6)
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValueOnce('hidden')
  await vi.advanceTimersByTimeAsync(60_000)
  expect(fetch).toHaveBeenCalledTimes(6)
  await vi.advanceTimersByTimeAsync(60_000)
  expect(fetch).toHaveBeenCalledTimes(7)
  window.dispatchEvent(new PageTransitionEvent('pagehide'))
  expect(account.getState()).toMatchObject({ status: 'checking', proof: null })
  expect(account.preferenceContext()).toBeNull()
  await account.revalidate()
  window.dispatchEvent(new PageTransitionEvent('pageshow'))
  expect(fetch).toHaveBeenCalledTimes(7)
  dispatch('pageshow', { persisted: true })
  await settle()
  expect(fetch).toHaveBeenCalledTimes(8)
  expect(account.getState().status).toBe('active')
})

it('revalidates history when the browser refuses to mark a fragment entry', async () => {
  fetch.mockImplementation(async () => Response.json(own))
  const account = started()
  await settle()
  vi.spyOn(history, 'replaceState').mockImplementationOnce(() => {
    throw new DOMException('Rate limit', 'SecurityError')
  })
  window.dispatchEvent(new PopStateEvent('popstate'))
  expect(account.getState().status).toBe('checking')
  await settle()
  window.dispatchEvent(new PopStateEvent('popstate'))
  expect(account.getState().status).toBe('checking')
  expect(fetch).toHaveBeenCalledTimes(3)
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
  const marker = `${exitKey}:${id}`
  fetch
    .mockResolvedValueOnce(Response.json(own))
    .mockRejectedValueOnce(new Error('offline'))
  const original = started()
  await settle()
  original.logout()
  await settle()
  expect(localStorage.getItem(marker)).toBe('pending')
  stop.pop()!()
  fetch.mockRejectedValueOnce(new Error('still offline after reload'))
  const account = started()
  expect(await account.login(email, password, false)).toBe('unavailable')
  await settle()
  expect(account.getState()).toMatchObject({
    status: 'exiting',
    exitMemoryOnly: false,
  })
  expect(localStorage.getItem(marker)).toBe('pending')
  fetch.mockResolvedValueOnce(ok())
  window.dispatchEvent(new Event('online'))
  await settle()
  expect(localStorage.getItem(marker)).toBeNull()
  expect(account.getState()).toMatchObject({
    status: 'guest',
    exitMemoryOnly: false,
  })
  expect(
    fetch.mock.calls.slice(1).map(([req]) => new URL(req.url).pathname),
  ).toEqual([
    '/api/v1/access/session/logout',
    '/api/v1/access/session/logout',
    '/api/v1/access/session/logout',
  ])
})

it('retries while the service recovers without an online or focus event', async () => {
  fetch
    .mockResolvedValueOnce(Response.json(own))
    .mockResolvedValueOnce(response(503, 'unavailable'))
    .mockRejectedValueOnce(new Error('service still unavailable'))
    .mockResolvedValueOnce(ok())
  const account = started()
  await settle()
  storage.setItem.mockImplementation(() => {
    throw new Error('denied')
  })
  account.logout()
  await settle()
  expect(account.getState().exitMemoryOnly).toBe(true)
  await vi.advanceTimersByTimeAsync(59_999)
  expect(fetch).toHaveBeenCalledTimes(2)
  await vi.advanceTimersByTimeAsync(1)
  expect(account.getState().status).toBe('exiting')
  expect(fetch).toHaveBeenCalledTimes(3)
  await vi.advanceTimersByTimeAsync(60_000)
  expect(account.getState().status).toBe('guest')
  await vi.advanceTimersByTimeAsync(60_000)
  expect(
    fetch.mock.calls
      .slice(1)
      .map(([req]) => [
        new URL(req.url).pathname,
        req.headers.get('x-session-instance'),
      ]),
  ).toEqual(Array(3).fill(['/api/v1/access/session/logout', id]))
})

it('aborts a hung logout and retries the same intent on the next timer tick', async () => {
  const marker = `${exitKey}:${id}`
  const hung = deferred<Response>()
  const retry = deferred<Response>()
  fetch
    .mockResolvedValueOnce(Response.json(own))
    .mockReturnValueOnce(hung.promise)
    .mockReturnValueOnce(retry.promise)
  const account = started()
  await settle()
  account.logout()
  const firstRequest = fetch.mock.calls[1]![0]

  await vi.advanceTimersByTimeAsync(29_999)
  expect(firstRequest.signal.aborted).toBe(false)
  expect(fetch).toHaveBeenCalledTimes(2)
  await vi.advanceTimersByTimeAsync(1)
  expect(firstRequest.signal.aborted).toBe(true)
  expect(account.getState().status).toBe('exiting')
  expect(localStorage.getItem(marker)).toBe('pending')

  await vi.advanceTimersByTimeAsync(30_000)
  expect(fetch).toHaveBeenCalledTimes(3)
  const retryRequest = fetch.mock.calls[2]![0]
  for (const request of [firstRequest, retryRequest]) {
    expect(new URL(request.url).pathname).toBe('/api/v1/access/session/logout')
    expect(request.headers.get('x-session-instance')).toBe(id)
  }
  // Simulate a transport that delivers the response despite cancellation.
  hung.resolve(ok())
  await settle()
  expect(account.getState().status).toBe('exiting')
  expect(localStorage.getItem(marker)).toBe('pending')
  expect(Channel.current.postMessage).not.toHaveBeenCalledWith({ exited: id })

  retry.resolve(ok())
  await settle()
  expect(account.getState().status).toBe('guest')
  expect(localStorage.getItem(marker)).toBeNull()
  await vi.advanceTimersByTimeAsync(60_000)
  expect(retryRequest.signal.aborted).toBe(false)
  expect(fetch).toHaveBeenCalledTimes(3)
})

it('upgrades a peer intent when a later storage notice confirms persistence', async () => {
  const marker = `${exitKey}:${id}`
  const revocation = deferred<Response>()
  fetch
    .mockResolvedValueOnce(Response.json(own))
    .mockReturnValueOnce(revocation.promise)
  const account = started()
  await settle()

  Channel.current.receive({ exit: id })
  expect(account.getState()).toMatchObject({
    status: 'exiting',
    exitMemoryOnly: true,
  })
  localStorage.setItem(marker, 'pending')
  dispatch('storage', { key: marker, newValue: 'pending' })
  expect(account.getState()).toMatchObject({
    status: 'exiting',
    exitMemoryOnly: false,
  })
  expect(fetch).toHaveBeenCalledTimes(2)
  await account.revalidate()
  expect(fetch).toHaveBeenCalledTimes(2)
  revocation.resolve(ok())
  await settle()
  expect(account.getState().status).toBe('guest')
})

it('handles ignored messages, storage races and replaced cookie logout conflict', async () => {
  localStorage.setItem(exitKey, 'bogus-value')
  const delayed = deferred<Response>()
  fetch.mockReturnValueOnce(delayed.promise)
  const account = started()
  window.dispatchEvent(new PopStateEvent('popstate', { state: history.state }))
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
  dispatch('storage', { key: exitKey, newValue: id })
  const nextExit = deferred<Response>()
  fetch.mockReturnValueOnce(nextExit.promise)
  localStorage.setItem(`${exitKey}:${newer}`, 'pending')
  dispatch('storage', { key: `${exitKey}:${newer}`, newValue: 'pending' })
  Channel.current.receive({ exit: newer })
  expect(fetch).toHaveBeenCalledTimes(3)
  revocation.resolve(response(409, 'context_changed'))
  await settle()
  expect(account.getState().status).toBe('exiting')
  expect(localStorage.getItem(exitKey)).toBeNull()
  expect(localStorage.getItem(`${exitKey}:${newer}`)).toBe('pending')
  expect(fetch.mock.calls.at(-1)![0].headers.get('x-session-instance')).toBe(
    newer,
  )
  // The conflict reported a replaced cookie: once every exit ends, one
  // discovery shows whichever session the service has.
  fetch.mockResolvedValueOnce(noSession())
  nextExit.resolve(ok())
  await settle()
  expect(account.getState().status).toBe('guest')
  expect(fetch).toHaveBeenCalledTimes(4)
  expect(new URL(fetch.mock.calls.at(-1)![0].url).pathname).toBe(
    '/api/v1/access/session',
  )
  expect(localStorage.getItem(`${exitKey}:${newer}`)).toBe(null)
})

it('remembers a confirmed exit when storage becomes read-only', async () => {
  fetch.mockResolvedValueOnce(Response.json(own)).mockResolvedValueOnce(ok())
  const account = started()
  await settle()
  storage.removeItem.mockImplementation(() => {
    throw new Error('read-only')
  })
  account.logout()
  await settle()
  expect(localStorage.getItem(`${exitKey}:${id}`)).toBe('pending')
  fetch.mockResolvedValueOnce(Response.json(own))
  await account.revalidate()
  expect(account.getState()).toMatchObject({
    status: 'guest',
    exitMemoryOnly: false,
  })
  account.logout()
  expect(fetch).toHaveBeenCalledTimes(3)
})

it.each(['denied', 'silently unavailable'])(
  'retains memory-only exit when storage is %s',
  async (failure) => {
    fetch.mockResolvedValueOnce(Response.json(own))
    const account = started()
    await settle()
    storage.setItem.mockImplementation(() => {
      if (failure === 'denied') throw new Error('denied')
    })
    if (failure === 'denied')
      storage.getItem.mockImplementation(() => {
        throw new Error('denied')
      })
    fetch.mockRejectedValueOnce(new Error('offline'))
    account.logout()
    expect(account.getState()).toMatchObject({
      status: 'exiting',
      exitMemoryOnly: true,
      exitTrustedDevice: true,
      proof: null,
    })
    expect(Channel.current.postMessage).toHaveBeenCalledWith({
      exit: id,
      trustedDevice: true,
    })
    await settle()
    fetch.mockRejectedValueOnce(new Error('still offline'))
    expect(await account.login(email, password, false)).toBe('unavailable')
    await settle()
    window.dispatchEvent(new PageTransitionEvent('pagehide'))
    fetch.mockResolvedValueOnce(ok())
    dispatch('pageshow', { persisted: true })
    await settle()
    expect(account.getState()).toMatchObject({
      status: 'guest',
      exitMemoryOnly: false,
    })
    expect(
      fetch.mock.calls
        .slice(1)
        .every(([req]) => req.headers.get('x-session-instance') === id),
    ).toBe(true)
  },
)

it('learns the mode from a peer when no matching session or storage is visible', async () => {
  fetch.mockResolvedValueOnce(noSession())
  const account = started()
  await settle()
  const revocation = deferred<Response>()
  fetch.mockReturnValueOnce(revocation.promise)
  Channel.current.receive({ exit: id, trustedDevice: 'invalid' })
  expect(account.getState().exitTrustedDevice).toBeNull()
  Channel.current.receive({ exit: id, trustedDevice: false })
  expect(account.getState()).toMatchObject({
    status: 'exiting',
    exitMemoryOnly: true,
    exitTrustedDevice: false,
  })
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  revocation.resolve(response(503, 'unavailable'))
  await vi.advanceTimersByTimeAsync(60_000)
  expect(fetch).toHaveBeenCalledTimes(2)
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

it('keeps a pending exit on screen when credentials change before it is acknowledged', async () => {
  fetch.mockResolvedValueOnce(Response.json(own))
  const account = started()
  await settle()
  const revocation = deferred<Response>()
  fetch.mockReturnValueOnce(revocation.promise)
  account.logout()
  account.credentialsChanged()
  expect(account.getState()).toMatchObject({
    status: 'exiting',
    hasProfile: false,
  })
  expect(Channel.current.postMessage).toHaveBeenCalledWith('changed')
  revocation.resolve(ok())
  await settle()
  expect(account.getState().status).toBe('guest')
})

it('records independent logout intents without overwriting another session', async () => {
  fetch.mockResolvedValueOnce(Response.json(own))
  const account = started()
  await settle()
  localStorage.setItem(`${exitKey}:${newer}`, 'pending')
  fetch.mockRejectedValue(new Error('offline'))
  account.logout()
  expect(localStorage.getItem(`${exitKey}:${id}`)).toBe('pending')
  expect(localStorage.getItem(`${exitKey}:${newer}`)).toBe('pending')
  await settle()
})

it.each(['focus', 'online'])(
  'conceals an active session immediately on %s',
  async (event) => {
    fetch.mockResolvedValueOnce(Response.json(own))
    const account = started()
    await settle()
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    fetch.mockRejectedValueOnce(new Error('offline'))
    dispatch(event)
    expect(account.getState().status).toBe('checking')
    await settle()
    expect(account.getState().status).toBe('unavailable')
  },
)

it.each(['focus', 'online'])(
  'keeps guest access available during %s discovery and retires it on sign-in',
  async (event) => {
    fetch.mockResolvedValueOnce(noSession())
    const account = started()
    await settle()

    const discovery = deferred<Response>()
    const reply = deferred<Response>()
    fetch
      .mockReturnValueOnce(discovery.promise)
      .mockReturnValueOnce(reply.promise)
    dispatch(event)
    expect(account.getState().status).toBe('guest')

    const login = account.login(email, password, false)
    document.dispatchEvent(new Event('visibilitychange'))
    expect(account.getState().status).toBe('guest')
    expect(
      fetch.mock.calls.slice(1).map(([request]) => request.method),
    ).toEqual(['GET', 'POST'])
    discovery.resolve(response(503, 'unavailable'))
    await settle()
    expect(account.getState().status).toBe('guest')
    reply.resolve(Response.json({ session: own }))
    expect(await login).toBe('success')
    expect(account.getState().status).toBe('active')
  },
)

it.each([
  ['no session', noSession, 'guest'],
  ['unavailable', () => response(503, 'unavailable'), 'guest'],
  ['live session', () => Response.json(own), 'active'],
] as const)(
  'handles %s after passive guest visibility discovery',
  async (_, result, status) => {
    fetch.mockResolvedValueOnce(noSession())
    const account = started()
    await settle()

    const discovery = deferred<Response>()
    fetch.mockReturnValueOnce(discovery.promise)
    document.dispatchEvent(new Event('visibilitychange'))
    expect(account.getState().status).toBe('guest')
    discovery.resolve(result())
    await settle()
    expect(account.getState().status).toBe(status)
  },
)

it('retries a stored exit before discovering a session on guest reconnect', async () => {
  fetch.mockResolvedValueOnce(noSession())
  const account = started()
  await settle()
  localStorage.setItem(`${exitKey}:${id}`, 'pending')

  const revocation = deferred<Response>()
  fetch.mockReturnValueOnce(revocation.promise)
  dispatch('online')
  expect(account.getState().status).toBe('exiting')
  expect(await account.login(email, password, false)).toBe('unavailable')
  expect(fetch).toHaveBeenCalledTimes(2)
  const retry = fetch.mock.calls[1]![0]
  expect(new URL(retry.url).pathname).toBe('/api/v1/access/session/logout')
  expect(retry.headers.get('x-session-instance')).toBe(id)

  revocation.resolve(ok())
  await settle()
  expect(account.getState().status).toBe('guest')
  expect(localStorage.getItem(`${exitKey}:${id}`)).toBeNull()
})

it('retries only the pending exit on offline focus and keeps sign-in blocked', async () => {
  fetch.mockResolvedValueOnce(Response.json(own))
  const account = started()
  await settle()
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  fetch.mockRejectedValueOnce(new Error('offline'))
  account.logout()
  await settle()

  const revocation = deferred<Response>()
  fetch.mockReturnValueOnce(revocation.promise)
  dispatch('focus')
  document.dispatchEvent(new Event('visibilitychange'))
  expect(await account.login(email, password, false)).toBe('unavailable')
  expect(account.getState().status).toBe('exiting')
  expect(localStorage.getItem(`${exitKey}:${id}`)).toBe('pending')
  expect(fetch).toHaveBeenCalledTimes(3)
  const retry = fetch.mock.calls[2]![0]
  expect(new URL(retry.url).pathname).toBe('/api/v1/access/session/logout')
  expect(retry.headers.get('x-session-instance')).toBe(id)

  revocation.resolve(ok())
  await settle()
  expect(account.getState().status).toBe('guest')
  expect(localStorage.getItem(`${exitKey}:${id}`)).toBeNull()
})

it('uses storage notices when BroadcastChannel is unavailable and ignores malformed records', async () => {
  vi.stubGlobal('BroadcastChannel', undefined)
  localStorage.setItem('pudelkowo-language', 'en')
  localStorage.setItem(`${exitKey}:bad-id`, 'pending')
  localStorage.setItem(`${exitKey}:${newer}`, 'invalid')
  fetch.mockResolvedValueOnce(Response.json(own))
  const account = started()
  await settle()
  const marker = `${exitKey}:${id}`
  localStorage.setItem(marker, 'pending')
  fetch.mockResolvedValueOnce(ok())
  dispatch('storage', { key: marker, newValue: 'pending' })
  expect(account.getState().status).toBe('exiting')
  await settle()
  expect(account.getState().status).toBe('guest')
  expect(localStorage.getItem('pudelkowo-language')).toBe('en')
  expect(fetch).toHaveBeenCalledTimes(2)
})

it.each([204, 409])(
  'ignores a delayed logout %s from A after a peer confirms A and B signs in',
  async (status) => {
    const b = { ...own, sessionInstanceId: newer }
    fetch.mockImplementation(async () => Response.json(own))
    const first = started()
    const firstChannel = Channel.current
    const second = started()
    const secondChannel = Channel.current
    await settle()

    const lateA = deferred<Response>()
    fetch.mockReturnValueOnce(lateA.promise).mockResolvedValueOnce(ok())
    first.logout()
    secondChannel.receive(firstChannel.postMessage.mock.lastCall![0])
    expect(second.getState()).toMatchObject({
      status: 'exiting',
      exitMemoryOnly: false,
    })
    expect(
      fetch.mock.calls
        .slice(2)
        .map(([req]) => req.headers.get('x-session-instance')),
    ).toEqual([id, id])
    await settle()
    fetch.mockResolvedValueOnce(noSession())
    firstChannel.receive('changed')
    firstChannel.receive(secondChannel.postMessage.mock.lastCall![0])
    await settle()
    expect(first.getState().status).toBe('guest')

    fetch.mockResolvedValueOnce(Response.json({ session: b }))
    expect(await first.login(email, password, false)).toBe('success')
    const before = fetch.mock.calls.length
    firstChannel.receive({ exit: id })
    lateA.resolve(status === 204 ? ok() : response(409, 'context_changed'))
    firstChannel.receive({ exited: id })
    await settle()
    expect(fetch).toHaveBeenCalledTimes(before)
    expect(first.getState().status).toBe('active')
    fetch.mockResolvedValueOnce(Response.json(makeProof(1000)))
    expect(await first.confirm(password)).toBe('success')
    expect(fetch.mock.calls.at(-1)![0].headers.get('x-session-instance')).toBe(
      newer,
    )
  },
)

it('fences a login reply if another tab begins exit while login is in flight', async () => {
  fetch.mockResolvedValueOnce(noSession())
  const account = started()
  await settle()
  const signIn = deferred<Response>()
  const exit = deferred<Response>()
  fetch.mockReturnValueOnce(signIn.promise).mockReturnValueOnce(exit.promise)
  const result = account.login(email, password, false)
  Channel.current.receive({ exit: id })
  expect(account.getState()).toMatchObject({
    status: 'exiting',
    exitMemoryOnly: true,
  })
  signIn.resolve(
    Response.json({ session: { ...own, sessionInstanceId: newer } }),
  )
  expect(await result).toBe('unavailable')
  expect(account.getState().status).toBe('exiting')
  fetch.mockResolvedValueOnce(
    Response.json({ ...own, sessionInstanceId: newer }),
  )
  exit.resolve(ok())
  await settle()
  expect(account.getState().status).toBe('active')
})

it('fences discovery of A when its peer acknowledgement arrives before its intent', async () => {
  const reading = deferred<Response>()
  fetch.mockReturnValueOnce(reading.promise)
  const account = started()
  Channel.current.receive({ exited: id })
  reading.resolve(Response.json(own))
  await settle()
  expect(account.getState().status).toBe('guest')

  const b = { ...own, sessionInstanceId: newer }
  fetch.mockResolvedValueOnce(Response.json(b))
  await account.revalidate()
  expect(account.getState().status).toBe('active')
  Channel.current.receive({ exited: newer })
  expect(account.getState().status).toBe('guest')
  expect(fetch).toHaveBeenCalledTimes(2)
})

it('finds a new durable exit before releasing the sign-in barrier after an acknowledgement', async () => {
  localStorage.setItem(`${exitKey}:${id}`, 'pending')
  const first = deferred<Response>()
  const second = deferred<Response>()
  fetch.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
  const account = started()
  localStorage.setItem(`${exitKey}:${newer}`, 'pending')
  first.resolve(ok())
  await settle()
  expect(account.getState().status).toBe('exiting')
  expect(await account.login(email, password, false)).toBe('unavailable')
  expect(fetch.mock.calls.at(-1)![0].headers.get('x-session-instance')).toBe(
    newer,
  )
  second.resolve(ok())
  await settle()
  expect(account.getState().status).toBe('guest')
})

it('revalidates instead of trusting a login response from before page restoration', async () => {
  fetch.mockResolvedValueOnce(noSession())
  const account = started()
  await settle()
  const entered = deferred<Response>()
  fetch.mockReturnValueOnce(entered.promise)
  const result = account.login(email, password, false)
  dispatch('pagehide')
  expect(await account.login(email, password, false)).toBe('unavailable')
  dispatch('pageshow', { persisted: true })
  expect(account.getState().status).toBe('checking')
  fetch.mockResolvedValueOnce(noSession())
  entered.resolve(Response.json({ session: own }))
  expect(await result).toBe('unavailable')
  await settle()
  expect(account.getState().status).toBe('guest')
})

const { profileId: _, ...unselected } = own
const orbit = { profileId, alias: 'Synthetic Orbit' }
const comet = { profileId: newer, alias: 'Synthetic Comet' }
const learner = { ...unselected, contextVersion: '2', activeProfile: orbit }
const familyEmail = 'family@example.test'

function pickerResponse(session = unselected, expiresIn = 300_000) {
  return Response.json({
    session,
    managementProof: {
      scope: 'profile-picker',
      proof: 'synthetic-picker',
      expiresAt: new Date(Date.now() + expiresIn).toISOString(),
    },
  })
}

async function familyLoginResponse(expiresIn = 300_000) {
  return Response.json({
    accountKind: 'family',
    ...(await pickerResponse(unselected, expiresIn).json()),
  })
}

function roster(profiles = [orbit]) {
  return Response.json({ profiles })
}

async function startFamily(discover = unselected) {
  fetch.mockResolvedValueOnce(Response.json(discover))
  const account = started(true)
  await settle()
  return account
}

async function openFamily(initialProfiles = [orbit]) {
  const account = await startFamily()
  fetch
    .mockResolvedValueOnce(pickerResponse())
    .mockResolvedValueOnce(roster(initialProfiles))
  expect(await account.confirmPicker(password)).toBe('success')
  return account
}

const sentPaths = () => fetch.mock.calls.map(([r]) => new URL(r.url).pathname)
const familyPath = '/api/v1/family-access/'
const individualPath = '/api/v1/access/'

it('discovers the family first and falls back after explicit absence only', async () => {
  fetch
    .mockResolvedValueOnce(noSession())
    .mockResolvedValueOnce(Response.json(own))
  const account = started(true)
  await settle()
  expect(sentPaths()).toEqual([
    familyPath + 'session',
    individualPath + 'session',
  ])
  expect(account.getState()).toMatchObject({ status: 'active', family: null })
})

it.each([
  () => response(403, 'family_not_authorized'),
  () => response(404, 'enrollment_closed'),
  () => response(401, 'invalid_credentials'),
  () =>
    Response.json({ code: 'session_required', extra: true }, { status: 401 }),
  () => new Response('broken', { status: 401 }),
  () => Response.json({ csrfToken: 'partial' }),
])(
  'leaves family discovery closed without falling back on failed probe %#',
  async (failure) => {
    fetch.mockResolvedValueOnce(failure())
    const account = started(true)
    await settle()
    expect(sentPaths()).toEqual([familyPath + 'session'])
    expect(account.getState()).toMatchObject({
      status: 'unavailable',
      family: null,
    })
    expect(await account.confirmPicker(password)).toBe('expired')
  },
)

it('checks pending exit again between probes', async () => {
  const pending = deferred<Response>()
  fetch.mockReturnValueOnce(pending.promise)
  const account = started(true)
  backingStorage.setItem(exitKey, own.sessionInstanceId)
  fetch.mockResolvedValueOnce(ok())
  pending.resolve(noSession())
  await settle()
  expect(sentPaths()).toEqual([
    familyPath + 'session',
    individualPath + 'session/logout',
  ])
  expect(account.getState().status).toBe('guest')
})

it('checks the same generation across both probes', async () => {
  const old = deferred<Response>()
  const fallback = deferred<Response>()
  fetch.mockReturnValueOnce(old.promise)
  const account = started(true)
  fetch.mockResolvedValueOnce(noSession()).mockReturnValueOnce(fallback.promise)
  const read = account.revalidate()
  await settle()
  expect(sentPaths()).toEqual([
    familyPath + 'session',
    familyPath + 'session',
    individualPath + 'session',
  ])
  fetch.mockResolvedValueOnce(Response.json(learner))
  await account.revalidate()
  old.resolve(noSession())
  fallback.resolve(Response.json(own))
  await read
  expect(fetch).toHaveBeenCalledTimes(4)
  expect(account.getState().family).toMatchObject({
    profile: orbit,
    profiles: null,
  })
})

it('does not use a successful login reply retired by a different tab', async () => {
  const account = await startFamily()
  const pending = deferred<Response>()
  fetch.mockReturnValueOnce(pending.promise)
  const login = account.login(familyEmail, password, false)
  Channel.current.receive('changed')
  fetch.mockResolvedValueOnce(Response.json(learner))
  pending.resolve(await familyLoginResponse())
  expect(await login).toBe('unavailable')
  await settle()
  expect(sentPaths()).toEqual([
    familyPath + 'session',
    familyPath + 'login',
    familyPath + 'session',
  ])
  expect(account.getState().family).toMatchObject({
    profile: orbit,
    profiles: null,
  })
})

it('accepts a picker when the device is ahead of the service and honors a subsequent server denial', async () => {
  fetch.mockResolvedValueOnce(noSession()).mockResolvedValueOnce(noSession())
  const account = started(true)
  await settle()
  fetch
    .mockResolvedValueOnce(await familyLoginResponse(-600_000))
    .mockResolvedValueOnce(roster())
  expect(await account.login(familyEmail, password, false)).toBe('success')
  expect(account.getState().family?.profiles).toEqual([orbit])
  expect(sentPaths()).toEqual([
    familyPath + 'session',
    individualPath + 'session',
    familyPath + 'login',
    familyPath + 'profiles',
  ])
  expect(await fetch.mock.calls[2]![0].json()).toEqual({
    email: familyEmail,
    password,
    trustDevice: false,
  })
  fetch.mockResolvedValueOnce(response(403, 'proof_required'))
  expect(await account.createAlias('Luna')).toBe('proof')
  expect(account.getState().family).toMatchObject({
    notice: 'proof',
    profiles: null,
  })
  expect(await account.selectAlias(orbit.profileId)).toBe('proof')
})

it.each(['focus', 'visibilitychange', 'popstate'])(
  'conceals family data immediately on %s and restores only the authorized learner',
  async (event) => {
    const account = await startFamily(learner)
    const reply = deferred<Response>()
    fetch.mockReturnValueOnce(reply.promise)
    const target = event === 'visibilitychange' ? document : window
    target.dispatchEvent(
      event === 'popstate'
        ? new PopStateEvent(event, { state: history.state })
        : new Event(event),
    )
    expect(account.getState().status).toBe('checking')
    await account.activity(trustedInput)
    reply.resolve(
      Response.json({ ...learner, contextVersion: '4', activeProfile: comet }),
    )
    await settle()
    expect(account.getState()).toMatchObject({
      status: 'active',
      family: { profile: comet, profiles: null },
    })
  },
)

it('waits for an in-flight creation before checking the cookie and picker authority', async () => {
  const account = await openFamily()
  const creation = deferred<Response>()
  const discovery = deferred<Response>()
  fetch
    .mockReturnValueOnce(creation.promise)
    .mockResolvedValueOnce(roster([orbit, comet]))
    .mockReturnValueOnce(discovery.promise)
    .mockResolvedValueOnce(roster([orbit, comet]))
  const write = account.createAlias(comet.alias)
  dispatch('focus')
  expect(account.getState().status).toBe('checking')
  expect(await account.createAlias('Another alias')).toBe('proof')
  expect(await account.selectAlias(orbit.profileId)).toBe('proof')
  expect(sentPaths().at(-1)).toBe(familyPath + 'profiles')

  creation.resolve(Response.json(comet))
  expect(await write).toBe('success')
  await settle()
  expect(account.getState().status).toBe('checking')
  expect(sentPaths().at(-1)).toBe(familyPath + 'session')
  discovery.resolve(Response.json(unselected))
  await settle()
  expect(account.getState()).toMatchObject({
    status: 'active',
    family: { profiles: [orbit, comet] },
  })
  expect(fetch.mock.calls.at(-1)![0].headers.get('learner-activity')).toBeNull()
})

it('keeps a just-selected learner concealed until the queued discovery finishes', async () => {
  const account = await openFamily()
  const selection = deferred<Response>()
  const discovery = deferred<Response>()
  fetch
    .mockReturnValueOnce(selection.promise)
    .mockReturnValueOnce(discovery.promise)
  const selecting = account.selectAlias(orbit.profileId)
  dispatch('focus')
  selection.resolve(Response.json(learner))
  expect(await selecting).toBe('success')
  expect(account.getState().status).toBe('checking')
  discovery.resolve(Response.json(learner))
  await settle()
  expect(account.getState()).toMatchObject({
    status: 'active',
    family: { profile: orbit, profiles: null },
  })
})

it('uses the recovery lookup for an ambiguous confirmation while concealed', async () => {
  const account = await startFamily(learner)
  const confirmation = deferred<Response>()
  fetch
    .mockReturnValueOnce(confirmation.promise)
    .mockResolvedValueOnce(Response.json(learner))
  const confirming = account.confirmPicker(password)
  dispatch('focus')
  confirmation.resolve(response(503, 'unavailable'))
  expect(await confirming).toBe('unavailable')
  await settle()
  expect(account.getState().status).toBe('active')
  expect(sentPaths()).toEqual([
    familyPath + 'session',
    familyPath + 'session/picker-proof',
    familyPath + 'session',
  ])
})

it.each([
  [403, 'proof_required'],
  [409, 'context_changed'],
])(
  'retires concealed picker authority when the server responds %s',
  async (status, code) => {
    const account = await openFamily()
    fetch
      .mockResolvedValueOnce(Response.json(unselected))
      .mockResolvedValueOnce(response(status, code))
      .mockResolvedValueOnce(Response.json(learner))
    dispatch('focus')
    await settle()
    expect(account.getState()).toMatchObject({
      status: 'active',
      family: {
        profiles: null,
        profile: status === 409 ? orbit : undefined,
        notice: status === 409 ? null : 'proof',
      },
    })
    expect(await account.selectAlias(orbit.profileId)).toBe('proof')
  },
)

it.each(['exit', 'changed'])(
  'ignores a pending roster on %s',
  async (retirement) => {
    const account = await openFamily()
    const listing = deferred<Response>()
    fetch
      .mockResolvedValueOnce(Response.json(unselected))
      .mockReturnValueOnce(listing.promise)
    window.dispatchEvent(
      new PopStateEvent('popstate', { state: history.state }),
    )
    await settle()
    expect(account.getState().status).toBe('checking')
    if (retirement === 'exit') {
      backingStorage.setItem(exitKey, unselected.sessionInstanceId)
      fetch.mockResolvedValueOnce(ok())
    } else {
      fetch.mockResolvedValueOnce(Response.json(learner))
      Channel.current.receive('changed')
    }
    listing.resolve(roster([comet]))
    await settle()
    expect(account.getState()).toMatchObject(
      retirement === 'exit'
        ? { status: 'guest', family: null }
        : { status: 'active', family: { profile: orbit, profiles: null } },
    )
  },
)

it('retains the selected learner after denied confirmation or throttling', async () => {
  const account = await startFamily(learner)
  fetch
    .mockResolvedValueOnce(response(401, 'invalid_credentials'))
    .mockResolvedValueOnce(response(429, 'throttled'))
  expect(await account.confirmPicker(password)).toBe('credentials')
  expect(await account.confirmPicker(password)).toBe('throttled')
  expect(account.getState().family).toMatchObject({
    profile: orbit,
    profiles: null,
  })
  expect(fetch.mock.calls[1]![0].headers.get('x-context-version')).toBe('2')
  expect(await fetch.mock.calls[1]![0].json()).toEqual({
    currentPassword: password,
  })
})

it.each([
  { ...unselected, sessionInstanceId: newer, contextVersion: '3' },
  { ...unselected, accountId: newer, contextVersion: '3' },
  { ...unselected, contextVersion: '2' },
])(
  'requires confirmation to return the same account, instance and expected next version %#',
  async (wrongBinding) => {
    const account = await startFamily(learner)
    fetch
      .mockResolvedValueOnce(pickerResponse(wrongBinding))
      .mockResolvedValueOnce(Response.json(learner))
    expect(await account.confirmPicker(password)).toBe('unavailable')
    await settle()
    expect(account.getState().family).toMatchObject({
      profile: orbit,
      profiles: null,
    })
    expect(sentPaths()).not.toContain(familyPath + 'profiles')
  },
)

it('requires fresh proof after a same-version replacement in another tab during a list', async () => {
  const account = await startFamily()
  const pending = deferred<Response>()
  fetch
    .mockResolvedValueOnce(pickerResponse())
    .mockReturnValueOnce(pending.promise)
  const confirm = account.confirmPicker(password)
  await settle()
  expect(account.getState().family?.loading).toBe(true)
  expect(await account.confirmPicker(password)).toBe('unavailable')
  expect(await account.confirm(password)).toBe('unavailable')
  await account.revalidate()
  expect(fetch).toHaveBeenCalledTimes(3)
  fetch.mockResolvedValueOnce(Response.json(unselected))
  Channel.current.receive('changed')
  await settle()
  pending.resolve(roster([comet]))
  expect(await confirm).toBe('changed')
  expect(account.getState().family).toMatchObject({
    profiles: null,
    loading: false,
  })
})

it('discards a pending confirmation after hiding and restores only the authorized learner', async () => {
  const account = await startFamily(learner)
  const waiting = deferred<Response>()
  fetch.mockReturnValueOnce(waiting.promise)
  const confirming = account.confirmPicker(password)
  window.dispatchEvent(new PageTransitionEvent('pagehide'))
  fetch.mockResolvedValueOnce(Response.json(learner))
  dispatch('pageshow', { persisted: true })
  waiting.resolve(pickerResponse({ ...unselected, contextVersion: '3' }))
  expect(await confirming).toBe('changed')
  await settle()
  expect(account.getState().family).toMatchObject({
    profile: orbit,
    profiles: null,
  })
})

it('reuses the creation key without an activity marker after mismatched proof and lost acknowledgement', async () => {
  const account = await openFamily([])
  expect(await account.createAlias('\u200d')).toBe('unavailable')
  fetch.mockRejectedValueOnce(new Error('lost acknowledgement'))
  expect(await account.createAlias('  ' + orbit.alias)).toBe('unavailable')
  const first = fetch.mock.calls.at(-1)![0]
  expect(first.headers.get('learner-activity')).toBe('interactive')
  const creationKey = first.headers.get('idempotency-key')
  expect(creationKey).toMatch(/^[a-f0-9-]{36}$/)
  expect(await first.json()).toEqual({ alias: orbit.alias })
  fetch.mockResolvedValueOnce(response(403, 'proof_required'))
  expect(await account.createAlias(orbit.alias)).toBe('proof')
  expect(account.getState().family).toMatchObject({
    notice: 'proof',
    profiles: null,
  })
  fetch
    .mockResolvedValueOnce(pickerResponse())
    .mockResolvedValueOnce(roster([orbit]))
  expect(await account.confirmPicker(password)).toBe('success')
  fetch
    .mockResolvedValueOnce(Response.json(orbit))
    .mockResolvedValueOnce(roster([comet, orbit]))
  expect(await account.createAlias(orbit.alias)).toBe('success')
  const replay = fetch.mock.calls.at(-2)![0]
  expect(replay.headers.get('idempotency-key')).toBe(creationKey)
  expect(replay.headers.get('learner-activity')).toBeNull()
  expect(account.getState().family).toMatchObject({
    profiles: [comet, orbit],
    profile: undefined,
  })
})

it('requires a new proof when the roster request is refused', async () => {
  const account = await startFamily()
  fetch
    .mockResolvedValueOnce(pickerResponse())
    .mockResolvedValueOnce(response(403, 'proof_required'))
  expect(await account.confirmPicker(password)).toBe('proof')
  expect(account.getState().family).toMatchObject({
    notice: 'proof',
    profiles: null,
    loading: false,
  })
})

it('ignores a create acknowledgement when its picker expires', async () => {
  const account = await openFamily()
  const delayed = deferred<Response>()
  fetch.mockReturnValueOnce(delayed.promise)
  const creating = account.createAlias(comet.alias)
  expect(await account.createAlias('Another synthetic alias')).toBe(
    'unavailable',
  )
  expect(await account.selectAlias(orbit.profileId)).toBe('unavailable')
  fetch.mockImplementation(async () => Response.json(unselected))
  vi.setSystemTime(Date.now() - 3_600_000)
  await vi.advanceTimersByTimeAsync(299_999)
  expect(account.getState().family?.profiles).toEqual([orbit])
  await vi.advanceTimersByTimeAsync(1)
  delayed.resolve(Response.json(comet))
  expect(await creating).toBe('changed')
  expect(account.getState().family).toMatchObject({
    profiles: null,
    notice: 'proof',
  })
  // Only the earlier confirmation's change notice was stored.
  const stored = Array.from({ length: backingStorage.length }, (_, index) =>
    backingStorage.key(index),
  )
  expect(stored).toEqual(['pudelkowo-access-changed'])
})

it('keeps the picker after a denied target and removes it only after explicit successful selection', async () => {
  const account = await openFamily()
  fetch.mockResolvedValueOnce(response(403, 'profile_denied'))
  expect(await account.selectAlias(newer)).toBe('denied')
  expect(account.getState().family).toMatchObject({ profiles: [orbit] })
  fetch.mockResolvedValueOnce(Response.json(learner))
  expect(await account.selectAlias(orbit.profileId)).toBe('success')
  expect(account.getState().family).toMatchObject({
    profile: orbit,
    profiles: null,
  })
  expect(Channel.current.postMessage).toHaveBeenLastCalledWith('changed')
  expect(await fetch.mock.calls.at(-1)![0].json()).toEqual({
    profileId: orbit.profileId,
  })
  expect(fetch.mock.calls.at(-1)![0].headers.get('x-management-proof')).toBe(
    'synthetic-picker',
  )
})

it.each([
  () => Response.json(unselected),
  () => Response.json({ ...learner, contextVersion: '3' }),
  () => Response.json({ ...learner, activeProfile: comet }),
  () => response(409, 'context_changed'),
])(
  'recovers ambiguous or stale selection by discovering the active learner %#',
  async (reply) => {
    const account = await openFamily()
    fetch
      .mockResolvedValueOnce(reply())
      .mockResolvedValueOnce(Response.json(learner))
    expect(['unavailable', 'changed']).toContain(
      await account.selectAlias(orbit.profileId),
    )
    await settle()
    expect(account.getState().family).toMatchObject({
      profile: orbit,
      profiles: null,
    })
    expect(sentPaths().slice(-2)).toEqual([
      familyPath + 'session/profile',
      familyPath + 'session',
    ])
  },
)

it('never restores a stale selection response after another tab changes the session', async () => {
  const account = await openFamily()
  const waiting = deferred<Response>()
  fetch.mockReturnValueOnce(waiting.promise)
  const selecting = account.selectAlias(orbit.profileId)
  fetch.mockResolvedValueOnce(
    Response.json({ ...learner, activeProfile: comet }),
  )
  Channel.current.receive('changed')
  await settle()
  waiting.resolve(Response.json(learner))
  expect(await selecting).toBe('changed')
  expect(account.getState().family).toMatchObject({
    profile: comet,
    profiles: null,
  })
})

it('binds family security despite clock skew and honors server proof denial', async () => {
  const account = await startFamily(learner)
  fetch.mockResolvedValueOnce(response(401, 'invalid_credentials'))
  expect(await account.confirm(password)).toBe('credentials')
  expect(account.getState().family?.profile).toEqual(orbit)
  fetch
    .mockResolvedValueOnce(Response.json(makeProof(-600_000)))
    .mockResolvedValueOnce(
      Response.json({ ...unselected, contextVersion: '3' }),
    )
  expect(await account.confirm(password)).toBe('success')
  expect(account.getState().family).toMatchObject({
    profile: undefined,
    profiles: null,
  })
  expect(await account.selectAlias(orbit.profileId)).toBe('proof')
  expect(sentPaths().slice(-2)).toEqual([
    individualPath + 'session/management-proof',
    familyPath + 'session',
  ])
  const pending = deferred<Response>()
  fetch.mockReturnValueOnce(pending.promise)
  const revoke = account.revoke(password)
  expect(await account.revoke(password)).toBe('unavailable')
  pending.resolve(ok())
  expect(await revoke).toBe('success')
  const req = fetch.mock.calls.at(-1)![0]
  expect(req.headers.get('x-management-proof')).toBe('fixture-security')
  expect(req.headers.get('x-context-version')).toBe('3')
  expect(await req.json()).toEqual({ currentPassword: password })
  fetch.mockResolvedValueOnce(response(403, 'proof_required'))
  expect(await account.revoke(password)).toBe('proof')
  expect(account.getState().proof).toBeNull()
  account.dismissSecurity()
  expect(await account.revoke(password)).toBe('proof')
})

it('expires family security proof five minutes after receipt', async () => {
  const account = await startFamily(learner)
  const proof = makeProof(3_600_000)
  const pending = deferred<Response>()
  fetch
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce(
      Response.json({ ...unselected, contextVersion: '3' }),
    )
  const confirming = account.confirm(password)
  vi.advanceTimersByTime(10_000)
  pending.resolve(Response.json(proof))
  expect(await confirming).toBe('success')

  vi.advanceTimersByTime(299_999)
  expect(account.getState().proof).toEqual(proof)
  vi.advanceTimersByTime(1)
  expect(account.getState().proof).toBeNull()
  expect(await account.revoke(password)).toBe('proof')
})

it.each([
  { elapsed: 299_999, result: 'success' },
  { elapsed: 300_000, result: 'proof' },
  { elapsed: 300_001, result: 'proof' },
])(
  'returns $result when family security discovery takes $elapsed ms',
  async ({ elapsed, result }) => {
    const account = await startFamily(learner)
    const proof = makeProof(3_600_000)
    const discovery = deferred<Response>()
    fetch
      .mockResolvedValueOnce(Response.json(proof))
      .mockReturnValueOnce(discovery.promise)
    const confirming = account.confirm(password)
    await settle()
    expect(sentPaths().at(-1)).toBe(familyPath + 'session')
    expect(account.getState().proof).toBeNull()

    vi.advanceTimersByTime(elapsed)
    // The device clock moves back an hour while discovery is pending; proof
    // lifetime must follow elapsed time, not the wall clock.
    vi.setSystemTime(Date.now() - 3_600_000)
    discovery.resolve(Response.json({ ...unselected, contextVersion: '3' }))
    expect(await confirming).toBe(result)
    expect(account.getState().family).toMatchObject({ profile: undefined })
    expect(account.getState().proof).toEqual(
      result === 'success' ? proof : null,
    )

    vi.advanceTimersByTime(1)
    expect(account.getState().proof).toBeNull()
    expect(await account.revoke(password)).toBe('proof')
  },
)

it.each([
  () => response(403, 'csrf_rejected'),
  () => Response.json(learner),
  () => Response.json({ ...unselected, contextVersion: '4' }),
])(
  'discards security proof without discovering the exact resulting empty context %#',
  async (lookup) => {
    const account = await startFamily(learner)
    fetch
      .mockResolvedValueOnce(Response.json(makeProof(300_000)))
      .mockResolvedValueOnce(lookup())
      .mockResolvedValueOnce(Response.json(learner))
    expect(await account.confirm(password)).toBe('changed')
    await settle()
    expect(account.getState().proof).toBeNull()
    expect(await account.revoke(password)).toBe('proof')
  },
)

it('rejects a stale security confirmation when the context changes during its binding read', async () => {
  const account = await startFamily(learner)
  const waiting = deferred<Response>()
  fetch
    .mockResolvedValueOnce(Response.json(makeProof(300_000)))
    .mockReturnValueOnce(waiting.promise)
  const confirmation = account.confirm(password)
  await settle()
  fetch.mockResolvedValueOnce(Response.json(learner))
  Channel.current.receive('changed')
  waiting.resolve(Response.json({ ...unselected, contextVersion: '3' }))
  expect(await confirmation).toBe('expired')
  expect(account.getState().proof).toBeNull()
})

it('rediscoveries a possibly committed security confirmation without activating proof after transport failure', async () => {
  const account = await startFamily(learner)
  fetch
    .mockRejectedValueOnce(new Error('lost response'))
    .mockResolvedValueOnce(
      Response.json({ ...unselected, contextVersion: '3' }),
    )
  expect(await account.confirm(password)).toBe('unavailable')
  await settle()
  expect(account.getState().family).toMatchObject({
    profiles: null,
    profile: undefined,
  })
  expect(account.getState().proof).toBeNull()
})

it('keeps an ambiguous creation key when an authorized roster refresh fails after creation', async () => {
  const account = await openFamily([])
  fetch
    .mockResolvedValueOnce(Response.json(orbit))
    .mockResolvedValueOnce(response(403, 'proof_required'))
  expect(await account.createAlias(orbit.alias)).toBe('proof')
  const key = fetch.mock.calls.at(-2)![0].headers.get('idempotency-key')
  expect(account.getState().family).toMatchObject({ profiles: null })
  fetch.mockResolvedValueOnce(pickerResponse()).mockResolvedValueOnce(roster())
  expect(await account.confirmPicker(password)).toBe('success')
  fetch
    .mockResolvedValueOnce(Response.json(orbit))
    .mockResolvedValueOnce(roster())
  expect(await account.createAlias(orbit.alias)).toBe('success')
  expect(fetch.mock.calls.at(-2)![0].headers.get('idempotency-key')).toBe(key)
})

it('opens an authenticated individual session with one family-aware sign-in submission', async () => {
  fetch.mockResolvedValueOnce(noSession()).mockResolvedValueOnce(noSession())
  const account = started(true)
  await settle()
  fetch.mockResolvedValueOnce(
    Response.json({ accountKind: 'individual', session: own }),
  )
  expect(await account.login(email, password, true)).toBe('success')
  expect(sentPaths()).toEqual([
    familyPath + 'session',
    individualPath + 'session',
    familyPath + 'login',
  ])
  expect(account.getState()).toMatchObject({
    status: 'active',
    hasProfile: true,
    trusted: true,
    family: null,
  })
})

it.each([
  () => response(401, 'invalid_credentials'),
  () => response(429, 'throttled'),
  () => response(404, 'enrollment_closed'),
  () => Response.json({ accountKind: 'other' }),
])(
  'never submits the password to another endpoint after unsuccessful unified sign-in %#',
  async (makeFailure) => {
    fetch.mockResolvedValueOnce(noSession()).mockResolvedValueOnce(noSession())
    const account = started(true)
    await settle()
    fetch.mockResolvedValueOnce(makeFailure())
    expect(await account.login(email, password, false)).not.toBe('success')
    expect(sentPaths()).toEqual([
      familyPath + 'session',
      individualPath + 'session',
      familyPath + 'login',
    ])
    expect(account.getState().status).toBe('guest')
  },
)

it('restores a locked family after a guest sign-in reply arrives following pagehide and resume', async () => {
  fetch.mockResolvedValueOnce(noSession()).mockResolvedValueOnce(noSession())
  const account = started(true)
  await settle()
  const pending = deferred<Response>()
  fetch.mockReturnValueOnce(pending.promise)
  const login = account.login(familyEmail, password, false)
  window.dispatchEvent(new PageTransitionEvent('pagehide'))
  dispatch('pageshow', { persisted: true })
  fetch.mockResolvedValueOnce(Response.json(unselected))
  pending.resolve(await familyLoginResponse())
  expect(await login).toBe('unavailable')
  await settle()
  expect(account.getState().family).toMatchObject({ profiles: null })
  expect(sentPaths()).not.toContain(familyPath + 'profiles')
})

it('discards a late roster when a peer records exit before its notice arrives', async () => {
  const account = await startFamily()
  const list = deferred<Response>()
  const logout = deferred<Response>()
  fetch
    .mockResolvedValueOnce(pickerResponse())
    .mockReturnValueOnce(list.promise)
    .mockReturnValueOnce(logout.promise)
  const opening = account.confirmPicker(password)
  await settle()
  expect(account.getState().family?.loading).toBe(true)

  backingStorage.setItem(`${exitKey}:${id}`, 'pending')
  list.resolve(roster([orbit, comet]))
  expect(await opening).toBe('changed')
  expect(account.getState()).toMatchObject({ status: 'exiting', family: null })
  expect(await account.selectAlias(orbit.profileId)).toBe('proof')
  expect(sentPaths().at(-1)).toBe(individualPath + 'session/logout')
  logout.resolve(ok())
  await settle()
  expect(account.getState()).toMatchObject({ status: 'guest', family: null })
})

it('retires a family discovery across offline focus, Back and a peer exit', async () => {
  const account = await startFamily(learner)
  const discovery = deferred<Response>()
  const logout = deferred<Response>()
  fetch
    .mockReturnValueOnce(discovery.promise)
    .mockReturnValueOnce(logout.promise)
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  dispatch('focus')
  expect(account.getState().status).toBe('checking')

  dispatch('pagehide')
  Channel.current.receive({ exit: id, trustedDevice: true })
  dispatch('pageshow', { persisted: true })
  dispatch('popstate')
  discovery.resolve(Response.json(learner))
  await settle()
  expect(account.getState()).toMatchObject({
    status: 'exiting',
    family: null,
    exitMemoryOnly: true,
    exitTrustedDevice: true,
  })
  expect(sentPaths()).toEqual([
    familyPath + 'session',
    familyPath + 'session',
    individualPath + 'session/logout',
  ])
  logout.resolve(ok())
  await settle()
  expect(account.getState()).toMatchObject({ status: 'guest', family: null })
})

it('can sign in and open the picker when the notice channel is unavailable', async () => {
  vi.stubGlobal('BroadcastChannel', undefined)
  fetch
    .mockResolvedValueOnce(noSession())
    .mockResolvedValueOnce(noSession())
    .mockResolvedValueOnce(await familyLoginResponse())
    .mockResolvedValueOnce(roster())
  const account = started(true)
  await settle()
  expect(await account.login(familyEmail, password, false)).toBe('success')
  expect(account.getState().family?.profiles).toEqual([orbit])
})

it('does not reopen the family picker after a failed sign-in overlaps a peer exit', async () => {
  fetch.mockResolvedValueOnce(noSession()).mockResolvedValueOnce(noSession())
  const account = started(true)
  await settle()
  const signIn = deferred<Response>()
  const logout = deferred<Response>()
  fetch.mockReturnValueOnce(signIn.promise).mockReturnValueOnce(logout.promise)

  const result = account.login(familyEmail, password, false)
  Channel.current.receive({ exit: id })
  signIn.resolve(response(401, 'invalid_credentials'))
  expect(await result).toBe('unavailable')
  expect(account.getState()).toMatchObject({ status: 'exiting', family: null })

  logout.resolve(ok())
  await settle()
  expect(account.getState()).toMatchObject({ status: 'guest', family: null })
  expect(sentPaths()).toEqual([
    familyPath + 'session',
    individualPath + 'session',
    familyPath + 'login',
    individualPath + 'session/logout',
  ])
})

it('discovers a replacement family session only after a pending exit completes', async () => {
  fetch.mockResolvedValueOnce(noSession()).mockResolvedValueOnce(noSession())
  const account = started(true)
  await settle()
  const signIn = deferred<Response>()
  const logout = deferred<Response>()
  fetch.mockReturnValueOnce(signIn.promise).mockReturnValueOnce(logout.promise)

  const result = account.login(familyEmail, password, false)
  Channel.current.receive({ exit: id })
  const replacement = { ...unselected, sessionInstanceId: newer }
  signIn.resolve(
    Response.json({
      accountKind: 'family',
      ...(await pickerResponse(replacement).json()),
    }),
  )
  expect(await result).toBe('unavailable')
  expect(account.getState()).toMatchObject({ status: 'exiting', family: null })

  fetch.mockResolvedValueOnce(Response.json(replacement))
  logout.resolve(response(409, 'context_changed'))
  await settle()
  expect(account.getState()).toMatchObject({
    status: 'active',
    family: { profile: undefined, profiles: null },
  })
  expect(sentPaths()).toEqual([
    familyPath + 'session',
    individualPath + 'session',
    familyPath + 'login',
    individualPath + 'session/logout',
    familyPath + 'session',
  ])
})

it('retires the active learner preference binding before notifying aborted work on exit', async () => {
  const account = await startFamily(learner)
  const binding = account.preferenceContext()
  assert(binding && binding !== 'suspended')
  const observed = vi.fn(() => account.preferenceContext())
  binding.signal.addEventListener('abort', observed)
  const logout = deferred<Response>()
  fetch.mockReturnValueOnce(logout.promise)

  account.logout()
  expect(observed).toHaveReturnedWith(null)
  expect(account.preferenceContext()).toBeNull()
  expect(account.getState()).toMatchObject({ status: 'exiting', family: null })

  logout.resolve(ok())
  await settle()
  expect(account.preferenceContext()).toBeNull()
})

it('drops queued picker revalidation when a peer exits during a concealed creation', async () => {
  const account = await openFamily()
  const creation = deferred<Response>()
  const logout = deferred<Response>()
  fetch
    .mockReturnValueOnce(creation.promise)
    .mockReturnValueOnce(logout.promise)

  const creating = account.createAlias(comet.alias)
  dispatch('focus')
  expect(account.getState().status).toBe('checking')

  backingStorage.setItem(`${exitKey}:${id}`, 'pending')
  Channel.current.receive({ exit: id })
  expect(account.getState()).toMatchObject({ status: 'exiting', family: null })

  creation.resolve(Response.json(comet))
  expect(await creating).toBe('changed')
  expect(sentPaths()).toEqual([
    familyPath + 'session',
    familyPath + 'session/picker-proof',
    familyPath + 'profiles',
    familyPath + 'profiles',
    individualPath + 'session/logout',
  ])

  logout.resolve(ok())
  await settle()
  expect(account.getState()).toMatchObject({ status: 'guest', family: null })
  expect(fetch).toHaveBeenCalledTimes(5)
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
  // The reply still replaced the cookie, so peers must rediscover it too.
  expect(Channel.current.postMessage).toHaveBeenCalledWith('changed')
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
