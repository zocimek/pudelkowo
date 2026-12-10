// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest'
import { deferred } from '../../tests/fixtures/deferred'
import type {
  createPreferencesClient,
  PreferenceResult,
} from '../api/profile-preferences/client'
import {
  createPreferenceStore,
  type ActivePreferenceContext,
  type PreferenceSession,
} from './preferenceStore'
import type { Locale } from '../locales'

const confirmed = (locale?: Locale): PreferenceResult => ({ ok: true, locale })
const unavailable: PreferenceResult = { ok: false, reason: 'unavailable' }
const denied: PreferenceResult = { ok: false, reason: 'denied' }

function fixture() {
  let context: ReturnType<PreferenceSession['preferenceContext']> = null
  let lifetime = new AbortController()
  let notify: () => void = () => {}
  const current = vi.fn(() => true)
  const acknowledged = vi.fn()
  const source = {
    subscribe: vi.fn((listener: () => void) => {
      notify = listener
      return () => {
        notify = () => {}
      }
    }),
    preferenceContext: () => context,
    rediscoverPreferences: vi.fn(),
  }
  const client = {
    read: vi.fn<ReturnType<typeof createPreferencesClient>['read']>(),
    save: vi.fn<ReturnType<typeof createPreferencesClient>['save']>(),
  }
  const store = createPreferenceStore(source, client)
  const stop = store.start()

  function publish(
    version: string | null,
    sameContext = false,
    token = 'token-' + version,
    scopeChange: Partial<ActivePreferenceContext['scope']> = {},
  ) {
    if (!sameContext) {
      lifetime.abort()
      lifetime = new AbortController()
    }
    context =
      version === null
        ? sameContext
          ? 'suspended'
          : null
        : {
            scope: {
              sessionInstanceId: 'synthetic-session',
              accountId: 'synthetic-account',
              profileId: 'synthetic-profile',
              contextVersion: version,
              csrfToken: token,
              ...scopeChange,
            },
            signal: lifetime.signal,
            current,
            acknowledged,
          }
    notify()
  }
  return {
    store,
    client,
    publish,
    stop,
    source,
    current,
    acknowledged,
    notify: () => notify(),
  }
}

it('reads passively when a profile arrives and when the same context is rediscovered', async () => {
  const { store, client, publish, stop } = fixture()
  const changed = vi.fn()
  const unsubscribe = store.subscribe(changed)
  store.open(true)
  store.save('en', true)
  store.retry()
  expect(client.read).not.toHaveBeenCalled()
  expect(client.save).not.toHaveBeenCalled()
  client.read
    .mockResolvedValueOnce(confirmed())
    .mockResolvedValueOnce(confirmed('en'))
  publish('1')
  await Promise.resolve()
  expect(store.getSnapshot()?.locale).toBeUndefined()
  publish('1', true)
  await Promise.resolve()
  expect(store.getSnapshot()?.locale).toBe('en')
  expect(
    client.read.mock.calls.map(([, options]) => options.interactive),
  ).toEqual([false, false])
  expect(changed).toHaveBeenCalled()
  unsubscribe()
  changed.mockClear()
  stop()
  expect(changed).not.toHaveBeenCalled()
  expect(store.getSnapshot()).toBeNull()
})

it('supersedes a passive read on settings open and refuses a late read after a save', async () => {
  const { store, client, publish } = fixture()
  const boot = deferred<PreferenceResult>()
  const opened = deferred<PreferenceResult>()
  const saved = deferred<PreferenceResult>()
  client.read
    .mockReturnValueOnce(boot.promise)
    .mockReturnValueOnce(opened.promise)
  client.save.mockReturnValueOnce(saved.promise)
  publish('1')
  store.open(true)
  expect(client.read.mock.calls[0]![1].signal.aborted).toBe(true)
  expect(client.read.mock.calls[1]![1].interactive).toBe(true)
  expect(store.getSnapshot()?.feedback).toMatchObject({
    status: 'pending',
    operation: { kind: 'read' },
  })
  store.save('en', true)
  expect(client.read.mock.calls[1]![1].signal.aborted).toBe(true)
  publish('1', true)
  store.open(true)
  store.save('pl', true)
  expect(client.save).toHaveBeenCalledTimes(1)
  expect(client.read).toHaveBeenCalledTimes(2)
  expect(store.getSnapshot()?.locale).toBeUndefined()
  saved.resolve(confirmed('en'))
  await saved.promise
  boot.resolve(confirmed('pl'))
  opened.resolve(confirmed('pl'))
  await opened.promise
  expect(store.getSnapshot()).toMatchObject({
    locale: 'en',
    feedback: { status: 'success', operation: { kind: 'save' } },
  })
  store.save('en', true)
  expect(client.save).toHaveBeenCalledTimes(1)
})

