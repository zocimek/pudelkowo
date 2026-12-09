import type { Locale } from '.'

export const profileLanguageNames = {
  pl: 'PL · Polski',
  en: 'EN · English',
} satisfies Record<Locale, string>

type Copy = {
  title: string
  hint: string
  retry: string
  accessDenied: string
  success: { read: string; save: string }
  pending: { read: string; save: string }
  failed: { read: string; save: string }
}

export const profilePreferencesCopy = {
  pl: {
    title: 'Język profilu',
    hint: 'Ten wybór obowiązuje tylko w tym profilu.',
    retry: 'Spróbuj ponownie',
    accessDenied: 'Język profilu jest niedostępny.',
    success: {
      read: 'Wczytano język profilu.',
      save: 'Zapisano język profilu.',
    },
    pending: {
      read: 'Wczytywanie języka profilu…',
      save: 'Zapisywanie języka profilu…',
    },
    failed: {
      read: 'Nie udało się wczytać języka profilu.',
      save: 'Nie udało się zapisać języka profilu.',
    },
  },
  en: {
    title: 'Profile language',
    hint: 'This choice applies only to this profile.',
    retry: 'Try again',
    accessDenied: 'Profile language is unavailable.',
    success: {
      read: 'Profile language loaded.',
      save: 'Profile language saved.',
    },
    pending: {
      read: 'Loading profile language…',
      save: 'Saving profile language…',
    },
    failed: {
      read: 'Could not load the profile language.',
      save: 'Could not save the profile language.',
    },
  },
} satisfies Record<Locale, Copy>
