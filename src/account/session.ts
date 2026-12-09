import { flushSync } from 'react-dom'
import {
  canonicalAlias,
  createFamilyClient,
  type AliasProfile,
  type FamilyFailure,
  type FamilySession,
  type PickerAccess,
} from '../api/family-access/client'
import {
  createAccessClient,
  validSessionId,
  type ManagementProof,
  type OwnSession,
} from '../api/individual-access/client'

import type { ActivePreferenceContext } from '../profile-preferences/preferenceStore'

const exitKey = 'pudelkowo-pending-logout'
const probeKey = exitKey + '-probe'
const channelName = 'pudelkowo-access'
const activityInterval = 5 * 60_000
const proofLifetime = 5 * 60_000
const discoveryInterval = 60_000

type Status = 'checking' | 'guest' | 'active' | 'unavailable' | 'exiting'
type FamilyView = {
  contextKey: string
  profile: AliasProfile | undefined
  profiles: AliasProfile[] | null
  loading: boolean
  notice: FamilyFailure | null
}

type BoundSession = OwnSession & { family?: FamilySession }

function familyBinding(family: FamilySession): BoundSession {
  return { ...family, profileId: family.activeProfile?.profileId, family }
}

function sameContext(previous: BoundSession | null, next: BoundSession | null) {
  return (
    previous?.sessionInstanceId === next?.sessionInstanceId &&
    previous?.contextVersion === next?.contextVersion &&
    previous?.accountId === next?.accountId &&
    previous?.profileId === next?.profileId
  )
}

type State = {
  family: FamilyView | null
  status: Status
  proof: ManagementProof | null
  trusted: boolean
  hasProfile: boolean
  exitIncomplete: boolean
}
const initial: State = {
  family: null,
  status: 'checking',
  proof: null,
  trusted: false,
  hasProfile: false,
  exitIncomplete: false,
}

function persistExit(id: string) {
  try {
    localStorage.setItem(exitKey, id)
    return localStorage.getItem(exitKey) === id
  } catch {
    return false
  }
}

function pendingExit() {
  try {
    const id = localStorage.getItem(exitKey)
    return id && validSessionId(id) ? id : null
  } catch {
    return null
  }
}

export function canTrustDevice() {
  try {
    localStorage.setItem(probeKey, '1')
    const readable = localStorage.getItem(probeKey) === '1'
    localStorage.removeItem(probeKey)
    return readable
  } catch {
    return false
  }
}

