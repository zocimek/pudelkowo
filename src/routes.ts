export const sections = ['playground', 'exercises', 'progress'] as const
export type Section = (typeof sections)[number]
export type Page = Section | 'home' | 'exercise' | 'missing' | 'access'

const accessHash = '#/access'
const fallbackHash = '#/playground'

export function pageFromHash(hash: string): Page {
  const path = hash.replace(/^#/, '')
  if (path === '' || path === '/') return 'playground'
  if (path === '/home') return 'home'
  if (
    hash === accessHash ||
    hash.startsWith(accessHash + '?') ||
    accessMode(hash) !== 'signin'
  )
    return 'access'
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
  return guestHash(accessSearch(hash).get('returnTo') ?? '')
}

export type AccessMode =
  'signin' | 'enroll' | 'resend' | 'recover' | 'activate' | 'reset'

export function accessMode(hash: string): AccessMode {
  const path = hash.split('?')[0]
  switch (path) {
    case '#/access/enroll':
      return 'enroll'
    case '#/access/resend':
      return 'resend'
    case '#/access/recover':
      return 'recover'
    case '#/access/activate':
      return 'activate'
    case '#/access/reset':
      return 'reset'
    default:
      return 'signin'
  }
}

export function accessModeHref(mode: AccessMode, origin: string) {
  return accessHref(origin).replace(
    accessHash,
    mode === 'signin' ? accessHash : accessHash + '/' + mode,
  )
}

export function accessToken(hash: string) {
  const mode = accessMode(hash)
  if (mode !== 'activate' && mode !== 'reset') return null
  const values = accessSearch(hash).getAll('token')
  return values.length === 1 && /^[!-~]{1,512}$/.test(values[0]!)
    ? values[0]!
    : null
}

function accessSearch(hash: string) {
  return new URLSearchParams(hash.split('?').slice(1).join('?'))
}

export function scrubAccessToken(hash: string) {
  const mode = accessMode(hash)
  if (mode !== 'activate' && mode !== 'reset') return hash
  return accessSearch(hash).has('token')
    ? accessModeHref(mode, guestReturnHref(hash))
    : hash
}
