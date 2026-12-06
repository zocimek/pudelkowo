export const inventory = {
  'base-button--playground': ['initial', 'focused'],
  'base-button--disabled': ['initial'],
  'base-textfield--playground': ['initial', 'invalid', 'recovered'],
  'base-textfield--empty': ['initial'],
  'base-select--playground': ['initial', 'selected'],
  'base-select--long-option': ['initial'],
  'base-disclosure--closed': ['initial'],
  'base-disclosure--playground': ['initial', 'opened', 'reclosed'],
  'product-header--playground': ['initial', 'selected'],
  'product-header--exercise-location': ['initial'],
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