it('clears the confirmed language and ignores a late read across same-context revalidation', async () => {
  const { store, client, publish, notify } = fixture()
  const old = deferred<PreferenceResult>()
  const current = deferred<PreferenceResult>()
  client.read
    .mockResolvedValueOnce(confirmed('en'))
    .mockReturnValueOnce(old.promise)
    .mockReturnValueOnce(current.promise)
  publish('1')
  await Promise.resolve()
  expect(store.getSnapshot()?.locale).toBe('en')
  notify()
  expect(client.read).toHaveBeenCalledTimes(1)

  store.open(true)
  publish(null, true)
  expect(store.getSnapshot()).toBeNull()
  expect(client.read.mock.calls[1]![1].signal.aborted).toBe(true)
  publish('1', true)
  expect(store.getSnapshot()?.locale).toBeUndefined()
  current.resolve(unavailable)
  await current.promise
  old.resolve(confirmed('en'))
  await old.promise
  notify()
  expect(store.getSnapshot()).toEqual({
    feedback: { status: 'failed', operation: { kind: 'read' } },
  })
  expect(client.read).toHaveBeenCalledTimes(3)
  expect(client.read.mock.calls[2]![1].interactive).toBe(false)
})

it('keeps the previous language when saving fails and retries the current edit passively', async () => {
  const { store, client, publish } = fixture()
  client.read.mockResolvedValue(confirmed('pl'))
  client.save
    .mockResolvedValueOnce(unavailable)
    .mockResolvedValueOnce(unavailable)
    .mockResolvedValueOnce(confirmed('en'))
  publish('1')
  await Promise.resolve()
  store.save('en', true)
  await Promise.resolve()
  expect(store.getSnapshot()).toMatchObject({
    locale: 'pl',
    feedback: { status: 'failed', operation: { kind: 'save', locale: 'en' } },
  })
  publish('1', true)
  store.open(true)
  expect(client.read).toHaveBeenCalledTimes(1)
  store.save('en', true)
  await Promise.resolve()
  store.retry()
  await Promise.resolve()
  expect(
    client.save.mock.calls.map(([, locale, options]) => [
      locale,
      options.interactive,
    ]),
  ).toEqual([
    ['en', true],
    ['en', false],
    ['en', false],
  ])
  expect(store.getSnapshot()).toMatchObject({
    locale: 'en',
    feedback: { status: 'success', operation: { kind: 'save' } },
  })
  publish('1', true)
  await Promise.resolve()
  expect(store.getSnapshot()?.locale).toBe('pl')
  expect(store.getSnapshot()?.feedback).toBeUndefined()
})

it('retries a failed read passively and confirms recovery', async () => {
  const { store, client, publish } = fixture()
  client.read
    .mockResolvedValueOnce(unavailable)
    .mockResolvedValueOnce(confirmed())
  publish('1')
  await Promise.resolve()
  expect(store.getSnapshot()?.feedback).toEqual({
    status: 'failed',
    operation: { kind: 'read' },
  })
  store.retry()
  expect(store.getSnapshot()?.feedback).toMatchObject({ status: 'pending' })
  await Promise.resolve()
  expect(store.getSnapshot()?.feedback).toEqual({
    status: 'success',
    operation: { kind: 'read' },
  })
  expect(
    client.read.mock.calls.map(([, options]) => options.interactive),
  ).toEqual([false, false])
})

