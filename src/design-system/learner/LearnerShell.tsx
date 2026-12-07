import { useState, type ReactNode } from 'react'
import { Header } from '../../components/Header'
import type { Locale } from '../../locales'
import { learnerCopy } from '../../locales/learner'
import type { Appearance, LearnerLinks, LearnerSection } from './navigation'

export type { Appearance, LearnerLinks, LearnerSection } from './navigation'
export type LearnerShellProps = {
  section: LearnerSection
  locale: Locale
  onLocaleChange: (locale: Locale) => void
  children: ReactNode
  appearance?: Appearance
  onAppearanceChange?: (appearance: Appearance) => void
  links?: LearnerLinks
  profileLabel?: string
  publicNavigation?: boolean
}
export function LearnerShell({
  section,
  locale,
  onLocaleChange,
  children,
  appearance,
  onAppearanceChange,
  links,
  profileLabel,
  publicNavigation,
}: LearnerShellProps) {
  const [local, setLocal] = useState<Appearance>('system')
  const theme = appearance ?? local
  const t = learnerCopy[locale]
  return (
    <div data-learner-shell="" data-shell-theme={theme} lang={locale}>
      <Header
        key={section}
        page={section}
        publicNavigation={publicNavigation}
        locale={locale}
        onLanguageChange={onLocaleChange}
        links={links}
        profileLabel={profileLabel}
        appearanceControl={
          <label data-theme-picker="">
            <span>{t.theme}</span>
            <select
              value={theme}
              onChange={(e) => {
                const value = e.currentTarget.value as Appearance
                setLocal(value)
                onAppearanceChange?.(value)
              }}
            >
              {(['system', 'light', 'dark'] as const).map((value) => (
                <option key={value} value={value}>
                  {t[value]}
                </option>
              ))}
            </select>
          </label>
        }
      />
      <main data-learner-main="">{children}</main>
    </div>
  )
}
