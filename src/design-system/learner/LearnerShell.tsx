import { useState, type ReactNode } from 'react'
import { Select } from '../../components/base/Select'
import { Header } from '../../components/Header'
import type { Locale } from '../../locales'
import { learnerCopy } from '../../locales/learner'
import type { Appearance, LearnerLinks, LearnerSection } from './navigation'

export type { Appearance, LearnerLinks, LearnerSection } from './navigation'
export type LearnerShellProps = {
  section: LearnerSection
  locale: Locale
  onLocaleChange: (locale: Locale, interactive: boolean) => void
  languagePending?: boolean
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
  languagePending,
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
        languagePending={languagePending}
        links={links}
        profileLabel={profileLabel}
        appearanceControl={
          <div data-theme-picker="">
            <Select
              label={t.theme}
              value={theme}
              options={(['system', 'light', 'dark'] as const).map((value) => ({
                value,
                label: t[value],
              }))}
              onChange={(value) => {
                const preference = value as Appearance
                setLocal(preference)
                onAppearanceChange?.(preference)
              }}
            />
          </div>
        }
      />
      <main data-learner-main="">{children}</main>
    </div>
  )
}