it.each(['pl', 'en'] as const)(
  'reconciles an interrupted save against a current read of %s',
  async (confirmedLocale) => {
    const { store, client, publish } = fixture()
    const saved = deferred<PreferenceResult>()
    const read = deferred<PreferenceResult>()
    client.read
      .mockResolvedValueOnce(confirmed('pl'))
      .mockReturnValueOnce(read.promise)
    client.save.mockReturnValueOnce(saved.promise)
    publish('1')
    await Promise.resolve()
    store.save('en', true)
    expect(store.getSnapshot()?.feedback?.status).toBe('pending')

    publish(null, true)
    expect(client.save.mock.lastCall?.[2].signal.aborted).toBe(true)
    expect(store.getSnapshot()).toBeNull()
    publish('1', true)
    expect(store.getSnapshot()).toEqual({})
    saved.resolve(confirmed('en'))
    await saved.promise
    expect(store.getSnapshot()).toEqual({})

    read.resolve(confirmed(confirmedLocale))
    await read.promise
    expect(store.getSnapshot()).toEqual({
      locale: confirmedLocale,
      feedback:
        confirmedLocale === 'pl'
          ? { status: 'failed', operation: { kind: 'save', locale: 'en' } }
          : undefined,
    })
    expect(client.save).toHaveBeenCalledTimes(1)
  },
)

it('restores a failed save only after reconfirming the same binding and reading its language', async () => {
  const { store, client, publish } = fixture()
  const current = deferred<PreferenceResult>()
  client.read
    .mockResolvedValueOnce(confirmed('pl'))
    .mockReturnValueOnce(current.promise)
  client.save
    .mockResolvedValueOnce(unavailable)
    .mockResolvedValueOnce(confirmed('en'))
  publish('1')
  await Promise.resolve()
  store.save('en', true)
  await Promise.resolve()
  publish(null, true)
  expect(store.getSnapshot()).toBeNull()
  publish('1', true)
  expect(store.getSnapshot()).toEqual({})
  current.resolve(confirmed('pl'))
  await current.promise
  expect(store.getSnapshot()).toEqual({
    locale: 'pl',
    feedback: { status: 'failed', operation: { kind: 'save', locale: 'en' } },
  })
  store.retry()
  await Promise.resolve()
  expect(client.save.mock.lastCall?.[2].interactive).toBe(false)
  expect(store.getSnapshot()?.locale).toBe('en')
})

it('clears a failed save once the current read confirms the originally requested language', async () => {
  const { store, client, publish } = fixture()
  client.read
    .mockResolvedValueOnce(confirmed('pl'))
    .mockResolvedValueOnce(confirmed('en'))
  client.save.mockResolvedValueOnce(unavailable)
  publish('1')
  await Promise.resolve()
  store.save('en', true)
  await Promise.resolve()
  publish(null, true)
  publish('1', true)
  await Promise.resolve()
  expect(store.getSnapshot()?.locale).toBe('en')
  expect(store.getSnapshot()?.feedback).toBeUndefined()
  store.retry()
  expect(client.save).toHaveBeenCalledTimes(1)
})

it.each([
  ['retirement', {}],
  ['context change', { contextVersion: '2' }],
  ['credential change', { csrfToken: 'rotated-token' }],
  ['session change', { sessionInstanceId: 'new-session' }],
  ['account change', { accountId: 'new-account' }],
  ['profile change', { profileId: 'new-profile' }],
] as const)('discards the failed save at %s', async (change, scopeChange) => {
  const { store, client, publish } = fixture()
  client.read.mockResolvedValue(confirmed('pl'))
  client.save.mockResolvedValueOnce(unavailable)
  publish('1')
  await Promise.resolve()
  store.save('en', true)
  await Promise.resolve()
  expect(store.getSnapshot()?.feedback?.status).toBe('failed')
  publish(null, true)
  if (change === 'retirement') publish(null)
  publish('1', true, undefined, scopeChange)
  await Promise.resolve()
  expect(store.getSnapshot()?.locale).toBe('pl')
  expect(store.getSnapshot()?.feedback).toBeUndefined()
  store.retry()
  expect(client.save).toHaveBeenCalledTimes(1)
})

