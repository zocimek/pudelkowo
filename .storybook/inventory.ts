export const inventory = {
  'foundations-focus-and-motion--playground': [
    'initial',
    'invalid',
    'recovered',
  ],
} as const
export type Checkpoint = (typeof inventory)[keyof typeof inventory][number]
export type Theme = 'light' | 'dark'
