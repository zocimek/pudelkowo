export const sections = ['playground', 'exercises', 'progress'] as const
export type Section = (typeof sections)[number]
export type Page = Section | 'home' | 'exercise' | 'missing' | 'access'

const accessHash = '#/access'
const fallbackHash = '#/playground'

export function pageFromHash(hash: string): Page {
  const path = hash.replace(/^#/, '')
  if (path === '' || path === '/') return 'playground'
  if (path === '/home') return 'home'
  if (hash === accessHash || hash.startsWith(accessHash + '?')) return 'access'
  for (const section of sections) {
    if (path === '/' + section) return section
  }
  if (/^\/exercise\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(path)) return 'exercise'
  return 'missing'
}

function guestHash(hash: string): string {
  const page = pageFromHash(hash)
  return hash.startsWith('#') && page !== 'access' && page !== 'missing'
    ? hash
    : fallbackHash
}

export function accessHref(originHash: string): string {
  return (
    accessHash + '?returnTo=' + encodeURIComponent(guestHash(originHash || '#'))
  )
}

export function guestReturnHref(hash: string): string {
  const search = hash.slice(accessHash.length)
  return guestHash(new URLSearchParams(search).get('returnTo') ?? '')
}