it('removes pending and failed edits at a handoff, even if a response arrives afterwards', async () => {
  const { store, client, publish } = fixture()
  const old = deferred<PreferenceResult>()
  client.read
    .mockResolvedValueOnce(confirmed('en'))
    .mockResolvedValueOnce(confirmed('pl'))
  client.save
    .mockReturnValueOnce(old.promise)
    .mockResolvedValueOnce(unavailable)
  publish('1')
  await Promise.resolve()
  store.save('pl', true)
  publish('2')
  await Promise.resolve()
  old.resolve(confirmed('en'))
  await old.promise
  expect(client.save.mock.calls[0]![2].signal.aborted).toBe(true)
  expect(store.getSnapshot()).toMatchObject({ locale: 'pl' })
  expect(store.getSnapshot()?.feedback).toBeUndefined()
  store.save('en', true)
  await Promise.resolve()
  publish(null)
  store.retry()
  expect(client.save).toHaveBeenCalledTimes(2)
  expect(store.getSnapshot()).toBeNull()
})

it('reports repeated denial with no rediscovery loop and recovers after credentials change', async () => {
  const { store, client, publish, source } = fixture()
  client.read
    .mockResolvedValueOnce(confirmed('en'))
    .mockResolvedValueOnce(denied)
    .mockResolvedValueOnce(confirmed('pl'))
  client.save.mockResolvedValueOnce(denied)
  publish('1')
  await Promise.resolve()
  store.save('pl', true)
  await Promise.resolve()
  expect(store.getSnapshot()).toBeNull()
  expect(source.rediscoverPreferences).toHaveBeenCalledTimes(1)
  publish(null, true)
  publish('1')
  expect(store.getSnapshot()).toEqual({ accessDenied: true })
  store.save('en', true)
  expect(client.read).toHaveBeenCalledTimes(1)
  expect(client.save).toHaveBeenCalledTimes(1)
  store.retry()
  store.retry()
  await Promise.resolve()
  expect(client.read).toHaveBeenCalledTimes(2)
  expect(client.read.mock.lastCall?.[1].interactive).toBe(false)
  expect(source.rediscoverPreferences).toHaveBeenCalledTimes(1)
  expect(store.getSnapshot()).toEqual({ accessDenied: true })
  publish(null, true)
  publish('1', false, 'rotated-token')
  await Promise.resolve()
  expect(store.getSnapshot()).toMatchObject({ locale: 'pl' })
})

async function denialState() {
  const harness = fixture()
  harness.client.read.mockResolvedValueOnce(denied)
  harness.publish('1')
  await Promise.resolve()
  harness.publish(null, true)
  harness.publish('1')
  harness.client.read.mockReset()
  expect(harness.store.getSnapshot()).toEqual({ accessDenied: true })
  return harness
}

async function flush() {
  for (let turn = 0; turn < 5; turn++) await Promise.resolve()
}

it('reports recovery focus once for a successful denial retry', async () => {
  const { store, client } = await denialState()
  const read = deferred<PreferenceResult>()
  client.read.mockReturnValueOnce(read.promise)
  store.retry()
  read.resolve(confirmed('pl'))
  await flush()
  expect(store.claimRecoveryFocus()).toBe(true)
  expect(store.claimRecoveryFocus()).toBe(false)
})

it('does not report recovery focus after a cancel, failure, repeated denial or passive recovery', async () => {
  const { store, client, publish } = await denialState()
  const settled = async (result: PreferenceResult) => {
    client.read.mockResolvedValueOnce(result)
    store.retry()
    await flush()
  }
  await settled(unavailable)
  expect(store.claimRecoveryFocus()).toBe(false)
  client.read.mockResolvedValueOnce(confirmed('pl'))
  publish('1', false, 'rotated-again')
  await flush()
  const read = deferred<PreferenceResult>()
  client.read.mockReturnValueOnce(read.promise)
  store.cancelRecoveryFocus()
  store.retry()
  store.cancelRecoveryFocus()
  read.resolve(confirmed('pl'))
  await flush()
  expect(store.claimRecoveryFocus()).toBe(false)
})

