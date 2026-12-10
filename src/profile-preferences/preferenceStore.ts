import {
  createPreferencesClient,
  type PreferenceCredentials,
} from '../api/profile-preferences/client'
import type { Locale } from '../locales'

type PreferenceScope = PreferenceCredentials & {
  accountId: string
  profileId: string
}

export type ActivePreferenceContext = {
  scope: PreferenceScope
  signal: AbortSignal
  // False once the binding passed its known deadline; the session then
  // conceals itself. Checked before a request leaves and before its result
  // is shown.
  current(): boolean
  // The service acknowledged learner activity: the session may renew.
  acknowledged(): void
}

export type PreferenceSession = {
  subscribe(listener: () => void): () => void
  // Suspended access can recover an edit after the same scope is confirmed.
  preferenceContext(): ActivePreferenceContext | 'suspended' | null
  rediscoverPreferences(): void
}

type Read = { kind: 'read' }
type Save = { kind: 'save'; locale: Locale }
type Operation = Read | Save
type Feedback = {
  status: 'pending' | 'failed' | 'success'
  operation: Operation
}

export type PreferenceView = {
  locale?: Locale
  feedback?: Feedback
  accessDenied?: true
}

function sameScope(
  previous: PreferenceScope | undefined,
  next: PreferenceScope,
) {
  return (
    previous?.sessionInstanceId === next.sessionInstanceId &&
    previous.contextVersion === next.contextVersion &&
    previous.csrfToken === next.csrfToken &&
    previous.accountId === next.accountId &&
    previous.profileId === next.profileId
  )
}

export function createPreferenceStore(
  source: PreferenceSession,
  client = createPreferencesClient(),
) {
  const listeners = new Set<() => void>()
  let active: ActivePreferenceContext | null = null
  let view: PreferenceView | null = null
  let denied: PreferenceScope | undefined
  let unconfirmedSave: { scope: PreferenceScope; operation: Save } | undefined
  let pending: { controller: AbortController; operation: Operation } | null =
    null
  // The learner's own denial retry that may restore focus, and whether that
  // exact request has completed successfully in its context.
  let focusIntent: object | undefined
  let focusReady = false

  function cancelFocus() {
    focusIntent = undefined
    focusReady = false
  }

  function publish(next: PreferenceView | null) {
    view = next
    for (const listener of listeners) listener()
  }

  function cancel() {
    cancelFocus()
    pending?.controller.abort()
    pending = null
  }

  async function request(
    operation: Operation,
    interactive: boolean,
    visible: boolean,
    recovery?: object,
  ) {
    if (
      !active ||
      active.signal.aborted ||
      !view ||
      pending?.operation.kind === 'save' ||
      !active.current()
    )
      return

    cancel()
    const context = active
    const { scope, signal } = context
    // Aborting a request during discovery cannot tell us whether it committed.
    if (operation.kind === 'save') unconfirmedSave = { scope, operation }
    const controller = new AbortController()
    pending = { controller, operation }
    const options = {
      signal: AbortSignal.any([signal, controller.signal]),
      interactive,
    }
    if (visible) {
      publish({ ...view, feedback: { status: 'pending', operation } })
      // A subscriber may have ended the binding while seeing that feedback.
      if (options.signal.aborted || !context.current()) return
    }
    const result =
      operation.kind === 'save'
        ? await client.save(scope, operation.locale, options)
        : await client.read(scope, options)

    // A reply that outlived the binding's deadline shows nothing private.
    if (options.signal.aborted || !context.current()) return
    pending = null
    if (result.ok && interactive) context.acknowledged()
    focusReady = result.ok && recovery !== undefined && recovery === focusIntent
    if (!focusReady) focusIntent = undefined
    if (!result.ok && result.reason === 'denied') {
      unconfirmedSave = undefined
      if (sameScope(denied, scope)) {
        publish({ accessDenied: true })
      } else {
        denied = scope
        publish(null)
        source.rediscoverPreferences()
      }
      return
    }
    // A read may preserve feedback from an earlier confirmed save.
    const current = view!
    if (result.ok) {
      denied = undefined
      if (unconfirmedSave?.operation.locale === result.locale)
        unconfirmedSave = undefined
      publish({
        locale: result.locale,
        feedback: unconfirmedSave
          ? { status: 'failed', operation: unconfirmedSave.operation }
          : visible
            ? { status: 'success', operation }
            : result.locale === current.locale
              ? current.feedback
              : undefined,
      })
    } else {
      publish({ ...current, feedback: { status: 'failed', operation } })
    }
  }

  function sync() {
    const context = source.preferenceContext()
    // A binding past its deadline or behind a stored exit publishes nothing;
    // the session's own concealment notifies this store again.
    if (context && context !== 'suspended' && !context.current()) return
    const next = context === 'suspended' ? null : context
    if (
      context !== 'suspended' &&
      (!next || !sameScope(unconfirmedSave?.scope, next.scope))
    )
      unconfirmedSave = undefined
    if (context === null) denied = undefined
    if (
      active?.signal !== next?.signal ||
      (next && !sameScope(active!.scope, next.scope))
    ) {
      cancel()
      active = next
      if (next && sameScope(denied, next.scope)) {
        publish({ accessDenied: true })
      } else {
        publish(next ? {} : null)
        void request({ kind: 'read' }, false, false)
      }
    } else if (next && active!.scope !== next.scope) {
      active = next
      if (
        !pending &&
        !view?.accessDenied &&
        view?.feedback?.status !== 'failed'
      )
        void request({ kind: 'read' }, false, false)
    }
  }

  return {
    start() {
      const unsubscribe = source.subscribe(sync)
      sync()
      return () => {
        unsubscribe()
        cancel()
        active = null
        unconfirmedSave = undefined
        denied = undefined
        publish(null)
      }
    },
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    getSnapshot: () => view,
    open(interactive: boolean) {
      if (view?.accessDenied || view?.feedback?.status === 'failed') return
      void request({ kind: 'read' }, interactive, true)
    },
    save(locale: Locale, interactive: boolean) {
      if (view?.accessDenied) return
      const feedback = view?.feedback
      if (
        feedback?.status === 'failed' &&
        feedback.operation.kind === 'save' &&
        feedback.operation.locale === locale
      ) {
        void request(feedback.operation, false, true)
      } else if (view?.locale !== locale || feedback?.status === 'failed') {
        void request({ kind: 'save', locale }, interactive, true)
      }
    },
    retry() {
      const feedback = view?.feedback
      // Any explicit retry while denied is the learner's own recovery attempt.
      const token = view?.accessDenied ? {} : undefined
      if (feedback?.status === 'failed') {
        void request(feedback.operation, false, true, token)
      } else if (view?.accessDenied && !pending) {
        void request({ kind: 'read' }, false, true, token)
      }
      // request() clears any earlier intent, so bind this one afterwards.
      if (token) focusIntent = token
    },
    // True once, and only if the learner's denial retry just succeeded.
    claimRecoveryFocus() {
      const ready = focusReady
      cancelFocus()
      return ready
    },
    cancelRecoveryFocus: cancelFocus,
  }
}
