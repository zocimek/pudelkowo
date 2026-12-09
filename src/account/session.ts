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
const exitPrefix = exitKey + ':'
const exitValue = 'pending'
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
  exitMemoryOnly: boolean
  exitTrustedDevice: boolean | null
  contextGeneration: number
}
const initial: State = {
  family: null,
  status: 'checking',
  proof: null,
  trusted: false,
  hasProfile: false,
  exitMemoryOnly: false,
  exitTrustedDevice: null,
  contextGeneration: 0,
}

function persistExit(id: string) {
  try {
    localStorage.setItem(exitPrefix + id, exitValue)
    return localStorage.getItem(exitPrefix + id) === exitValue
  } catch {
    return false
  }
}

function storedExits() {
  const ids = new Set<string>()
  try {
    // The individual-access build wrote one unscoped marker.
    const legacy = localStorage.getItem(exitKey)
    if (legacy && validSessionId(legacy)) ids.add(legacy)
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index)
      if (!key?.startsWith(exitPrefix)) continue
      const id = storageExitId(key, localStorage.getItem(key))
      if (id) ids.add(id)
    }
  } catch {
    // Known intents remain in memory when storage becomes inaccessible.
  }
  return ids
}

function storageExitId(key: string | null, value: string | null) {
  if (key === exitKey && value && validSessionId(value)) return value
  if (key?.startsWith(exitPrefix) && value === exitValue) {
    const id = key.slice(exitPrefix.length)
    if (validSessionId(id)) return id
  }
  return null
}

function removeStoredExit(id: string) {
  try {
    localStorage.removeItem(exitPrefix + id)
    if (localStorage.getItem(exitKey) === id) localStorage.removeItem(exitKey)
  } catch {
    // A confirmed exit stays confirmed in this document.
  }
}

