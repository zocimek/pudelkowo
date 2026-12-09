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
  type Deadline,
  type ManagementProof,
  type OwnSession,
} from '../api/individual-access/client'

const exitKey = 'pudelkowo-pending-logout'
const probeKey = exitKey + '-probe'
const channelName = 'pudelkowo-access'
const activityInterval = 5 * 60_000
const proofLifetime = 5 * 60_000
const discoveryInterval = 60_000
// Browsers cap one timer's delay near 24.8 days; trusted lifetimes can be longer.
const expiryChunk = 60 * 60_000
// carried marks a deadline taken over from an earlier context of the same session.
type Bound = Deadline & { id: string; version: string; carried?: boolean }
function arrived(deadline: Deadline | undefined) {
  return (
    deadline !== undefined &&
    (Date.now() >= deadline.wall || performance.now() >= deadline.mono)
  )
}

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
  // Changes whenever the session or its context changes; keys private UI.
  generation: number
}
const initial: State = {
  family: null,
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
  let proofTimer: ReturnType<typeof setTimeout> | undefined
  let activityAfter = 0
  // The known end of the current binding, replaced as a whole generation.
  let known: Bound | null = null
  let expiryGeneration = 0
  let lastWall = 0
  let lastMono = 0
  let signingIn = false
  let hidden = false
  let familyResumePending = false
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

  function retire() {
    known = null
    expiryGeneration++
  }

  // Reads both clocks. A wall clock that moved backward or a monotonic reading
  // that did not advance means the time since the last look cannot be trusted.
  function overdue() {
    if (!known) return false
    const wall = Date.now()
    const mono = performance.now()
    const unverified = wall < lastWall || !(mono >= lastMono)
    lastWall = wall
    lastMono = mono
    return unverified || wall >= known.wall || mono >= known.mono
  }

  function arm(bound: Bound) {
    const generation = expiryGeneration
    const remaining = Math.min(
      bound.wall - Date.now(),
      bound.mono - performance.now(),
    )
    setTimeout(
      () => {
        if (generation !== expiryGeneration) return
        if (overdue()) expire()
        else arm(bound)
      },
      Math.min(Math.max(remaining, 0), expiryChunk),
    )
  }

  function begin(next: Bound) {
    known = next
    expiryGeneration++
    lastWall = Date.now()
    lastMono = performance.now()
    arm(next)
  }

  // Adopts the deadline of a response for the session just applied. A new
  // binding always replaces the old one; the same binding only moves later.
  function adopt(next: OwnSession, deadline: Deadline | undefined) {
    if (!deadline) {
      // The header is optional. A deadline already learned for this session
      // instance stays a conservative bound; another session has none.
      if (known?.id !== next.sessionInstanceId) retire()
      return
    }
    const id = next.sessionInstanceId
    const version = next.contextVersion
    // A carried deadline yields to the first one its new context reports.
    const current =
      known?.id === id && known.version === version && !known.carried
        ? known
        : null
    if (current && deadline.wall <= current.wall) return
    begin({ ...deadline, id, version })
    if (current)
      channel?.postMessage({
        deadline: {
          sessionInstanceId: id,
          contextVersion: version,
          wall: deadline.wall,
        },
      })
  }

  function adoptNotice(raw: unknown) {
    const notice = raw as Record<string, unknown> | null | undefined
    if (
      !session ||
      notice?.sessionInstanceId !== session.sessionInstanceId ||
      notice.contextVersion !== session.contextVersion ||
      typeof notice.wall !== 'number' ||
      !Number.isFinite(notice.wall)
    )
      return
    // A notice queued behind the delayed timer must not replace an old
    // deadline that has already passed.
    if (expireIfOverdue()) return
    if (known && notice.wall <= known.wall) return
    const { sessionInstanceId: id, contextVersion: version } = session
    begin({
      wall: notice.wall,
      mono: performance.now() + (notice.wall - Date.now()),
      id,
      version,
    })
  }

  // Conceal at the deadline without waiting for any request, then revalidate
  // through the same passive discovery the other triggers use.
  function expire() {
    // Commit the concealment before the request so no private control is
    // still mounted when discovery starts.
    flushSync(withdraw)
    if (document.visibilityState === 'visible' && navigator.onLine)
      void revalidate(true)
  }

  // True while private UI may be mounted: a bound session, a sign-in whose
  // reply may still bind one, or an active view whose session was just cleared
  // by an invalidation and has not been replaced by a settled status yet.
  function privateShown() {
    return session !== null || signingIn || state.status === 'active'
  }

  function withdraw() {
    // Only a private view is concealed; a guest draft has nothing to hide and
    // keeps its form.
    const wasPrivate = privateShown()
    transitions++
    familyResumePending = false
    cancelDiscovery()
    setSession(null)
    update(wasPrivate ? { status: 'checking', trusted: false } : {})
  }

  function conceal() {
    hidden = true
    withdraw()
  }

  function expireIfOverdue() {
    const late = overdue()
    if (late) expire()
    return late
  }

  // A reply whose own deadline already passed is an expired session. The
  // cookie already belongs to it: retire the old binding and tell other tabs,
  // but render nothing private.
  function expiredOnArrival(deadline: Deadline | undefined) {
    if (!arrived(deadline)) return false
    transitions++
    retire()
    setSession(null)
    update({ status: 'guest', trusted: false })
    channel?.postMessage('changed')
    return true
  }

  // A family transition either reports its own deadline or inherits the one
  // carried from its previous context; it is never shown past either.
  function staleTransition(deadline: Deadline | undefined) {
    return deadline ? expiredOnArrival(deadline) : expireIfOverdue()
  }

  // One passive discovery after a renewing acknowledgement. It never repeats
  // itself and adopts nothing but a later deadline for the same binding. A
  // family session renews through family discovery.
  async function renew() {
    const bound = session
    if (!known || !bound) return
    const signal = context.signal
    const result = bound.family
      ? await familyApi!.discover(signal)
      : await api.discover(signal)
    if (
      signal.aborted ||
      !result.ok ||
      !result.deadline ||
      result.value.sessionInstanceId !== bound.sessionInstanceId ||
      result.value.contextVersion !== bound.contextVersion
    )
      return
    if (expireIfOverdue()) return
    adopt(bound, result.deadline)
  }

  function setSession(
    next: BoundSession | null,
    preserveCreationIntent = false,
  ) {
    if (known && (!next || known.id !== next.sessionInstanceId)) retire()
    else if (known && next && known.version !== next.contextVersion) {
      // A new context of the same session cannot outlive the deadline it
      // already reported; carry it forward until the context reports its own.
      known = { ...known, version: next.contextVersion, carried: true }
    }
    const changed = !sameContext(session, next)
    if (changed || !next) {
      context.abort()
      context = new AbortController()
      clearTimeout(proofTimer)
      update(
        changed
          ? { proof: null, generation: state.generation + 1 }
          : { proof: null },
      )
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

  // Records an exit the service acknowledged, whether or not it is still the
  // current one, so its marker can never trigger a second revocation.
  function acknowledge(id: string) {
    if (pendingExit() === id) {
      try {
        localStorage.removeItem(exitKey)
      } catch {
        // This document has a confirmed exit even when storage became denied.
      }
    }
    acknowledged.add(id)
  }

  function finishExit() {
    exit = null
    update({ status: 'guest', exitIncomplete: false, trusted: false })
    if (rediscover) void revalidate(true)
  }

  function retryExit() {
    if (!exit || revoking) return
    const id = exit
    revoking = api.logout(id).then((result) => {
      revoking = null
      const done = result.ok || result.reason === 'changed'
      if (done) acknowledge(id)
      if (exit !== id) {
        retryExit()
        return
      }
      if (!done) {
        update({ status: 'exiting', exitIncomplete: true })
        return
      }
      // A conflict means the cookie now belongs to another live session.
      // The older exit is complete; show whichever session the service has.
      if (!result.ok) rediscover = true
      finishExit()
    })
  }

  function beginExit(id: string, announce: boolean) {
    if (acknowledged.has(id)) return
    transitions++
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
    const pending = exit ?? outstandingExit()
    if (pending) {
      beginExit(pending, false)
      return
    }
    if (conceal && session?.family) {
      familyResumePending = true
      update({ status: 'checking' })
    }
    if (signingIn || familyRequest) return
    rediscover = false
    cancelDiscovery()
    const read = new AbortController()
    discovery = read
    const resume =
      familyResumePending || (state.status === 'checking' && session?.family)
    familyResumePending = false
    // A guest, unavailable or exiting view has no private state to conceal.
    if (conceal && privateShown())
      update({ status: 'checking', trusted: false })
    const family = familyApi && (await familyApi.discover(read.signal))
    if (read.signal.aborted) return
    const pendingBetween = familyApi && outstandingExit()
    if (pendingBetween) {
      beginExit(pendingBetween, false)
      return
    }
    const result =
      family && (family.ok || family.reason !== 'expired')
        ? family.ok
          ? {
              ok: true as const,
              value: familyBinding(family.value),
              deadline: family.deadline,
            }
          : family
        : await api.discover(read.signal)
    if (read.signal.aborted) return
    const pendingNow = outstandingExit()
    if (pendingNow) {
      beginExit(pendingNow, false)
      return
    }
    // A reply that straddled the known deadline cannot keep the view mounted
    // across it: conceal first and let a fresh discovery decide.
    if (expireIfOverdue()) return
    if (resume && result.ok && picker && sameContext(session, result.value)) {
      const roster = await familyApi!.list(picker, read.signal)
      if (read.signal.aborted) return
      const pendingAfterRoster = outstandingExit()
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
    if (result.ok && !arrived(result.deadline)) {
      publishSession(result.value)
      adopt(result.value, result.deadline)
    } else {
      // A reply that outlived its own deadline is an expired session.
      setSession(null)
      const expired = result.ok || result.reason === 'expired'
      update({ status: expired ? 'guest' : 'unavailable', trusted: false })
    }
  }

  function start() {
    hidden = false
    try {
      channel = new BroadcastChannel(channelName)
    } catch {
      // Local expiry and revalidation still work without cross-tab notices.
      channel = null
    }
    function onMessage(event: MessageEvent) {
      const id: unknown = event.data?.exit
      if (typeof id === 'string' && validSessionId(id)) beginExit(id, false)
      else if (event.data === 'changed') {
        transitions++
        // A newer session may exist; look for it after a pending exit ends.
        if (exit) rediscover = true
        // Only a bound or shown private view is concealed. A guest draft keeps
        // its form, even with a sign-in pending: transitions already makes
        // that reply stale.
        if (familyApi && (session !== null || state.status === 'active')) {
          cancelDiscovery()
          // Also retire proof and in-flight work when the server version is unchanged.
          flushSync(() => {
            update({ status: 'checking' })
            setSession(null, true)
          })
        }
        void revalidate(true)
      } else adoptNotice(event.data?.deadline)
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
      if (expireIfOverdue()) return
      if (event.persisted) {
        hidden = false
        void revalidate(true)
      }
    }
    function onFocus() {
      if (expireIfOverdue()) return
      if (document.visibilityState !== 'visible') return
      if (session?.family) flushSync(() => void revalidate(true))
      else if (navigator.onLine) void revalidate(true)
    }
    function onHistory() {
      if (session) onFocus()
    }
    function onOnline() {
      if (expireIfOverdue()) return
      void revalidate(true)
    }
    channel?.addEventListener('message', onMessage)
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
      setSession(null, reason === 'changed')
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

  // Sign-in and picker confirmation report the deadline of the new picker
  // context; without one the binding stays on its discovery bound. Callers
  // refuse a context that already expired before opening it.
  async function openPicker(access: PickerAccess, deadline?: Deadline) {
    clearProof()
    clearPicker()
    const bound = familyBinding(access.session)
    publishSession(bound)
    adopt(bound, deadline)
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
      const trustDevice = trust && canTrustDevice()
      const result = familyApi
        ? await familyApi.login(email, password, trustDevice)
        : await api.login(email, password, trustDevice)
      signingIn = false
      resumeAfterRequest()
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
      const deadline = 'deadline' in result ? result.deadline : undefined
      if (expiredOnArrival(deadline)) return 'expired'
      const signedIn = result.value
      if ('accountKind' in signedIn && signedIn.accountKind === 'family') {
        return openPicker(signedIn, deadline)
      }
      const own = 'accountKind' in signedIn ? signedIn.session : signedIn
      publishSession(own)
      adopt(own, deadline)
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
        // Re-confirmation continues this session: honor its carried deadline too.
        if (staleTransition(result.deadline)) return 'expired'
        return openPicker(result.value, result.deadline)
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
        if (staleTransition(result.deadline)) return 'expired'
        const bound = familyBinding(result.value)
        publishSession(bound)
        // The selected learner is a new context with its own deadline.
        adopt(bound, result.deadline)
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
        (session.family && state.status !== 'active') ||
        !event.isTrusted ||
        document.visibilityState !== 'visible' ||
        !navigator.onLine ||
        Date.now() < activityAfter
      )
        return
      if (expireIfOverdue()) return
      activityAfter = Date.now() + activityInterval
      const signal = context.signal
      const result = await api.activity(session, signal)
      if (signal.aborted) return
      if (!result.ok) privateFailure(result.reason)
      else if (!expireIfOverdue()) void renew()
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
      if (expireIfOverdue()) return 'expired'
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
      if (expireIfOverdue()) return 'expired'
      // A family confirmation is followed by its own discovery below.
      if (!own.family) void renew()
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
        if (staleTransition(found.deadline)) return 'expired'
        const bound = familyBinding(found.value)
        publishSession(bound)
        adopt(bound, found.deadline)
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
      if (expireIfOverdue()) return 'expired'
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
      if (expireIfOverdue()) return 'expired'
      void renew()
      channel?.postMessage('changed')
      return 'success'
    },
  }
}

export type Session = ReturnType<typeof createSession>
