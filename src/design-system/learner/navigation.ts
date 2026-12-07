export const learnerRoutes = {
  home: '#/home',
  academy: '#/academy',
  lab: '#/playground',
  library: '#/exercises',
  training: '#/training',
  progress: '#/progress',
  account: '#/account',
} as const
export type Destination = keyof typeof learnerRoutes
export type LearnerSection = Destination | 'exercise' | 'missing'
export type LearnerLinks = Partial<Record<Destination, string>>
export type Appearance = 'light' | 'dark' | 'system'
