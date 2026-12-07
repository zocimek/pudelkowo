import { useContext, useState, type ReactNode } from 'react'
import { StoryAppearance } from '../../.storybook/appearance'
import { parseAppearance } from '../../src/localePreference'
import {
  LearnerShell,
  type Appearance,
  type LearnerSection,
} from '../../src/design-system/learner/LearnerShell'
import type { Destination } from '../../src/design-system/learner/navigation'
import type { Locale } from '../../src/locales'

const routeStories: Record<Destination, string> = {
  home: 'screens-learning--home',
  academy: 'screens-learning--academy',
  lab: 'screens-laboratory--build',
  library: 'screens-learning--library',
  account: 'screens-account--access',
  training: 'screens-practice--timed-set',
  progress: 'screens-practice--history',
}
export function storyHref(
  id: string,
  locale: Locale,
  theme: Appearance = parseAppearance(
    document.documentElement.dataset.shellTheme,
  ),
) {
  const url = new URL('iframe.html', document.baseURI)
  url.searchParams.set('id', id)
  url.searchParams.set('viewMode', 'story')
  url.searchParams.set('globals', 'locale:' + locale + ';theme:' + theme)
  return url.href
}
type Props = {
  section: LearnerSection
  locale: Locale
  profileLabel?: string
  children: (locale: Locale, href: (id: string) => string) => ReactNode
}
function ActiveStory({
  section,
  locale: startingLocale,
  profileLabel,
  children,
}: Props) {
  const [locale, setLocale] = useState(startingLocale)
  const appearance = useContext(StoryAppearance)
  if (!appearance)
    throw new Error('StoryShell requires the preview appearance provider')
  const href = (id: string) => storyHref(id, locale, appearance.preference)
  const links = Object.fromEntries(
    Object.entries(routeStories).map(([name, id]) => [name, href(id)]),
  )
  return (
    <LearnerShell
      section={section}
      locale={locale}
      onLocaleChange={setLocale}
      appearance={appearance.preference}
      onAppearanceChange={appearance.change}
      links={links}
      profileLabel={profileLabel}
    >
      {children(locale, href)}
    </LearnerShell>
  )
}
export function StoryShell({ section, locale, profileLabel, children }: Props) {
  return (
    <ActiveStory
      key={locale}
      section={section}
      locale={locale}
      profileLabel={profileLabel}
    >
      {children}
    </ActiveStory>
  )
}
