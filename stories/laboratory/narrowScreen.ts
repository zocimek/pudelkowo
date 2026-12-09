// The repository's md breakpoint (tokens.css) is 47rem; narrower screens are "below md".
const belowMd = '(width <= 47rem)'

export function isBelowMd(
  matcher:
    ((query: string) => { matches: boolean }) | undefined = typeof window !==
    'undefined' && typeof window.matchMedia === 'function'
    ? (query) => window.matchMedia(query)
    : undefined,
): boolean {
  return matcher ? matcher(belowMd).matches : false
}
