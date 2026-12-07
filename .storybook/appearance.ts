import { createContext } from 'react'
import type { Appearance } from '../src/design-system/learner/navigation'

export const StoryAppearance = createContext<{
  preference: Appearance
  change: (preference: Appearance) => void
} | null>(null)
