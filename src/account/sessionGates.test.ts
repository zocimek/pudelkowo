// @vitest-environment happy-dom
// Every private request and publication passes the same gate: the known
// deadline and any durable exit waiting to be processed.
import { deferred } from '../../tests/fixtures/deferred'
import { describe, expect, it, vi } from 'vitest'
import {
  type Account,
  Bus,
  conflict,
  exitKey,
  familyOwn,
  id,
  installSessionHarness,
  learner,
  newer,
  live,
  minute,
  noSession,
  openIndividual,
  own,
  password,
  peerNotices,
  pickerLogin,
  requests,
  routes,
  settle,
  signedInFamily,
  start,
  started,
  status,
  unavailable,
} from '../../tests/fixtures/session-contract'
import { createPreferenceStore } from '../profile-preferences/preferenceStore'
import type { PreferenceResult } from '../api/profile-preferences/client'

installSessionHarness()

const discoveryOnly = {
  'GET /api/v1/family-access/session': noSession,
  'GET /api/v1/access/session': noSession,
}

describe('a failure reply that arrives after the deadline', () => {
  it.each([
    [
      'alias creation',
      'POST /api/v1/family-access/profiles',
      (account: Account) => account.createAlias('Kometa'),
    ],
    [
      'picker confirmation',
      'POST /api/v1/family-access/session/picker-proof',
      (account: Account) => account.confirmPicker(password),
    ],
    [
      'learner selection',
      'POST /api/v1/family-access/session/profile',
      (account: Account) => account.selectAlias(learner.profileId),
    ],
  ])('conceals the picker for %s', async (_, route, action) => {
    const account = await signedInFamily(start + 30 * minute)
    const reply = deferred<Response>()
    routes({ ...discoveryOnly, [route]: () => reply.promise })
    const result = action(account)
    vi.setSystemTime(start + 31 * minute)
    reply.resolve(unavailable())
    expect(await result).toBe('expired')
    expect(status(account)).not.toBe('active')
    expect(account.getState().family?.profiles ?? null).toBeNull()
  })

  it('conceals an individual security confirmation', async () => {
    const account = await openIndividual(start + 30 * minute)
    const reply = deferred<Response>()
    routes({
      'POST /api/v1/access/session/management-proof': () => reply.promise,
    })
    const result = account.confirm(password)
    vi.setSystemTime(start + 31 * minute)
    reply.resolve(unavailable())
    expect(await result).toBe('expired')
    expect(status(account)).not.toBe('active')
  })

  it('conceals an individual revocation', async () => {
    const account = await openIndividual(start + 30 * minute)
    routes({
      'POST /api/v1/access/session/management-proof': () =>
        Response.json({
          proof: 'fixture-security',
          scope: 'account-security',
          expiresAt: new Date(start + 5 * minute).toISOString(),
        }),
      'GET /api/v1/access/session': () => live(own, start + 30 * minute),
    })
    expect(await account.confirm(password)).toBe('success')
    // The confirmation's renewal discovery settles before the revocation.
    await settle()
    const reply = deferred<Response>()
    routes({ 'POST /api/v1/access/session/revoke-others': () => reply.promise })
    const result = account.revoke(password)
    vi.setSystemTime(start + 31 * minute)
    reply.resolve(unavailable())
    expect(await result).toBe('expired')
    expect(status(account)).not.toBe('active')
  })

  it('conceals after a failed activity acknowledgement', async () => {
    const account = await openIndividual(start + 30 * minute)
    const reply = deferred<Response>()
    routes({ 'POST /api/v1/access/session/activity': () => reply.promise })
    const result = account.activity({ isTrusted: true } as Event)
    vi.setSystemTime(start + 31 * minute)
    reply.resolve(unavailable())
    await result
    expect(status(account)).not.toBe('active')
  })
})

