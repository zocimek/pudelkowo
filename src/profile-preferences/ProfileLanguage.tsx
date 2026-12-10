import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { ChevronDown, Languages } from 'lucide-react'
import { Button } from '../components/base/Button'
import type { Locale } from '../locales'
import {
  profileLanguageNames,
  profilePreferencesCopy,
} from '../locales/profilePreferences'
import type { PreferenceView } from './preferenceStore'

export function ProfileLanguage({
  locale,
  saving,
  open,
  save,
  claimFocus,
  children,
}: {
  locale: Locale
  saving: boolean
  open(interactive: boolean): void
  save(locale: Locale, interactive: boolean): void
  // True once, when the learner's own denial retry restored this card.
  claimFocus(): boolean
  children: ReactNode
}) {
  const t = profilePreferencesCopy[locale]
  const disclosure = useRef<HTMLDetailsElement>(null)
  const summary = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    if (claimFocus()) summary.current!.focus()
  }, [claimFocus])
  const titleId = useId()
  const languageId = useId()
  return (
    <section
      data-settings-card=""
      data-language-settings=""
      aria-labelledby={titleId}
    >
      <details ref={disclosure} data-control="disclosure">
        <summary
          ref={summary}
          aria-labelledby={titleId}
          aria-describedby={languageId}
          onClickCapture={(event) => {
            if (!disclosure.current!.open) open(event.isTrusted === true)
          }}
        >
          <span data-settings-icon="">
            <Languages aria-hidden="true" />
          </span>
          <span data-settings-language-summary="">
            <span id={titleId} role="heading" aria-level={2}>
              {t.title}
            </span>
            <span id={languageId} data-settings-language="" lang={locale}>
              {profileLanguageNames[locale]}
            </span>
          </span>
          <ChevronDown aria-hidden="true" data-settings-chevron="" />
        </summary>
        <div data-language-options="">
          <p>{t.hint}</p>
          <div
            role="group"
            aria-label={t.title}
            className="flex flex-wrap gap-lab-group"
          >
            {(['pl', 'en'] as const).map((choice) => (
              <Button
                key={choice}
                label={profileLanguageNames[choice]}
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
      {children}
    </section>
  )
}

export function ProfileLanguageFeedback({
  locale,
  feedback,
  accessDenied,
  retry,
  focusLeft,
}: {
  locale: Locale
  feedback: PreferenceView['feedback']
  accessDenied: PreferenceView['accessDenied']
  retry(): void
  // The learner moved focus away from this region while the retry ran.
  focusLeft(): void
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
    <div
      ref={region}
      tabIndex={-1}
      onBlur={(event) => {
        const next = event.relatedTarget
        if (
          region.current!.isConnected &&
          !(next instanceof Node && region.current!.contains(next))
        )
          focusLeft()
      }}
      data-language-feedback=""
      className="grid gap-lab-group"
    >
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
      <p
        aria-live="polite"
        role={message ? 'status' : undefined}
        data-saved={feedback?.status === 'success' || undefined}
      >
        {message}
      </p>
    </div>
  )
}
