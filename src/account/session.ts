import { flushSync } from 'react-dom'
import {
  createAccessClient,
  validSessionId,
  type ManagementProof,
  type OwnSession,
} from '../api/individual-access/client'

const exitKey = 'pudelkowo-pending-logout'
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
  exitIncomplete: boolean
  // Changes whenever the session or its context changes; keys private UI.
  generation: number
}
const initial: State = {
  status: 'checking',
  proof: null,
  trusted: false,
  hasProfile: false,
  exitIncomplete: false,
  generation: 0,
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

export function createSession() {
  const api = createAccessClient()
  const listeners = new Set<() => void>()
  let state = initial
  let session: OwnSession | null = null
  let channel: BroadcastChannel | null = null
  let exit: string | null = null
  let revoking: Promise<void> | null = null
  let discovery: AbortController | null = null
  let context = new AbortController()
  let proofTimer: ReturnType<typeof setTimeout> | undefined
  let activityAfter = 0
  let signingIn = false
  let hidden = false
  // Counts cross-tab credential changes and exits; a login reply that
  // straddles one is stale and must not restore private state.
  let transitions = 0
  // A discarded login may have issued a newer session; look for it once the
  // overlapping exit of the older session resolves.
  let rediscover = false
  // Exits the service acknowledged to this document. A marker storage refused
  // to remove, or a delayed notice, must not send their revocation again.
  const acknowledged = new Set<string>()

  function outstandingExit() {
    const id = pendingExit()
    return id && !acknowledged.has(id) ? id : null
  }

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
      session?.sessionInstanceId !== next?.sessionInstanceId ||
      session?.contextVersion !== next?.contextVersion ||
      session?.accountId !== next?.accountId ||
      session?.profileId !== next?.profileId
    ) {
      context.abort()
      context = new AbortController()
      clearTimeout(proofTimer)
      update({ proof: null, generation: state.generation + 1 })
    }
    session = next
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
    acknowledged.add(id)
    exit = null
    update({ status: 'guest', exitIncomplete: false, trusted: false })
    if (rediscover) void revalidate(true)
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
      if (!result.ok && result.reason !== 'changed') {
        update({ status: 'exiting', exitIncomplete: true })
        return
      }
      // A conflict means the cookie now belongs to another live session.
      // The older exit is complete; show whichever session the service has.
      if (!result.ok) rediscover = true
      finishExit(id)
    })
  }

  function beginExit(id: string, announce: boolean) {
    if (acknowledged.has(id)) return
    transitions++
    cancelDiscovery()
    setSession(null)
    exit = id
    update({ status: 'exiting' })
    if (announce) channel?.postMessage({ exit: id })
    retryExit()
  }

  async function revalidate(conceal = false) {
    if (hidden) return
    const pending = exit ?? outstandingExit()
    if (pending) {
      beginExit(pending, false)
      return
    }
    if (signingIn) return
    rediscover = false
    cancelDiscovery()
    const read = new AbortController()
    discovery = read
    if (conceal) update({ status: 'checking' })
    const result = await api.discover(read.signal)
    if (read.signal.aborted) return
    discovery = null
    const pendingNow = outstandingExit()
    if (pendingNow) {
      beginExit(pendingNow, false)
      return
    }
    if (result.ok) {
      setSession(result.value)
      update({
        status: 'active',
        trusted: result.value.trustedDevice,
        hasProfile: Boolean(result.value.profileId),
      })
    } else {
      setSession(null)
      update({
        status: result.reason === 'expired' ? 'guest' : 'unavailable',
        trusted: false,
      })
    }
  }

  function conceal() {
    hidden = true
    transitions++
    cancelDiscovery()
    setSession(null)
    update({ status: 'checking', trusted: false })
  }

  function start() {
    hidden = false
    channel = new BroadcastChannel(channelName)
    function onMessage(event: MessageEvent) {
      const id: unknown = event.data?.exit
      if (typeof id === 'string' && validSessionId(id)) beginExit(id, false)
      else if (event.data === 'changed') {
        transitions++
        // A newer session may exist; look for it after a pending exit ends.
        if (exit) rediscover = true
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
      if (document.visibilityState === 'visible' && navigator.onLine)
        void revalidate(true)
    }
    function onHistory() {
      if (session) onFocus()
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
      if (signingIn || exit || outstandingExit()) return 'unavailable'
      signingIn = true
      cancelDiscovery()
      const current = context.signal
      const before = transitions
      const result = await api.login(email, password, trust && canTrustDevice())
      signingIn = false
      if (
        hidden ||
        current.aborted ||
        transitions !== before ||
        outstandingExit()
      ) {
        // Only the service knows whether a session survived the change, and
        // any discovery deferred during sign-in still has to run.
        rediscover = true
        void revalidate(true)
        return result.ok ? 'unavailable' : result.reason
      }
      if (!result.ok) return result.reason
      setSession(result.value)
      update({
        status: 'active',
        trusted: result.value.trustedDevice,
        hasProfile: Boolean(result.value.profileId),
      })
      channel?.postMessage('changed')
      return 'success'
    },
    credentialsChanged() {
      transitions++
      setSession(null)
      update({ status: 'checking', trusted: false })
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
