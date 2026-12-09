import { useRef } from 'react'
import { Button } from '../components/base/Button'
import type { Locale } from '../locales'
import { profilePreferencesCopy } from '../locales/profilePreferences'
import type { PreferenceView } from './preferenceStore'

export function ProfileLanguage({
  locale,
  saving,
  open,
  save,
}: {
  locale: Locale
  saving: boolean
  open(interactive: boolean): void
  save(locale: Locale, interactive: boolean): void
}) {
  const t = profilePreferencesCopy[locale]
  const disclosure = useRef<HTMLDetailsElement>(null)
  return (
    <details ref={disclosure} data-control="disclosure">
      <summary
        onClickCapture={(event) => {
          if (!disclosure.current!.open) open(event.isTrusted === true)
        }}
      >
        {t.title}
      </summary>
      <div className="grid gap-lab-subgroup">
        <p>{t.hint}</p>
        <div
          role="group"
          aria-label={t.title}
          className="flex flex-wrap gap-lab-subgroup"
        >
          {(['pl', 'en'] as const).map((choice) => (
            <Button
              key={choice}
              label={choice.toUpperCase()}
              lang={choice}
              pressed={choice === locale}
              aria-disabled={saving || undefined}
              variant="secondary"
              onClick={(event) => save(choice, event.isTrusted === true)}
            />
          ))}
        </div>
      </div>
    </details>
  )
}

export function ProfileLanguageFeedback({
  locale,
  feedback,
  accessDenied,
  retry,
}: {
  locale: Locale
  feedback: PreferenceView['feedback']
  accessDenied: PreferenceView['accessDenied']
  retry(): void
}) {
  const region = useRef<HTMLDivElement>(null)
  const t = profilePreferencesCopy[locale]
  const message =
    feedback && feedback.status !== 'failed'
      ? t[feedback.status][feedback.operation.kind]
      : undefined
  const error =
    feedback?.status === 'failed'
      ? t.failed[feedback.operation.kind]
      : accessDenied && !feedback
        ? t.accessDenied
        : undefined
  return (
    <div ref={region} tabIndex={-1} className="grid gap-lab-subgroup">
      {error && (
        <>
          <p role="alert">{error}</p>
          <div>
            <Button
              label={t.retry}
              variant="secondary"
              onClick={() => {
                region.current!.focus()
                retry()
              }}
            />
          </div>
        </>
      )}
      <p aria-live="polite" role={message ? 'status' : undefined}>
        {message}
      </p>
    </div>
  )
}
