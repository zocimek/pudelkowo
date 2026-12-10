import type { Page } from '../routes'

type Messages = {
  sessionTheme: string
  sessionLanguage: string
  back: string
  signIn: string
  continueAsGuest: string
  pages: Record<Page, { title: string; description: string }>
}
export type Locale = 'pl' | 'en'
export const catalogs: Record<Locale, Messages> = {
  pl: {
    sessionLanguage: 'Wybrany język będzie używany tylko w tej karcie.',
    sessionTheme: 'Wybrany motyw będzie używany tylko w tej karcie.',
    back: 'Wróć do pracowni',
    signIn: 'Zaloguj się',
    continueAsGuest: 'Ucz się dalej jako gość',
    pages: {
      home: { title: 'Start', description: 'Wybierz aktywność.' },
      playground: {
        title: 'Pracownia',
        description:
          'Tu powstaje miejsce do zabawy liczbami i układania pierwszych programów.',
      },
      exercises: {
        title: 'Zadania',
        description: 'Tutaj pojawią się zadania do rozwiązania krok po kroku.',
      },
      exercise: {
        title: 'Zadanie',
        description: 'Ten widok jest w przygotowaniu.',
      },
      progress: {
        title: 'Postępy',
        description: 'Tutaj zobaczysz swoje rozwiązane zadania.',
      },
      access: {
        title: 'Logowanie',
        description:
          'Logowanie na konto indywidualne jest obecnie niedostępne. Możesz dalej uczyć się jako gość.',
      },
      missing: {
        title: 'Nie ma takiej strony',
        description: 'Wybierz pracownię, żeby wrócić na początek.',
      },
    },
  },
  en: {
    sessionLanguage: 'Your language choice will last only in this tab.',
    sessionTheme: 'Your theme choice will last only in this tab.',
    back: 'Back to the playground',
    signIn: 'Sign in',
    continueAsGuest: 'Continue as a guest',
    pages: {
      home: { title: 'Home', description: 'Choose a learning activity.' },
      playground: {
        title: 'Playground',
        description:
          'A place to play with numbers and build your first programs is taking shape.',
      },
      exercises: {
        title: 'Exercises',
        description: 'Step-by-step challenges will appear here.',
      },
      exercise: {
        title: 'Exercise',
        description: 'This page is being prepared.',
      },
      progress: {
        title: 'Progress',
        description: 'Your completed exercises will appear here.',
      },
      access: {
        title: 'Sign in',
        description:
          'Individual account sign-in is currently unavailable. You can keep learning as a guest.',
      },
      missing: {
        title: 'Page not found',
        description: 'Choose the playground to return to the start.',
      },
    },
  },
}
