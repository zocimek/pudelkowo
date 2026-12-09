import {
  createPreferencesClient,
  type PreferenceCredentials,
} from '../api/profile-preferences/client'
import type { Locale } from '../locales'

export type ActivePreferenceContext = {
  credentials: PreferenceCredentials
  signal: AbortSignal
}

export type PreferenceSession = {
  subscribe(listener: () => void): () => void
  // Concealing discovery withholds the binding until the session is confirmed.
  preferenceContext(): ActivePreferenceContext | null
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

function sameCredentials(
  previous: PreferenceCredentials | null,
  next: PreferenceCredentials,
) {
  return (
    previous?.sessionInstanceId === next.sessionInstanceId &&
    previous.contextVersion === next.contextVersion &&
    previous.csrfToken === next.csrfToken
  )
}

export function createPreferenceStore(
  source: PreferenceSession,
  client = createPreferencesClient(),
) {
  const listeners = new Set<() => void>()
  let active: ActivePreferenceContext | null = null
  let view: PreferenceView | null = null
  let denied: PreferenceCredentials | null = null
  let failedSave: { binding: ActivePreferenceContext; operation: Save } | null =
    null
  let pending: { controller: AbortController; operation: Operation } | null =
    null

  function publish(next: PreferenceView | null) {
    view = next
    for (const listener of listeners) listener()
  }

  function cancel() {
    pending?.controller.abort()
    pending = null
  }

  async function request(
    operation: Operation,
    interactive: boolean,
    visible: boolean,
  ) {
    if (
      !active ||
      active.signal.aborted ||
      !view ||
      pending?.operation.kind === 'save'
    )
      return

    cancel()
    const binding = active
    const { credentials, signal } = binding
    if (operation.kind === 'save') failedSave = null
    const controller = new AbortController()
    pending = { controller, operation }
    const options = {
      signal: AbortSignal.any([signal, controller.signal]),
      interactive,
    }
    if (visible)
      publish({ ...view, feedback: { status: 'pending', operation } })
    const result =
      operation.kind === 'save'
        ? await client.save(credentials, operation.locale, options)
        : await client.read(credentials, options)

    if (options.signal.aborted) return
    pending = null
    if (!result.ok && result.reason === 'denied') {
      failedSave = null
      if (sameCredentials(denied, credentials)) {
        publish({ accessDenied: true })
      } else {
        denied = credentials
        publish(null)
        source.rediscoverPreferences()
      }
      return
    }
    // A read may preserve feedback from an earlier confirmed save.
    const current = view!
    if (result.ok) {
      denied = null
      if (failedSave && failedSave.operation.locale === result.locale)
        failedSave = null
      publish({
        locale: result.locale,
        feedback: failedSave
          ? { status: 'failed', operation: failedSave.operation }
          : visible
            ? { status: 'success', operation }
            : result.locale === current.locale
              ? current.feedback
              : undefined,
      })
    } else {
      if (operation.kind === 'save') failedSave = { binding, operation }
      publish({ ...current, feedback: { status: 'failed', operation } })
    }
  }

  function sync() {
    const next = source.preferenceContext()
    if (
      failedSave &&
      (failedSave.binding.signal.aborted ||
        (next &&
          (failedSave.binding.signal !== next.signal ||
            !sameCredentials(
              failedSave.binding.credentials,
              next.credentials,
            ))))
    )
      failedSave = null
    if (
      active?.signal !== next?.signal ||
      (next && !sameCredentials(active!.credentials, next.credentials))
    ) {
      cancel()
      active = next
      if (next && sameCredentials(denied, next.credentials)) {
        publish({ accessDenied: true })
      } else {
        publish(next ? {} : null)
        void request({ kind: 'read' }, false, false)
      }
    } else if (next && active!.credentials !== next.credentials) {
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
        failedSave = null
        denied = null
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
      if (feedback?.status === 'failed')
        void request(feedback.operation, false, true)
      else if (view?.accessDenied && !pending)
        void request({ kind: 'read' }, false, true)
    },
  }
}
