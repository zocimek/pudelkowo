import { flushSync } from 'react-dom'
import {
  createAccessClient,
  validSessionId,
  type ManagementProof,
  type OwnSession,
} from '../api/individual-access/client'

const exitKey = 'pudelkowo-pending-logout'
const exitPrefix = exitKey + ':'
const exitValue = 'pending'
const probeKey = exitKey + '-probe'
const channelName = 'pudelkowo-access'
const activityInterval = 5 * 60_000
const discoveryInterval = 60_000

type Status = 'checking' | 'guest' | 'active' | 'unavailable' | 'exiting'
type State = {
  status: Status
  proof: ManagementProof | null
  trusted: boolean
  hasProfile: boolean
  exitMemoryOnly: boolean
  exitTrustedDevice: boolean | null
  contextGeneration: number
}
const initial: State = {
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

export function createSession() {
  const api = createAccessClient()
  const listeners = new Set<() => void>()
  let state = initial
  let session: OwnSession | null = null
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
  let proofTimer: ReturnType<typeof setTimeout> | undefined
  let activityAfter = 0
  let signingIn = false
  let hidden = false

  function update(patch: Partial<State>) {
    state = { ...state, ...patch }
    listeners.forEach((listener) => listener())
  }

  function clearProof() {
    clearTimeout(proofTimer)
    update({ proof: null })
  }

  function setSession(next: OwnSession | null) {
    if (
      !next ||
      session?.sessionInstanceId !== next.sessionInstanceId ||
      session?.contextVersion !== next.contextVersion ||
      session?.accountId !== next.accountId ||
      session?.profileId !== next.profileId
    ) {
      context.abort()
      context = new AbortController()
      clearTimeout(proofTimer)
      state = {
        ...state,
        proof: null,
        contextGeneration: state.contextGeneration + 1,
      }
      activityAfter = 0
    }
    session = next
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
    if (signingIn) return
    cancelDiscovery()
    const read = new AbortController()
    discovery = read
    if (conceal) update({ status: 'checking' })
    const result = await api.discover(read.signal)
    if (read.signal.aborted) return
    discovery = null
    if (resumeExit()) return
    if (result.ok && !resolved.has(result.value.sessionInstanceId)) {
      setSession(result.value)
      update({
        status: 'active',
        trusted: result.value.trustedDevice,
        hasProfile: Boolean(result.value.profileId),
      })
    } else {
      setSession(null)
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
    cancelDiscovery()
    setSession(null)
    if (!pending.size)
      update({ status: 'checking', trusted: false, hasProfile: false })
  }

  function start() {
    hidden = false
    channel = openChannel()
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
        resume()
      }
    }
    function onStorage(event: StorageEvent) {
      const id = storageExitId(event.key, event.newValue)
      if (id) {
        flushSync(() => recordExit(id, true))
        retryExit()
      }
    }
    function resume() {
      flushSync(() => void revalidate(true))
    }
    function onHide() {
      flushSync(conceal)
    }
    function onShow(event: PageTransitionEvent) {
      if (event.persisted) {
        hidden = false
        resume()
      }
    }
    function onFocus() {
      if (document.visibilityState === 'visible') resume()
    }
    function onHistory() {
      if (session) onFocus()
    }
    channel?.addEventListener('message', onMessage)
    window.addEventListener('storage', onStorage)
    window.addEventListener('pagehide', onHide)
    window.addEventListener('pageshow', onShow)
    window.addEventListener('focus', onFocus)
    window.addEventListener('popstate', onHistory)
    window.addEventListener('online', resume)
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
      window.removeEventListener('online', resume)
      document.removeEventListener('visibilitychange', onFocus)
      clearInterval(timer)
      conceal()
    }
  }

  function privateFailure(reason: string) {
    if (reason === 'expired' || reason === 'changed') {
      setSession(null)
      void revalidate(true)
    }
    if (reason === 'proof') clearProof()
  }

  return {
    api,
    start,
    revalidate,
    getState: () => state,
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
      const result = await api.login(email, password, trust && canTrustDevice())
      signingIn = false
      if (result.ok) channel?.postMessage('changed')
      if (hidden) return 'unavailable'
      const exiting = resumeExit()
      if (exiting) discoverAfterExit ||= result.ok
      else if (current.aborted) void revalidate(true)
      if (exiting || current.aborted) return 'unavailable'
      if (!result.ok) return result.reason
      setSession(result.value)
      update({
        status: 'active',
        trusted: result.value.trustedDevice,
        hasProfile: Boolean(result.value.profileId),
      })
      return 'success'
    },
    credentialsChanged() {
      setSession(null)
      void revalidate(true)
      channel?.postMessage('changed')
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
    async confirm(password: string) {
      if (!session?.profileId || state.status !== 'active') return 'expired'
      const signal = context.signal
      const result = await api.confirm(session, password, signal)
      if (signal.aborted) return 'expired'
      if (!result.ok) {
        privateFailure(result.reason)
        return result.reason
      }
      const remaining = Date.parse(result.value.expiresAt) - Date.now()
      if (remaining <= 0) return 'proof'
      clearProof()
      update({ proof: result.value })
      proofTimer = setTimeout(clearProof, Math.min(remaining, activityInterval))
      return 'success'
    },
    async revoke(password: string) {
      if (!session?.profileId || state.status !== 'active' || !state.proof)
        return 'proof'
      const signal = context.signal
      const result = await api.revoke(session, state.proof, password, signal)
      if (signal.aborted) return 'expired'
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
