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

import type { ActivePreferenceContext } from '../profile-preferences/preferenceStore'

const exitKey = 'pudelkowo-pending-logout'
const exitPrefix = exitKey + ':'
const exitValue = 'pending'
const probeKey = exitKey + '-probe'
const channelName = 'pudelkowo-access'
// The storage notice of a changed cookie, used only without BroadcastChannel.
const changeKey = 'pudelkowo-access-changed'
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
  // Stable across concealment of the same context; restores focus on resume.
  identity: string
  profile: AliasProfile | undefined
  profiles: AliasProfile[] | null
  loading: boolean
  notice: FamilyFailure | null
}

type BoundSession = OwnSession & { family?: FamilySession }
type FamilyApi = ReturnType<typeof createFamilyClient>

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
  // Changes whenever the session or its context changes; keys private UI.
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

// The prefix tells a receiver whether the sender also used the channel.
function noticeThroughStorage(transport: 'dual' | 'storage') {
  try {
    // A fresh value, because storage events fire only on a change.
    localStorage.setItem(changeKey, `${transport}:${crypto.randomUUID()}`)
  } catch {
    // Peers still revalidate on focus, visibility and their periodic check.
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
  // Exits the service acknowledged to this document. A marker storage refused
  // to remove, or a delayed notice, must not send their revocation again.
  const resolved = new Set<string>()
  // A discarded login or a peer change may have issued a newer session; look
  // for it once the overlapping exits resolve.
  let discoverAfterExit = false
  let discovery: AbortController | null = null
  let context = new AbortController()
  let preferenceBinding: ActivePreferenceContext | null = null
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
  function update(patch: Partial<State>) {
    state = { ...state, ...patch }
    listeners.forEach((listener) => listener())
  }

  // Channel support differs per tab, so every change goes out on both
  // transports; a channel-capable receiver skips the storage copy.
  function announceChange(changed = true) {
    if (!changed) return
    channel?.postMessage('changed')
    noticeThroughStorage(channel ? 'dual' : 'storage')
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
    // deadline that has already passed, nor renew through a stored exit.
    if (refusal()) return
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

  // The concealment a revalidation applies before its request. Event handlers
  // commit it with flushSync first, so no private control is mounted when the
  // request leaves.
  function concealForCheck() {
    if (session?.family) {
      familyResumePending = true
      update({ status: 'checking' })
    }
    if (signingIn || familyRequest) return
    // A guest, unavailable or exiting view has no private state to conceal.
    if (privateShown()) update({ status: 'checking', trusted: false })
  }

  function withdraw() {
    // Only a private view is concealed; a guest draft has nothing to hide and
    // keeps its form.
    const wasPrivate = privateShown()
    transitions++
    familyResumePending = false
    cancelDiscovery()
    setSession(null)
    // A pending exit keeps its own status until the service acknowledges it.
    update(
      wasPrivate && !pending.size
        ? { status: 'checking', trusted: false, hasProfile: false }
        : {},
    )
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
    update({ status: 'guest', trusted: false, hasProfile: false })
    // The caller already announced the committed change to peers.
    return true
  }

  // A family transition into a new context is judged by its own deadline, or
  // the one carried from its previous context when it reports none. A reply
  // for the same context cannot renew a binding whose deadline already
  // passed: only a fresh discovery may.
  function staleTransition(deadline: Deadline | undefined, advanced: boolean) {
    if ((!deadline || !advanced) && expireIfOverdue()) return true
    return expiredOnArrival(deadline)
  }

  // Stops a private request before it leaves: the known deadline passed, or
  // a durable exit is waiting for its storage event.
  function refusal(): 'expired' | 'changed' | null {
    if (expireIfOverdue()) return 'expired'
    return resumeExit() ? 'changed' : null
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
    // An exit or the old deadline wins over any reply, including a failure.
    if (retired(signal) || expireIfOverdue()) return
    if (
      !result.ok ||
      !result.deadline ||
      result.value.sessionInstanceId !== bound.sessionInstanceId ||
      result.value.contextVersion !== bound.contextVersion
    )
      return
    adopt(bound, result.deadline)
  }

  function setSession(
    next: BoundSession | null,
    { preserveCreationIntent = false, suspendPreferences = false } = {},
  ) {
    if (known && (!next || known.id !== next.sessionInstanceId)) retire()
    else if (known && next && known.version !== next.contextVersion) {
      // A new context of the same session cannot outlive the deadline it
      // already reported; carry it forward until the context reports its own.
      known = { ...known, version: next.contextVersion, carried: true }
    }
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
            current: () => refusal() === null,
            // A preference write counts as activity on the service.
            acknowledged: () => void renew(),
          }
        : null
    }
    if (next?.family) {
      const current = state.family
      state = {
        ...state,
        family: {
          contextKey: `family:${state.contextGeneration}`,
          identity: [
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
      }
    }
  }

  // Installs the binding and its deadline before any subscriber is notified,
  // so nothing checks the new context against the previous deadline.
  function publishSession(next: BoundSession, deadline: Deadline | undefined) {
    setSession(next)
    adopt(next, deadline)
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
          channel?.postMessage({ exited: id, replaced: !result.ok })
          // A conflict means the cookie now belongs to another live session.
          // Resolve only that intent, then show whichever session the
          // service has once every pending exit ends.
          if (!result.ok) discoverAfterExit = true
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
    transitions++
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
    // Past the deadline, expiry conceals first and runs its own discovery.
    if (expireIfOverdue()) return
    if (resumeExit()) return
    if (conceal) concealForCheck()
    if (signingIn || familyRequest) return
    discoverAfterExit = false
    cancelDiscovery()
    const read = new AbortController()
    discovery = read
    const resume =
      familyResumePending || (state.status === 'checking' && session?.family)
    familyResumePending = false
    const family = familyApi && (await familyApi.discover(read.signal))
    if (read.signal.aborted) return
    // No individual fallback leaves while an overdue or exiting view is shown.
    if (familyApi && (resumeExit() || expireIfOverdue())) return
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
    if (retired(read.signal)) return
    // A reply that straddled the known deadline cannot keep the view mounted
    // across it: conceal first and let a fresh discovery decide.
    if (expireIfOverdue()) return
    // A reply that outlived its own deadline is an expired session.
    const authorized =
      result.ok &&
      !resolved.has(result.value.sessionInstanceId) &&
      !arrived(result.deadline)
    if (resume && authorized && picker && sameContext(session, result.value)) {
      const roster = await familyApi!.list(picker, read.signal)
      if (retired(read.signal) || expireIfOverdue()) return
      // A roster that outlived the discovery deadline is never stored.
      if (!arrived(result.deadline) && !applyRoster(roster)) return
    }
    discovery = null
    // The discovery's own deadline may pass while a roster loads.
    if (authorized && !arrived(result.deadline)) {
      publishSession(result.value, result.deadline)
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

  // Stores a resumed roster; false when the failure ends this discovery.
  function applyRoster(roster: Awaited<ReturnType<FamilyApi['list']>>) {
    if (roster.ok) {
      update({ family: { ...state.family!, profiles: roster.value } })
      return true
    }
    clearPicker(roster.reason)
    if (roster.reason !== 'expired' && roster.reason !== 'changed') return true
    setSession(null)
    void revalidate(true)
    return false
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
        // A peer's conflict means the cookie was replaced: look for it here
        // too once this tab's own exits end.
        if (event.data.replaced === true && pending.has(exited))
          discoverAfterExit = true
        flushSync(() => finishExit(exited))
      } else if (event.data === 'changed') onPeerChange()
      else adoptNotice(event.data?.deadline)
    }
    function onPeerChange() {
      transitions++
      // A newer session may exist; look for it after a pending exit ends.
      if (pending.size) discoverAfterExit = true
      // Only a bound or shown private view is concealed. A guest draft keeps
      // its form, even with a sign-in pending: transitions already makes that
      // reply stale.
      if (
        familyApi &&
        !pending.size &&
        (session !== null || state.status === 'active')
      ) {
        cancelDiscovery()
        flushSync(() => {
          // A peer may have replaced management proof without changing the
          // version. A language edit survives until rediscovery confirms the
          // same scope.
          setSession(null, {
            preserveCreationIntent: true,
            suspendPreferences: true,
          })
          update({ status: 'checking', trusted: false, hasProfile: false })
        })
      }
      check(true)
    }
    // Commits the concealment before the discovery request leaves.
    function check(conceal: boolean) {
      if (conceal && !hidden) flushSync(concealForCheck)
      void revalidate(conceal)
    }
    function onStorage(event: StorageEvent) {
      if (event.key === changeKey) {
        // A channel-capable tab already received a dual sender's notice.
        const duplicate = channel && event.newValue?.startsWith('dual:')
        if (event.newValue && !duplicate) onPeerChange()
        return
      }
      const id = storageExitId(event.key, event.newValue)
      if (id) {
        flushSync(() => recordExit(id, true))
        retryExit()
      }
    }
    function refreshAccess() {
      if (expireIfOverdue()) return
      check(state.status !== 'guest')
    }
    function onHide() {
      flushSync(conceal)
    }
    function onShow(event: PageTransitionEvent) {
      if (expireIfOverdue()) return
      if (event.persisted) {
        hidden = false
        check(true)
      }
    }
    function onFocus() {
      if (expireIfOverdue()) return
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
      if (session) check(true)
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

  // Sign-in and picker confirmation report the deadline of the new picker
  // context; without one the binding stays on its discovery bound. Callers
  // refuse a context that already expired before opening it.
  // `continuing` marks a reconfirmation of the bound session. A login opens
  // a new session, so the old binding's expiry does not concern it.
  async function openPicker(
    access: PickerAccess,
    deadline: Deadline | undefined,
    continuing = false,
  ) {
    const binding = context.signal
    clearProof()
    clearPicker()
    // A subscriber may have processed an exit during those notifications, or
    // an expiry that retired the binding this reconfirmation continues.
    if (pending.size || (continuing && binding.aborted)) return 'changed'
    const bound = familyBinding(access.session)
    publishSession(bound, deadline)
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
    // The picker may cross its deadline while it opens; refusal also ends
    // this family request.
    const refused = refusal()
    if (refused) {
      // An exit processed while the picker opened may not have seen this
      // request yet; release it so recovery discovery can run.
      if (familyRequest === controller) cancelFamilyRequest()
      return refused
    }
    const result = await familyApi!.list(access, controller.signal)
    if (retired(controller.signal)) return 'changed'
    finishFamilyRequest()
    // A roster that outlived the session deadline is never shown.
    if (expireIfOverdue()) return 'expired'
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
      const before = transitions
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
      if (current.aborted || transitions !== before) {
        // Only the service knows whether a session survived the change, and
        // any discovery deferred during sign-in still has to run.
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
      publishSession(own, deadline)
      return 'success'
    },
    async confirmPicker(password: string) {
      const own = session?.family
      if (!familyApi || !own || state.status !== 'active') return 'expired'
      const refused = refusal()
      if (refused) return refused
      const controller = beginFamilyRequest()
      if (!controller) return 'unavailable'
      const result = await familyApi.confirm(own, password, controller.signal)
      const committed =
        result.ok &&
        nextContext(result.value.session, own, Boolean(own.activeProfile))
      // Peers learn of a committed confirmation even when this tab is fenced.
      if (committed) announceChange()
      if (retired(controller.signal)) return 'changed'
      finishFamilyRequest()
      // A reconfirmation without a selected learner keeps the same context.
      const advanced = Boolean(own.activeProfile)
      if (committed) {
        if (staleTransition(result.deadline, advanced)) return 'expired'
        return openPicker(result.value, result.deadline, true)
      }
      if (expireIfOverdue()) return 'expired'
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
      const refused = refusal()
      if (refused) return refused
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
        if (expireIfOverdue()) return 'expired'
        familyFailure(result.reason)
        return result.reason
      }
      // No private roster read starts past the deadline; expiry also ends
      // this family request.
      if (expireIfOverdue()) return 'expired'
      // A first creation is learner activity; a retry is not.
      if (!previous) void renew()
      const refreshed = await readPicker(picker!, controller)
      if (refreshed === 'success') creationKeys.delete(alias)
      return refreshed
    },
    async selectAlias(profileId: string) {
      if (!picker || state.status !== 'active' || !state.family?.profiles)
        return 'proof'
      const refused = refusal()
      if (refused) return refused
      const controller = beginFamilyRequest()
      if (!controller) return 'unavailable'
      const access = picker
      const result = await familyApi!.select(
        access,
        profileId,
        controller.signal,
      )
      const committed =
        result.ok &&
        result.value.activeProfile?.profileId === profileId &&
        nextContext(result.value, access.session, true)
      // The service committed the selection: peers learn of it even when
      // this tab is fenced or refuses to show it.
      if (committed) announceChange()
      if (retired(controller.signal)) return 'changed'
      finishFamilyRequest()
      if (committed) {
        if (staleTransition(result.deadline, true)) return 'expired'
        // The selected learner is a new context with its own deadline.
        publishSession(familyBinding(result.value), result.deadline)
        return 'success'
      }
      if (expireIfOverdue()) return 'expired'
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
      if (!pending.size)
        update({ status: 'checking', trusted: false, hasProfile: false })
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
      if (refusal()) return
      activityAfter = Date.now() + activityInterval
      const signal = context.signal
      const result = await api.activity(session, signal)
      if (retired(signal) || expireIfOverdue()) return
      if (!result.ok) privateFailure(result.reason)
      else void renew()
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
      if (refusal()) return 'expired'
      const controller = own.family ? beginFamilyRequest() : null
      if (own.family && !controller) return 'unavailable'
      const signal = controller?.signal ?? context.signal
      const result = await api.confirm(own, password, signal)
      // A family confirmation advances the server context: peers learn of it
      // even when this tab is fenced.
      if (own.family && result.ok) announceChange()
      if (retired(signal)) return 'expired'
      if (!result.ok) {
        if (controller) finishFamilyRequest()
        if (expireIfOverdue()) return 'expired'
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
        // The picker clear may have let a subscriber end this request.
        if (retired(signal)) return 'expired'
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
        if (staleTransition(found.deadline, Boolean(own.profileId)))
          return 'expired'
        const bound = familyBinding(found.value)
        publishSession(bound, found.deadline)
      }
      const remaining = own.family
        ? proofLifetime - (performance.now() - receivedAt)
        : Date.parse(result.value.expiresAt) - Date.now()
      if (remaining <= 0) return 'proof'
      clearProof()
      // A subscriber may have processed an exit or expiry while the old
      // proof cleared.
      if (pending.size || signal.aborted) return 'expired'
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
      if (refusal()) return 'expired'
      const controller = session.family ? beginFamilyRequest() : null
      if (session.family && !controller) return 'unavailable'
      const signal = controller?.signal ?? context.signal
      const result = await api.revoke(session, state.proof, password, signal)
      // Peers learn of the committed revocation even when this tab is fenced.
      announceChange(result.ok)
      if (retired(signal)) return 'expired'
      if (controller) finishFamilyRequest()
      if (!result.ok) {
        if (expireIfOverdue()) return 'expired'
        privateFailure(result.reason)
        return result.reason
      }
      if (expireIfOverdue()) return 'expired'
      void renew()
      return 'success'
    },
  }
}

export type Session = ReturnType<typeof createSession>
