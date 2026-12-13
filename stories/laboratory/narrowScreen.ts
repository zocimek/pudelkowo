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

// How far to scroll so the step-effect region (heading through the "Next"
// line) is visible, keeping up to the given margins where the region leaves
// room for them. A region taller than the viewport keeps its heading in view.
export function stepRevealDelta(
  region: { top: number; bottom: number },
  viewport: number,
  margin: { start: number; end: number },
): number {
  const { top, bottom } = region
  if (top >= 0 && bottom <= viewport) return 0
  const spare = Math.max(0, viewport - (bottom - top))
  const start = Math.min(margin.start, spare / 2)
  // Browsers settle scroll positions on whole pixels, so return a whole-pixel
  // delta from the range that keeps the heading top at or below 0 and the
  // "Next" line bottom inside the viewport.
  const lowest = Math.ceil(bottom - viewport)
  const highest = Math.floor(top)
  if (lowest > highest) return Math.floor(top - start)
  const ideal =
    top < 0 || spare === 0
      ? top - start
      : bottom - viewport + Math.min(margin.end, spare / 2)
  return Math.min(highest, Math.max(lowest, Math.round(ideal)))
}
