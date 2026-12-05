export const inventory = {
  'foundations-layout--specimen': ['initial'],
  'foundations-typography--specimen': ['initial'],
  'foundations-surfaces-and-roles--specimen': ['initial'],
  'foundations-focus-and-motion--playground': [
    'initial',
    'invalid',
    'recovered',
  ],
} as const
export type Checkpoint = (typeof inventory)[keyof typeof inventory][number]
export type Theme = 'light' | 'dark'