describe('discovery past the deadline', () => {
  it('conceals before a delayed periodic check sends its request', async () => {
    const account = await openIndividual(start + 30 * minute)
    const seen: string[] = []
    routes({
      'GET /api/v1/access/session': () => {
        seen.push(status(account))
        return deferred<Response>().promise
      },
    })
    // The wall clock passes the deadline; the periodic check runs first.
    vi.setSystemTime(start + 31 * minute)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(seen.length).toBeGreaterThan(0)
    expect(seen.every((shown) => shown === 'checking')).toBe(true)
  })

  it('sends no fallback discovery while an overdue view is shown', async () => {
    routes(discoveryOnly)
    const account = started(true)
    await settle()
    routes({
      'POST /api/v1/family-access/login': () =>
        live({ accountKind: 'individual', session: own }, start + 30 * minute),
    })
    expect(await account.login('learner@example.test', password, false)).toBe(
      'success',
    )
    const family = deferred<Response>()
    const seen: string[] = []
    let families = 0
    routes({
      'GET /api/v1/family-access/session': () =>
        families++ === 0 ? family.promise : noSession(),
      'GET /api/v1/access/session': () => {
        seen.push(status(account))
        return noSession()
      },
    })
    void account.revalidate()
    vi.setSystemTime(start + 31 * minute)
    family.resolve(noSession())
    await settle()
    expect(seen.every((shown) => shown !== 'active')).toBe(true)
  })
})

describe('opening a picker', () => {
  it('sends no roster read when the deadline passes while the picker opens', async () => {
    routes(discoveryOnly)
    const account = started(true)
    await settle()
    let crossed = false
    account.subscribe(() => {
      if (!crossed && account.getState().family?.loading) {
        crossed = true
        vi.setSystemTime(start + 3 * minute)
      }
    })
    routes({
      ...discoveryOnly,
      'POST /api/v1/family-access/login': pickerLogin(start + 2 * minute),
      'GET /api/v1/family-access/profiles': () =>
        Response.json({ profiles: [learner] }),
    })
    const before = requests().length
    expect(await account.login('family@classroom.test', password, false)).toBe(
      'expired',
    )
    expect(status(account)).not.toBe('active')
    expect(requests().slice(before)).not.toContain(
      'GET /api/v1/family-access/profiles',
    )
    // The request slot is free for a newly authorized picker.
    routes({
      'POST /api/v1/family-access/login': pickerLogin(start + 30 * minute),
      'GET /api/v1/family-access/profiles': () =>
        Response.json({ profiles: [learner] }),
    })
    expect(await account.login('family@classroom.test', password, false)).toBe(
      'success',
    )
    expect(account.getState().family?.profiles).toEqual([learner])
  })

  it('does not renew an expired binding through a same-version reconfirmation', async () => {
    const account = await signedInFamily(start + 30 * minute)
    const notices = peerNotices()
    const reply = deferred<Response>()
    routes({
      ...discoveryOnly,
      'POST /api/v1/family-access/session/picker-proof': () => reply.promise,
    })
    vi.setSystemTime(start + 29 * minute)
    const before = requests().length
    const result = account.confirmPicker(password)
    vi.setSystemTime(start + 31 * minute)
    reply.resolve(
      live(
        {
          session: familyOwn,
          managementProof: {
            proof: 'fixture-picker-2',
            scope: 'profile-picker',
            expiresAt: new Date(start + 36 * minute).toISOString(),
          },
        },
        start + 90 * minute,
      ),
    )
    expect(await result).toBe('expired')
    expect(notices()).toBe(1)
    await settle()
    const sent = requests().slice(before)
    expect(sent).not.toContain('GET /api/v1/family-access/profiles')
    expect(
      sent.filter((request) => request === 'GET /api/v1/family-access/session'),
    ).toHaveLength(1)
  })
})

