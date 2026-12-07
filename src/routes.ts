export const sections = ['playground', 'exercises', 'progress'] as const
export type Section = (typeof sections)[number]
export const publicSections = [
  'home',
  'academy',
  'training',
  'account',
] as const
export type Page =
  Section | (typeof publicSections)[number] | 'exercise' | 'missing'

export function pageFromHash(hash: string): Page {
  const path = hash.replace(/^#/, '')
  if (path === '' || path === '/') return 'home'
  for (const section of [...sections, ...publicSections]) {
    if (path === '/' + section) return section
  }
  if (/^\/exercise\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(path)) return 'exercise'
  return 'missing'
}
