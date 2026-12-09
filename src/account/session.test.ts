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
  nextExit.resolve(ok())
  await settle()
  expect(account.getState().status).toBe('guest')
  expect(fetch).toHaveBeenCalledTimes(3)
  expect(localStorage.getItem(`${exitKey}:${newer}`)).toBeNull()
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

it('conceals an active session immediately on offline focus', async () => {
  fetch.mockResolvedValueOnce(Response.json(own))
  const account = started()
  await settle()
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  fetch.mockRejectedValueOnce(new Error('offline'))
  window.dispatchEvent(new Event('focus'))
  expect(account.getState().status).toBe('checking')
  await settle()
  expect(account.getState().status).toBe('unavailable')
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