describe('a durable exit not yet delivered as an event', () => {
  function preferenceClient() {
    const reads: Array<ReturnType<typeof deferred<PreferenceResult>>> = []
    return {
      reads,
      client: {
        read: vi.fn(() => {
          reads.push(deferred<PreferenceResult>())
          return reads.at(-1)!.promise
        }),
        save: vi.fn(async () => ({ ok: true as const, locale: 'en' as const })),
      },
    }
  }

  it('never publishes a preference reply after the marker appears', async () => {
    const account = await openIndividual(start + 30 * minute)
    const { client, reads } = preferenceClient()
    const store = createPreferenceStore(account, client)
    const stop = store.start()
    expect(reads).toHaveLength(1)
    localStorage.setItem(`${exitKey}:${id}`, 'pending')
    reads[0]!.resolve({ ok: true, locale: 'en' })
    await settle()
    expect(store.getSnapshot()?.locale).toBeUndefined()
    expect(status(account)).toBe('exiting')
    stop()
  })

  it('sends no private request once the marker exists', async () => {
    const account = await openIndividual(start + 30 * minute)
    const { client, reads } = preferenceClient()
    const store = createPreferenceStore(account, client)
    const stop = store.start()
    reads[0]!.resolve({ ok: true, locale: 'pl' })
    await settle()
    localStorage.setItem(`${exitKey}:${id}`, 'pending')
    store.save('en', true)
    expect(client.save).not.toHaveBeenCalled()
    expect(status(account)).toBe('exiting')
    stop()
  })

  it('sends no activity once the marker exists', async () => {
    const account = await openIndividual(start + 30 * minute)
    localStorage.setItem(`${exitKey}:${id}`, 'pending')
    const before = requests().length
    await account.activity({ isTrusted: true } as Event)
    expect(requests().slice(before)).not.toContain(
      'POST /api/v1/access/session/activity',
    )
    expect(status(account)).toBe('exiting')
  })
})

describe('the activity of a first alias creation', () => {
  it('renews once after a first creation, never after a retry or failure', async () => {
    const account = await signedInFamily(start + 30 * minute)
    const created = { profileId: own.profileId, alias: 'Kometa' }
    let attempts = 0
    routes({
      'POST /api/v1/family-access/profiles': () =>
        attempts++ === 0 ? unavailable() : Response.json(created),
      'GET /api/v1/family-access/profiles': () =>
        Response.json({ profiles: [learner, created] }),
      'GET /api/v1/family-access/session': () =>
        live(familyOwn, start + 60 * minute),
    })
    const renewals = () =>
      requests().filter(
        (request) => request === 'GET /api/v1/family-access/session',
      ).length
    const before = renewals()
    expect(await account.createAlias('Kometa')).toBe('unavailable')
    await settle()
    expect(renewals()).toBe(before)
    // The same alias is retried with its original idempotency key.
    expect(await account.createAlias('Kometa')).toBe('success')
    await settle()
    expect(renewals()).toBe(before)
    expect(await account.createAlias('Nowa')).toBe('success')
    await settle()
    expect(renewals()).toBe(before + 1)
  })
})

describe('an exit that begins while a picker opens', () => {
  it('frees the picker request so a conflicted logout still rediscovers', async () => {
    routes(discoveryOnly)
    const account = started(true)
    await settle()
    let exited = false
    account.subscribe(() => {
      if (!exited && account.getState().family?.loading) {
        exited = true
        account.logout()
      }
    })
    routes({
      ...discoveryOnly,
      'POST /api/v1/family-access/login': pickerLogin(start + 30 * minute),
      'POST /api/v1/access/session/logout': conflict,
    })
    const before = requests().length
    await account.login('family@classroom.test', password, false)
    await settle()
    const sent = requests().slice(before)
    expect(sent).not.toContain('GET /api/v1/family-access/profiles')
    expect(
      sent.filter((request) => request === 'GET /api/v1/family-access/session'),
    ).toHaveLength(1)
    expect(status(account)).toBe('guest')
  })
})

