// The repository's md breakpoint (tokens.css) is 47rem; narrower screens are "below md".
const belowMd = '(width <= 47rem)'
const reducedMotion = '(prefers-reduced-motion: reduce)'

type Matcher = (query: string) => { matches: boolean }

const windowMatcher = (): Matcher | undefined =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? (query) => window.matchMedia(query)
    : undefined

export function isBelowMd(matcher = windowMatcher()): boolean {
  return matcher ? matcher(belowMd).matches : false
}

export function prefersReducedMotion(matcher = windowMatcher()): boolean {
  return matcher ? matcher(reducedMotion).matches : false
}
