import type { Page } from '../routes'

type Messages = {
  nav: string
  language: string
  sessionLanguage: string
  back: string
  pages: Record<Page, { title: string; description: string }>
}
export type Locale = 'pl' | 'en'
export const catalogs: Record<Locale, Messages> = {
  pl: {
    sessionLanguage: 'Wybrany język będzie używany tylko w tej karcie.',
    nav: 'Nawigacja',
    language: 'Język',
    back: 'Wróć do pracowni',
    pages: {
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
      missing: {
        title: 'Nie ma takiej strony',
        description: 'Wybierz pracownię, żeby wrócić na początek.',
      },
    },
  },
  en: {
    sessionLanguage: 'Your language choice will last only in this tab.',
    nav: 'Navigation',
    language: 'Language',
    back: 'Back to the playground',
    pages: {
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
      missing: {
        title: 'Page not found',
        description: 'Choose the playground to return to the start.',
      },
    },
  },
}