describe('preference work around a durable exit', () => {
  function client(read: () => Promise<PreferenceResult>) {
    return {
      read: vi.fn(read),
      save: vi.fn(async () => ({ ok: true as const, locale: 'en' as const })),
    }
  }

  it('dispatches no save when the exit appears with its pending feedback', async () => {
    const account = await openIndividual(start + 30 * minute)
    const preferences = client(async () => ({ ok: true, locale: 'pl' }))
    const store = createPreferenceStore(account, preferences)
    const stop = store.start()
    await settle()
    store.subscribe(() => {
      if (store.getSnapshot()?.feedback?.status === 'pending')
        localStorage.setItem(`${exitKey}:${id}`, 'pending')
    })
    store.save('en', true)
    expect(preferences.save).not.toHaveBeenCalled()
    expect(status(account)).toBe('exiting')
    stop()
  })

  it('republishes no cached denial once the exit is stored', async () => {
    const account = await openIndividual(start + 30 * minute)
    let reauthorized = false
    // Registered before the store, so it runs first on each notification.
    account.subscribe(() => {
      if (reauthorized && status(account) === 'active')
        localStorage.setItem(`${exitKey}:${id}`, 'pending')
    })
    const preferences = client(async () => ({ ok: false, reason: 'denied' }))
    routes({
      'GET /api/v1/access/session': () => live(own, start + 30 * minute),
    })
    const store = createPreferenceStore(account, preferences)
    const stop = store.start()
    reauthorized = true
    await settle()
    expect(store.getSnapshot()?.accessDenied).toBeUndefined()
    expect(status(account)).toBe('exiting')
    stop()
  })
})

describe('a renewal reply', () => {
  async function heldRenewal() {
    const account = await openIndividual(start + 30 * minute)
    const renewal = deferred<Response>()
    routes({
      'POST /api/v1/access/session/activity': () =>
        new Response(null, { status: 204 }),
      'GET /api/v1/access/session': () => renewal.promise,
    })
    await account.activity({ isTrusted: true } as Event)
    await settle()
    return { account, renewal }
  }

  it('renews nothing through a stored exit', async () => {
    const { account, renewal } = await heldRenewal()
    localStorage.setItem(`${exitKey}:${id}`, 'pending')
    renewal.resolve(live(own, start + 60 * minute))
    await settle()
    expect(status(account)).toBe('exiting')
  })

  it('conceals when a failed renewal returns after the deadline', async () => {
    const { account, renewal } = await heldRenewal()
    vi.setSystemTime(start + 31 * minute)
    renewal.resolve(unavailable())
    await settle()
    expect(status(account)).not.toBe('active')
  })
})