it('drops recovery focus when a new context cancels the retry', async () => {
  const { store, client, publish } = await denialState()
  const read = deferred<PreferenceResult>()
  client.read.mockReturnValueOnce(read.promise)
  store.retry()
  client.read.mockReturnValueOnce(new Promise(() => {}))
  publish('2')
  read.resolve(confirmed('pl'))
  await flush()
  expect(store.claimRecoveryFocus()).toBe(false)
})

it('does not report recovery focus for a repeated denial', async () => {
  const { store, client } = await denialState()
  client.read.mockResolvedValueOnce(denied)
  store.retry()
  await flush()
  expect(store.getSnapshot()).toEqual({ accessDenied: true })
  expect(store.claimRecoveryFocus()).toBe(false)
})

it('arms a fresh intent for a second explicit retry while still denied after a failed load', async () => {
  const { store, client } = await denialState()
  client.read.mockResolvedValueOnce(unavailable)
  store.retry()
  await flush()
  expect(store.getSnapshot()).toMatchObject({
    accessDenied: true,
    feedback: { status: 'failed' },
  })
  client.read.mockResolvedValueOnce(confirmed('pl'))
  store.retry()
  await flush()
  expect(store.claimRecoveryFocus()).toBe(true)
})

it('does not arm an intent for an ordinary failed-load retry without a denial', async () => {
  const harness = fixture()
  harness.client.read.mockResolvedValueOnce(unavailable)
  harness.publish('1')
  await flush()
  expect(harness.store.getSnapshot()).toMatchObject({
    feedback: { status: 'failed' },
  })
  harness.client.read.mockResolvedValueOnce(confirmed('pl'))
  harness.store.retry()
  await flush()
  expect(harness.store.getSnapshot()).toMatchObject({ locale: 'pl' })
  expect(harness.store.claimRecoveryFocus()).toBe(false)
})

it('issues no private request once the binding passed its deadline', async () => {
  const { store, client, publish, current } = fixture()
  current.mockReturnValue(false)
  publish('1')
  store.open(true)
  store.save('en', true)
  await flush()
  expect(client.read).not.toHaveBeenCalled()
  expect(client.save).not.toHaveBeenCalled()
})

it('shows nothing from a reply that outlived the deadline', async () => {
  const { store, client, publish, current, acknowledged } = fixture()
  client.read.mockResolvedValueOnce(confirmed('pl'))
  publish('1')
  await flush()
  const saved = deferred<PreferenceResult>()
  client.save.mockReturnValueOnce(saved.promise)
  store.save('en', true)
  current.mockReturnValue(false)
  saved.resolve(confirmed('en'))
  await flush()
  expect(store.getSnapshot()).toMatchObject({
    locale: 'pl',
    feedback: { status: 'pending' },
  })
  expect(acknowledged).not.toHaveBeenCalled()
})

it('acknowledges only an interactive success to the session', async () => {
  const { store, client, publish, acknowledged } = fixture()
  client.read.mockResolvedValueOnce(confirmed('pl'))
  publish('1')
  await flush()
  expect(acknowledged).not.toHaveBeenCalled()
  client.save.mockResolvedValueOnce(unavailable)
  store.save('en', true)
  await flush()
  expect(acknowledged).not.toHaveBeenCalled()
  // The retry is not a fresh learner action.
  client.save.mockResolvedValueOnce(confirmed('en'))
  store.retry()
  await flush()
  expect(store.getSnapshot()?.locale).toBe('en')
  expect(acknowledged).not.toHaveBeenCalled()
  client.save.mockResolvedValueOnce(confirmed('pl'))
  store.save('pl', true)
  await flush()
  expect(acknowledged).toHaveBeenCalledTimes(1)
})