function openChannel() {
  try {
    return new BroadcastChannel(channelName)
  } catch {
    // Storage events still carry durable logout intent.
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
  const pending = new Map<
    string,
    { durable: boolean; trustedDevice: boolean | null }
  >()
  const revoking = new Set<string>()
  const resolved = new Set<string>()
  let discoverAfterExit = false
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

  function announceChange(changed = true) {
    if (changed) channel?.postMessage('changed')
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
    const changed = !sameContext(session, next)
    if (changed || !next) {
      if (!suspendPreferences) preferenceBinding = null
      context.abort()
      context = new AbortController()
      clearTimeout(proofTimer)
      clearTimeout(pickerTimer)
      picker = null
      state = {
        ...state,
        proof: null,
        family: null,
        contextGeneration: state.contextGeneration + 1,
      }
      activityAfter = 0
      cancelFamilyRequest()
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
      const current = state.family
      state = {
        ...state,
        family: {
          contextKey: `family:${state.contextGeneration}`,
          profile: next.family.activeProfile,
          profiles: current?.profiles ?? null,
          loading: current?.loading ?? false,
          notice: current?.notice ?? null,
        },
      }
    }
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
    resolved.add(id)
    if (!pending.delete(id)) {
      if (session?.sessionInstanceId === id) {
        setSession(null)
        update({ status: 'guest', trusted: false, hasProfile: false })
      }
      return
    }
    if (pending.size) {
      showExit()
      return
    }
    if (resumeExit()) return
    const restore = discoverAfterExit && !hidden
    discoverAfterExit = false
    update({
      status: restore ? 'checking' : 'guest',
      exitMemoryOnly: false,
      exitTrustedDevice: null,
    })
    if (restore) void revalidate()
  }

  function retryExit() {
    for (const id of pending.keys()) {
      if (revoking.has(id)) continue
      revoking.add(id)
      void api.logout(id).then((result) => {
        revoking.delete(id)
        if (!pending.has(id)) return
        if (result.ok || result.reason === 'changed') {
          removeStoredExit(id)
          channel?.postMessage({ exited: id })
          // A conflict means this browser no longer holds the expected cookie.
          // Resolve only that intent. Any replacement follows normal sign-in
          // or discovery, independently of this logout result.
          finishExit(id)
        }
      })
    }
  }

  function showExit() {
    const restoreRisks = [...pending.values()]
      .filter(({ durable }) => !durable)
      .map(({ trustedDevice }) => trustedDevice)
    update({
      status: 'exiting',
      trusted: false,
      hasProfile: false,
      exitMemoryOnly: restoreRisks.length > 0,
      exitTrustedDevice: restoreRisks.includes(true)
        ? true
        : restoreRisks.includes(null)
          ? null
          : (restoreRisks[0] ?? null),
    })
  }

  function recordExit(
    id: string,
    durable: boolean,
    reportedTrust: unknown = null,
  ) {
    if (resolved.has(id)) return
    const current = pending.get(id)
    const trustedDevice =
      current?.trustedDevice ??
      (session?.sessionInstanceId === id ? session.trustedDevice : null) ??
      (typeof reportedTrust === 'boolean' ? reportedTrust : null)
    if (current) {
      if (
        (durable && !current.durable) ||
        trustedDevice !== current.trustedDevice
      ) {
        pending.set(id, { durable: current.durable || durable, trustedDevice })
        showExit()
      }
      return
    }
    familyResumePending = false
    cancelDiscovery()
    setSession(null)
    pending.set(id, { durable, trustedDevice })
    showExit()
  }

  function resumeExit() {
    for (const id of storedExits()) recordExit(id, true)
    if (!pending.size) return false
    retryExit()
    return true
  }

  async function revalidate(conceal = false) {
    if (hidden) return
    if (resumeExit()) return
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
    if (familyApi && resumeExit()) return
    const result =
      family && (family.ok || family.reason !== 'expired')
        ? family.ok
          ? { ok: true as const, value: familyBinding(family.value) }
          : family
        : await api.discover(read.signal)
    if (retired(read.signal)) return
    const authorized =
      result.ok && !resolved.has(result.value.sessionInstanceId)
    if (resume && authorized && picker && sameContext(session, result.value)) {
      const roster = await familyApi!.list(picker, read.signal)
      if (retired(read.signal)) return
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
    if (authorized) {
      publishSession(result.value)
    } else {
      if (
        !conceal &&
        state.status === 'guest' &&
        !result.ok &&
        (result.reason === 'unavailable' || result.reason === 'throttled')
      )
        return
      setSession(null, {
        suspendPreferences: !result.ok && result.reason === 'unavailable',
      })
      update({
        status:
          result.ok || result.reason === 'expired' ? 'guest' : 'unavailable',
        trusted: false,
        hasProfile: false,
      })
    }
  }

  function conceal() {
    hidden = true
    familyResumePending = false
    cancelDiscovery()
    setSession(null)
    if (!pending.size)
      update({ status: 'checking', trusted: false, hasProfile: false })
  }

  function start() {
    hidden = false
    channel = openChannel()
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
      const exited: unknown = event.data?.exited
      if (typeof id === 'string' && validSessionId(id)) {
        flushSync(() =>
          recordExit(id, storedExits().has(id), event.data?.trustedDevice),
        )
        retryExit()
      } else if (typeof exited === 'string' && validSessionId(exited)) {
        flushSync(() => finishExit(exited))
      } else if (event.data === 'changed') {
        if (pending.size) discoverAfterExit = true
        flushSync(() => {
          if (familyApi && !pending.size) {
            cancelDiscovery()
            // A peer may have replaced management proof without changing the version.
            // A language edit survives until rediscovery confirms the same scope.
            setSession(null, {
              preserveCreationIntent: true,
              suspendPreferences: true,
            })
            update({ status: 'checking', trusted: false, hasProfile: false })
          }
          void revalidate(true)
        })
      }
    }
    function onStorage(event: StorageEvent) {
      const id = storageExitId(event.key, event.newValue)
      if (id) {
        flushSync(() => recordExit(id, true))
        retryExit()
      }
    }
    function refreshAccess() {
      flushSync(() => void revalidate(state.status !== 'guest'))
    }
    function onHide() {
      flushSync(conceal)
    }
    function onShow(event: PageTransitionEvent) {
      if (event.persisted) {
        hidden = false
        flushSync(() => void revalidate(true))
      }
    }
    function onFocus() {
      if (document.visibilityState !== 'visible') return
      if (session || pending.size || navigator.onLine) {
        refreshAccess()
      }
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
    channel?.addEventListener('message', onMessage)
    window.addEventListener('storage', onStorage)
    window.addEventListener('pagehide', onHide)
    window.addEventListener('pageshow', onShow)
    window.addEventListener('focus', onFocus)
    window.addEventListener('popstate', onHistory)
    window.addEventListener('online', refreshAccess)
    document.addEventListener('visibilitychange', onFocus)
    const timer = setInterval(() => {
      if (pending.size) {
        if (!hidden && navigator.onLine) resumeExit()
      } else if (session && document.visibilityState === 'visible') {
        void revalidate()
      }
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
      window.removeEventListener('online', refreshAccess)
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

  function retired(signal: AbortSignal) {
    return signal.aborted || resumeExit()
  }

  async function readPicker(access: PickerAccess, controller: AbortController) {
    const result = await familyApi!.list(access, controller.signal)
    if (retired(controller.signal)) return 'changed'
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
      if (hidden || signingIn || resumeExit()) return 'unavailable'
      signingIn = true
      cancelDiscovery()
      const current = context.signal
      const trustDevice = trust && canTrustDevice()
      const result = familyApi
        ? await familyApi.login(email, password, trustDevice)
        : await api.login(email, password, trustDevice)
      signingIn = false
      announceChange(result.ok)
      if (hidden) return 'unavailable'
      resumeAfterRequest()
      if (resumeExit()) {
        if (result.ok) discoverAfterExit = true
        return 'unavailable'
      }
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
      return 'success'
    },
    async confirmPicker(password: string) {
      const own = session?.family
      if (!familyApi || !own || state.status !== 'active') return 'expired'
      const controller = beginFamilyRequest()
      if (!controller) return 'unavailable'
      const result = await familyApi.confirm(own, password, controller.signal)
      if (retired(controller.signal)) return 'changed'
      finishFamilyRequest()
      if (
        result.ok &&
        nextContext(result.value.session, own, Boolean(own.activeProfile))
      ) {
        announceChange()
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
      if (retired(controller.signal)) return 'changed'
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
      if (retired(controller.signal)) return 'changed'
      finishFamilyRequest()
      if (
        result.ok &&
        result.value.activeProfile?.profileId === profileId &&
        nextContext(result.value, access.session, true)
      ) {
        publishSession(familyBinding(result.value))
        announceChange()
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
      void revalidate(true)
      announceChange()
    },
    logout() {
      if (!session) return
      const { sessionInstanceId: id, trustedDevice } = session
      recordExit(id, persistExit(id))
      channel?.postMessage({ exit: id, trustedDevice })
      resumeExit()
    },
    async activity(event: Event) {
      if (
        state.status !== 'active' ||
        !session?.profileId ||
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
      if (retired(signal)) return 'expired'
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
        announceChange()
        const found = await familyApi!.discover(signal)
        if (retired(signal)) return 'expired'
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
      if (retired(signal)) return 'expired'
      if (controller) finishFamilyRequest()
      if (!result.ok) {
        privateFailure(result.reason)
        return result.reason
      }
      announceChange()
      return 'success'
    },
  }
}

export type Session = ReturnType<typeof createSession>