export function createSession(familyEnabled = false) {
  const api = createAccessClient()
  const familyApi = familyEnabled ? createFamilyClient() : null
  let picker: PickerAccess | null = null
  let pickerTimer: ReturnType<typeof setTimeout> | undefined
  let familyRequest: AbortController | null = null
  const creationKeys = new Map<string, string>()
  let creationSessionId: string | undefined
  const listeners = new Set<() => void>()
  let state = initial
  let session: BoundSession | null = null
  let channel: BroadcastChannel | null = null
  let exit: string | null = null
  let revoking: Promise<void> | null = null
  let discovery: AbortController | null = null
  let context = new AbortController()
  let preferenceBinding: ActivePreferenceContext | null = null
  let proofTimer: ReturnType<typeof setTimeout> | undefined
  let activityAfter = 0
  let signingIn = false
  let hidden = false
  let familyResumePending = false

  function update(patch: Partial<State>) {
    state = { ...state, ...patch }
    listeners.forEach((listener) => listener())
  }

  function clearProof() {
    clearTimeout(proofTimer)
    update({ proof: null })
  }

  function clearPicker(notice: FamilyFailure | null = null) {
    clearTimeout(pickerTimer)
    picker = null
    if (state.family) {
      update({
        family: { ...state.family, profiles: null, loading: false, notice },
      })
    }
  }

  function cancelFamilyRequest() {
    familyRequest?.abort()
    familyRequest = null
  }

  function setSession(
    next: BoundSession | null,
    { preserveCreationIntent = false, suspendPreferences = false } = {},
  ) {
    if (!next && !suspendPreferences) preferenceBinding = null
    const changed = !sameContext(session, next)
    if (changed || !next) {
      context.abort()
      context = new AbortController()
      clearProof()
      cancelFamilyRequest()
      clearPicker()
    }
    if (
      !preserveCreationIntent &&
      (creationSessionId !== next?.sessionInstanceId || next?.profileId)
    ) {
      creationKeys.clear()
      creationSessionId = undefined
    }
    session = next
    if (next) {
      preferenceBinding = next.profileId
        ? {
            scope: {
              sessionInstanceId: next.sessionInstanceId,
              contextVersion: next.contextVersion,
              csrfToken: next.csrfToken,
              accountId: next.accountId,
              profileId: next.profileId,
            },
            signal: context.signal,
          }
        : null
    }
    if (next?.family) {
      const current = changed ? null : state.family
      update({
        family: {
          contextKey: [
            next.sessionInstanceId,
            next.accountId,
            next.contextVersion,
            next.profileId,
          ].join(':'),
          profile: next.family.activeProfile,
          profiles: current?.profiles ?? null,
          loading: current?.loading ?? false,
          notice: current?.notice ?? null,
        },
      })
    } else if (state.family) update({ family: null })
  }

  function publishSession(next: BoundSession) {
    setSession(next)
    update({
      status: familyResumePending ? 'checking' : 'active',
      trusted: next.trustedDevice,
      hasProfile: Boolean(next.profileId),
    })
  }

  function cancelDiscovery() {
    discovery?.abort()
    discovery = null
  }

  function finishExit(id: string) {
    if (pendingExit() === id) {
      try {
        localStorage.removeItem(exitKey)
      } catch {
        // This document has a confirmed exit even when storage became denied.
      }
    }
    exit = null
    update({ status: 'guest', exitIncomplete: false, trusted: false })
  }

  function retryExit() {
    if (!exit || revoking) return
    const id = exit
    revoking = api.logout(id).then((result) => {
      revoking = null
      if (exit !== id) {
        retryExit()
        return
      }
      if (result.ok || result.reason === 'changed') finishExit(id)
      else update({ status: 'exiting', exitIncomplete: true })
    })
  }

  function beginExit(id: string, announce: boolean) {
    familyResumePending = false
    cancelDiscovery()
    setSession(null)
    exit = id
    update({ status: 'exiting' })
    if (announce) channel?.postMessage({ exit: id })
    retryExit()
  }

  async function revalidate(conceal = false) {
    if (hidden) return
    const pending = exit ?? pendingExit()
    if (pending) {
      beginExit(pending, false)
      return
    }
    if (conceal && session?.family) {
      familyResumePending = true
      update({ status: 'checking' })
    }
    if (signingIn || familyRequest) return
    cancelDiscovery()
    const read = new AbortController()
    discovery = read
    const resume =
      familyResumePending || (state.status === 'checking' && session?.family)
    familyResumePending = false
    if (conceal) update({ status: 'checking' })
    const family = familyApi && (await familyApi.discover(read.signal))
    if (read.signal.aborted) return
    const pendingBetween = familyApi && pendingExit()
    if (pendingBetween) {
      beginExit(pendingBetween, false)
      return
    }
    const result =
      family && (family.ok || family.reason !== 'expired')
        ? family.ok
          ? { ok: true as const, value: familyBinding(family.value) }
          : family
        : await api.discover(read.signal)
    if (read.signal.aborted) return
    const pendingNow = pendingExit()
    if (pendingNow) {
      beginExit(pendingNow, false)
      return
    }
    if (resume && result.ok && picker && sameContext(session, result.value)) {
      const roster = await familyApi!.list(picker, read.signal)
      if (read.signal.aborted) return
      const pendingAfterRoster = pendingExit()
      if (pendingAfterRoster) {
        beginExit(pendingAfterRoster, false)
        return
      }
      if (!roster.ok) {
        clearPicker(roster.reason)
        if (roster.reason === 'expired' || roster.reason === 'changed') {
          setSession(null)
          void revalidate(true)
          return
        }
      } else {
        update({ family: { ...state.family!, profiles: roster.value } })
      }
    }
    discovery = null
    if (result.ok) {
      publishSession(result.value)
    } else {
      setSession(null, { suspendPreferences: result.reason === 'unavailable' })
      update({
        status: result.reason === 'expired' ? 'guest' : 'unavailable',
        trusted: false,
      })
    }
  }

  function conceal() {
    hidden = true
    familyResumePending = false
    cancelDiscovery()
    setSession(null)
    update({ status: 'checking', trusted: false })
  }

  function start() {
    hidden = false
    channel = new BroadcastChannel(channelName)
    function markHistoryEntry() {
      try {
        history.replaceState({ ...history.state, pudelkowoVisited: true }, '')
        return true
      } catch {
        return false
      }
    }
    let tracksHistory = markHistoryEntry()
    function onMessage(event: MessageEvent) {
      const id: unknown = event.data?.exit
      if (typeof id === 'string' && validSessionId(id)) beginExit(id, false)
      else if (event.data === 'changed') {
        if (familyApi) {
          cancelDiscovery()
          // Also retire proof and in-flight work when the server version is unchanged.
          flushSync(() => {
            update({ status: 'checking' })
            setSession(null, { preserveCreationIntent: true })
          })
        } else {
          preferenceBinding = null
        }
        void revalidate(true)
      }
    }
    function onStorage(event: StorageEvent) {
      if (
        event.key === exitKey &&
        event.newValue &&
        validSessionId(event.newValue)
      ) {
        beginExit(event.newValue, false)
      }
    }
    function onHide() {
      flushSync(conceal)
    }
    function onShow(event: PageTransitionEvent) {
      if (event.persisted) {
        hidden = false
        void revalidate(true)
      }
    }
    function onFocus() {
      if (document.visibilityState !== 'visible') return
      if (session || navigator.onLine) flushSync(() => void revalidate(true))
    }
    function onHistory(event: PopStateEvent) {
      // New fragment entries have no state. Back and Forward restore the
      // marker recorded when this document first visited the entry.
      if (tracksHistory && !event.state?.pudelkowoVisited) {
        tracksHistory = markHistoryEntry()
        if (tracksHistory) return
      }
      if (session) flushSync(() => void revalidate(true))
    }
    function onOnline() {
      void revalidate(true)
    }
    channel.addEventListener('message', onMessage)
    window.addEventListener('storage', onStorage)
    window.addEventListener('pagehide', onHide)
    window.addEventListener('pageshow', onShow)
    window.addEventListener('focus', onFocus)
    window.addEventListener('popstate', onHistory)
    window.addEventListener('online', onOnline)
    document.addEventListener('visibilitychange', onFocus)
    const timer = setInterval(() => {
      if (session && document.visibilityState === 'visible') void revalidate()
    }, discoveryInterval)
    void revalidate(true)
    return () => {
      channel?.close()
      channel = null
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('pagehide', onHide)
      window.removeEventListener('pageshow', onShow)
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('popstate', onHistory)
      window.removeEventListener('online', onOnline)
      document.removeEventListener('visibilitychange', onFocus)
      clearInterval(timer)
      conceal()
    }
  }

  function privateFailure(reason: string) {
    if (reason === 'expired' || reason === 'changed') {
      setSession(null, { preserveCreationIntent: reason === 'changed' })
      void revalidate(true)
    }
    if (reason === 'proof') clearProof()
  }

  function familyFailure(reason: FamilyFailure) {
    if (reason === 'proof') clearPicker(reason)
    privateFailure(reason)
  }

  function beginFamilyRequest() {
    if (familyRequest) return null
    cancelDiscovery()
    familyRequest = new AbortController()
    return familyRequest
  }

  function resumeAfterRequest() {
    if (familyResumePending)
      queueMicrotask(() => {
        if (familyResumePending) void revalidate(true)
      })
  }

  function finishFamilyRequest() {
    familyRequest = null
    resumeAfterRequest()
  }

  function nextContext(
    next: FamilySession,
    previous: FamilySession,
    advance: boolean,
  ) {
    return (
      next.sessionInstanceId === previous.sessionInstanceId &&
      next.accountId === previous.accountId &&
      BigInt(next.contextVersion) ===
        BigInt(previous.contextVersion) + BigInt(advance)
    )
  }

  async function openPicker(access: PickerAccess) {
    clearProof()
    clearPicker()
    publishSession(familyBinding(access.session))
    channel?.postMessage('changed')
    picker = access
    // The timer is relative to receipt. Only the server knows the actual deadline.
    pickerTimer = setTimeout(() => {
      cancelDiscovery()
      cancelFamilyRequest()
      clearPicker('proof')
      // Selection may have succeeded before its response was interrupted.
      void revalidate(state.status === 'checking')
    }, proofLifetime)
    update({
      family: {
        ...state.family!,
        profile: undefined,
        profiles: null,
        loading: true,
        notice: null,
      },
    })
    return readPicker(access, beginFamilyRequest()!)
  }

  async function readPicker(access: PickerAccess, controller: AbortController) {
    const result = await familyApi!.list(access, controller.signal)
    if (controller.signal.aborted) return 'changed'
    finishFamilyRequest()
    if (!result.ok) {
      clearPicker(result.reason)
      privateFailure(result.reason)
      return result.reason
    }
    update({
      family: {
        ...state.family!,
        profile: undefined,
        profiles: result.value,
        loading: false,
        notice: null,
      },
    })
    return 'success'
  }

  return {
    api,
    familyApi,
    start,
    revalidate,
    getState: () => state,
    preferenceContext(): ActivePreferenceContext | 'suspended' | null {
      if (!preferenceBinding) return null
      return state.status === 'active' && !preferenceBinding.signal.aborted
        ? preferenceBinding
        : 'suspended'
    },
    rediscoverPreferences() {
      void revalidate(true)
    },
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    async login(email: string, password: string, trust: boolean) {
      if (signingIn || exit || pendingExit()) return 'unavailable'
      signingIn = true
      cancelDiscovery()
      const current = context.signal
      const trustDevice = trust && canTrustDevice()
      const result = familyApi
        ? await familyApi.login(email, password, trustDevice)
        : await api.login(email, password, trustDevice)
      signingIn = false
      resumeAfterRequest()
      if (hidden) return 'unavailable'
      if (current.aborted) {
        void revalidate(true)
        return 'unavailable'
      }
      if (!result.ok) return result.reason
      const signedIn = result.value
      if ('accountKind' in signedIn && signedIn.accountKind === 'family') {
        return openPicker(signedIn)
      }
      publishSession('accountKind' in signedIn ? signedIn.session : signedIn)
      channel?.postMessage('changed')
      return 'success'
    },
    async confirmPicker(password: string) {
      const own = session?.family
      if (!familyApi || !own || state.status !== 'active') return 'expired'
      const controller = beginFamilyRequest()
      if (!controller) return 'unavailable'
      const result = await familyApi.confirm(own, password, controller.signal)
      if (controller.signal.aborted) return 'changed'
      finishFamilyRequest()
      if (
        result.ok &&
        nextContext(result.value.session, own, Boolean(own.activeProfile))
      ) {
        return openPicker(result.value)
      }
      const reason = result.ok ? 'unavailable' : result.reason
      familyFailure(reason)
      if (reason === 'unavailable') {
        // The confirmation may have committed even if its response was lost.
        clearPicker()
        void revalidate()
      }
      return reason
    },
    async createAlias(value: string) {
      if (!picker || state.status !== 'active' || !state.family?.profiles)
        return 'proof'
      const alias = canonicalAlias(value)
      if (!alias) return 'unavailable'
      const controller = beginFamilyRequest()
      if (!controller) return 'unavailable'
      const previous = creationKeys.get(alias)
      const key = previous ?? crypto.randomUUID()
      creationSessionId = picker.session.sessionInstanceId
      creationKeys.set(alias, key)
      const result = await familyApi!.create(
        picker,
        alias,
        key,
        Boolean(previous),
        controller.signal,
      )
      if (controller.signal.aborted) return 'changed'
      if (!result.ok) {
        finishFamilyRequest()
        familyFailure(result.reason)
        return result.reason
      }
      const refreshed = await readPicker(picker!, controller)
      if (refreshed === 'success') creationKeys.delete(alias)
      return refreshed
    },
    async selectAlias(profileId: string) {
      if (!picker || state.status !== 'active' || !state.family?.profiles)
        return 'proof'
      const controller = beginFamilyRequest()
      if (!controller) return 'unavailable'
      const access = picker
      const result = await familyApi!.select(
        access,
        profileId,
        controller.signal,
      )
      if (controller.signal.aborted) return 'changed'
      finishFamilyRequest()
      if (
        result.ok &&
        result.value.activeProfile?.profileId === profileId &&
        nextContext(result.value, access.session, true)
      ) {
        publishSession(familyBinding(result.value))
        channel?.postMessage('changed')
        return 'success'
      }
      const reason = result.ok ? 'unavailable' : result.reason
      familyFailure(reason)
      if (reason === 'unavailable') {
        clearPicker(reason)
        void revalidate()
      }
      return reason
    },
    credentialsChanged() {
      setSession(null)
      void revalidate()
      channel?.postMessage('changed')
    },
    logout() {
      if (!session) return
      const id = session.sessionInstanceId
      const stored = persistExit(id)
      update({ exitIncomplete: !stored })
      beginExit(id, true)
    },
    async activity(event: Event) {
      if (
        !session?.profileId ||
        (session.family && state.status !== 'active') ||
        !event.isTrusted ||
        document.visibilityState !== 'visible' ||
        !navigator.onLine ||
        Date.now() < activityAfter
      )
        return
      activityAfter = Date.now() + activityInterval
      const signal = context.signal
      const result = await api.activity(session, signal)
      if (!signal.aborted && !result.ok) privateFailure(result.reason)
    },
    dismissSecurity() {
      cancelFamilyRequest()
      resumeAfterRequest()
      clearProof()
    },
    async confirm(password: string) {
      const own = session
      if (!own || state.status !== 'active' || (!own.family && !own.profileId))
        return 'expired'
      const controller = own.family ? beginFamilyRequest() : null
      if (own.family && !controller) return 'unavailable'
      const signal = controller?.signal ?? context.signal
      const result = await api.confirm(own, password, signal)
      if (signal.aborted) return 'expired'
      if (!result.ok) {
        if (controller) finishFamilyRequest()
        privateFailure(result.reason)
        if (controller && result.reason === 'unavailable') {
          clearPicker()
          void revalidate()
        }
        return result.reason
      }
      const receivedAt = performance.now()
      if (own.family) {
        clearPicker()
        channel?.postMessage('changed')
        const found = await familyApi!.discover(signal)
        if (signal.aborted) return 'expired'
        finishFamilyRequest()
        if (
          !found.ok ||
          found.value.activeProfile ||
          !nextContext(found.value, own.family, Boolean(own.profileId))
        ) {
          setSession(null)
          void revalidate(true)
          return 'changed'
        }
        publishSession(familyBinding(found.value))
      }
      const remaining = own.family
        ? proofLifetime - (performance.now() - receivedAt)
        : Date.parse(result.value.expiresAt) - Date.now()
      if (remaining <= 0) return 'proof'
      clearProof()
      update({ proof: result.value })
      proofTimer = setTimeout(clearProof, Math.min(remaining, proofLifetime))
      return 'success'
    },
    async revoke(password: string) {
      if (
        !session ||
        (!session.family && !session.profileId) ||
        state.status !== 'active' ||
        !state.proof
      )
        return 'proof'
      const controller = session.family ? beginFamilyRequest() : null
      if (session.family && !controller) return 'unavailable'
      const signal = controller?.signal ?? context.signal
      const result = await api.revoke(session, state.proof, password, signal)
      if (signal.aborted) return 'expired'
      if (controller) finishFamilyRequest()
      if (!result.ok) {
        privateFailure(result.reason)
        return result.reason
      }
      channel?.postMessage('changed')
      return 'success'
    },
  }
}

export type Session = ReturnType<typeof createSession>
