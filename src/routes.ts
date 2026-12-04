export const sections = ['playground', 'exercises', 'progress'] as const
export type Section = (typeof sections)[number]
export type Page = Section | 'exercise' | 'missing'

export function pageFromHash(hash: string): Page {
  const path = hash.replace(/^#/, '')
  if (path === '' || path === '/') return 'playground'
  for (const section of sections) {
    if (path === '/' + section) return section
  }
  if (/^\/exercise\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(path)) return 'exercise'
  return 'missing'
}