describe('an exit processed inside a notification of a running flow', () => {
  const preferences = () => ({
    read: vi.fn(async () => ({ ok: true as const, locale: 'pl' as const })),
    save: vi.fn(async () => ({ ok: true as const, locale: 'pl' as const })),
  })

  function exitOnNextNotification(account: Account) {
    let armed = false
    // Registered before the preference store, so it runs first.
    account.subscribe(() => {
      if (!armed) return
      armed = false
      localStorage.setItem(`${exitKey}:${id}`, 'pending')
    })
    return () => {
      armed = true
    }
  }

  function deliverExit() {
    window.dispatchEvent(
      Object.assign(new Event('storage'), {
        key: `${exitKey}:${id}`,
        newValue: 'pending',
      }),
    )
  }

  it('does not reopen the picker over the exit', async () => {
    routes({
      'GET /api/v1/family-access/session': () =>
        live(
          { ...familyOwn, contextVersion: '2', activeProfile: learner },
          start + 30 * minute,
        ),
    })
    const account = started(true)
    const arm = exitOnNextNotification(account)
    await settle()
    expect(status(account)).toBe('active')
    const stop = createPreferenceStore(account, preferences()).start()
    await settle()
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
          start + 30 * minute,
        ),
      'GET /api/v1/family-access/profiles': () =>
        Response.json({ profiles: [learner] }),
    })
    arm()
    await account.confirmPicker(password)
    deliverExit()
    await settle()
    expect(status(account)).toBe('exiting')
    expect(account.getState().family).toBeNull()
    stop()
  })

  it('installs no security proof over the exit', async () => {
    const account = await openIndividual(start + 30 * minute)
    const arm = exitOnNextNotification(account)
    const stop = createPreferenceStore(account, preferences()).start()
    await settle()
    routes({
      'POST /api/v1/access/session/management-proof': () =>
        Response.json({
          proof: 'fixture-security',
          scope: 'account-security',
          expiresAt: new Date(start + 5 * minute).toISOString(),
        }),
    })
    arm()
    expect(await account.confirm(password)).not.toBe('success')
    deliverExit()
    await settle()
    expect(status(account)).toBe('exiting')
    expect(account.getState().proof).toBeNull()
    stop()
  })

  // Runs once on the next session notification, before the preference store.
  function onNextNotification(account: Account, action: () => void) {
    let armed = false
    account.subscribe(() => {
      if (!armed) return
      armed = false
      action()
    })
    return () => {
      armed = true
    }
  }

  const selected = { ...familyOwn, contextVersion: '2', activeProfile: learner }

  it('does not reopen the picker over an expiry', async () => {
    routes({
      'GET /api/v1/family-access/session': () => live(selected, start + minute),
    })
    const account = started(true)
    const arm = onNextNotification(account, () =>
      vi.setSystemTime(start + 2 * minute),
    )
    await settle()
    const stop = createPreferenceStore(account, preferences()).start()
    await settle()
    const before = requests().length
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
          start + 30 * minute,
        ),
      'GET /api/v1/family-access/profiles': () =>
        Response.json({ profiles: [learner] }),
    })
    arm()
    expect(await account.confirmPicker(password)).not.toBe('success')
    await settle()
    expect(status(account)).toBe('checking')
    expect(account.getState().family).toBeNull()
    expect(requests().slice(before)).not.toContain(
      'GET /api/v1/family-access/profiles',
    )
    stop()
  })

  it('opens the picker of a replacement login while the old binding expires', async () => {
    routes({
      'GET /api/v1/family-access/session': () =>
        live(selected, start + 30 * minute),
    })
    const account = started(true)
    await settle()
    const stop = createPreferenceStore(account, preferences()).start()
    await settle()
    const reply = deferred<Response>()
    routes({
      'POST /api/v1/family-access/login': () => reply.promise,
      'GET /api/v1/family-access/profiles': () =>
        Response.json({ profiles: [learner] }),
    })
    const login = account.login('family@classroom.test', password, false)
    // The old deadline passes before its timer runs; a new session answers.
    vi.setSystemTime(start + 31 * minute)
    reply.resolve(
      live(
        {
          accountKind: 'family',
          session: { ...familyOwn, sessionInstanceId: newer },
          managementProof: {
            proof: 'fixture-picker-2',
            scope: 'profile-picker',
            expiresAt: new Date(start + 36 * minute).toISOString(),
          },
        },
        start + 90 * minute,
      ),
    )
    expect(await login).toBe('success')
    expect(account.getState().family?.profiles).toEqual([learner])
    stop()
  })

  it('installs no security proof over an expiry', async () => {
    const account = await openIndividual(start + minute)
    const arm = onNextNotification(account, () =>
      vi.setSystemTime(start + 2 * minute),
    )
    const stop = createPreferenceStore(account, preferences()).start()
    await settle()
    routes({
      'POST /api/v1/access/session/management-proof': () =>
        Response.json({
          proof: 'fixture-security',
          scope: 'account-security',
          expiresAt: new Date(start + 5 * minute).toISOString(),
        }),
    })
    arm()
    expect(await account.confirm(password)).toBe('expired')
    expect(account.getState().proof).toBeNull()
    stop()
  })

  it('sends no family security discovery after an exit during the picker clear', async () => {
    routes({
      'GET /api/v1/family-access/session': () =>
        live(selected, start + 30 * minute),
    })
    const account = started(true)
    const arm = exitOnNextNotification(account)
    await settle()
    const stop = createPreferenceStore(account, preferences()).start()
    await settle()
    routes({
      'POST /api/v1/access/session/management-proof': () =>
        Response.json({
          proof: 'fixture-security',
          scope: 'account-security',
          expiresAt: new Date(start + 5 * minute).toISOString(),
        }),
    })
    const before = requests().length
    arm()
    expect(await account.confirm(password)).toBe('expired')
    expect(requests().slice(before)).not.toContain(
      'GET /api/v1/family-access/session',
    )
    stop()
  })
})

it('adopts no peer deadline through a stored exit', async () => {
  const account = await openIndividual(start + 30 * minute)
  localStorage.setItem(`${exitKey}:${id}`, 'pending')
  new Bus().postMessage({
    deadline: {
      sessionInstanceId: id,
      contextVersion: own.contextVersion,
      wall: start + 60 * minute,
    },
  })
  expect(status(account)).toBe('exiting')
})
