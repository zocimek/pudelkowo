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

// Which edge of the step-effect region (heading through the "Next" line) to
// align so the whole region is visible; null when it already is. A region
// taller than the viewport keeps its heading in view.
export function stepRevealEdge(
  top: number,
  bottom: number,
  viewport: number,
): 'start' | 'end' | null {
  if (top < 0 || bottom - top > viewport) return 'start'
  return bottom > viewport ? 'end' : null
}
