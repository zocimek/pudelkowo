export const paths = {
  library: 'exercises',
  scenario: 'scenario/demo-trays',
  total: 'scenario/demo-trays/exercise/demo-total',
  inverse: 'scenario/demo-trays/exercise/demo-trays-needed',
  shared: 'exercise/demo-trays-needed',
  lock: 'exercise/demo-lock',
  missing: 'exercise/missing',
  lab: 'exercise/demo-program',
  memberLab: 'scenario/demo-trays/exercise/demo-program',
  home: 'home',
  academy: 'academy',
  guide: 'instructions',
  progress: 'progress',
  privateProgress: 'profile/history',
  access: 'access',
  register: 'access/register',
  profiles: 'profiles',
  transfer: 'transfer',
  sync: 'devices',
  practice: 'practice',
  settings: 'settings',
  recover: 'recover',
  verify: 'verify',
  manage: 'family/confirm',
  scratch: 'playground',
  academyPath: 'academy/path',
  practiceTotal: 'practice/total',
  practiceLock: 'practice/lock',
} as const
export type Item = 'total' | 'inverse' | 'lock'
export function destination(path: string) {
  switch (path) {
    case paths.recover:
      return 's16'
    case paths.verify:
      return 's17'
    case paths.manage:
      return 's18'
    case paths.scratch:
      return 's19'
    case paths.academyPath:
      return 's20'
    case paths.library:
      return 's01'
    case paths.scenario:
      return 's02'
    case paths.inverse:
    case paths.total:
    case paths.shared:
    case paths.practiceTotal:
    case paths.practiceLock:
    case paths.lock:
      return 's03'
    case paths.lab:
    case paths.memberLab:
      return 's05'
    case paths.home:
      return 's06'
    case paths.academy:
      return 's07'
    case paths.guide:
      return 's08'
    case paths.progress:
    case paths.privateProgress:
      return 's09'
    case paths.register:
    case paths.access:
      return 's10'
    case paths.profiles:
      return 's11'
    case paths.transfer:
      return 's12'
    case paths.sync:
      return 's13'
    case paths.practice:
      return 's14'
    case paths.settings:
      return 's15'
    default:
      return 's04'
  }
}
export function question(path: string): Item {
  if (path === paths.lock || path === paths.practiceLock) return 'lock'
  if (path === paths.total || path === paths.practiceTotal) return 'total'
  return 'inverse'
}
const integer = /^[+-]?[0-9]+$/
export function check(item: Item, raw: string) {
  if (raw.length > 256) return 'long'
  const value = raw.replace(/^ +| +$/g, '')
  if (item === 'lock') {
    if (!raw) return 'blank'
    if (raw === '007') return 'success'
    if (integer.test(raw)) return BigInt(raw) === 7n ? 'width' : 'wrong'
    return 'difference'
  }
  if (!value) return 'blank'
  if (/[0-9][ \u00a0\u202f]+[0-9]/.test(value)) return 'group'
  if (value.startsWith('−')) return 'minus'
  if (!integer.test(value)) return 'integer'
  return BigInt(value) === (item === 'total' ? 12n : 7n) ? 'success' : 'wrong'
}

// Scenario membership changes the return link, but both links open the same answer.
export const materialIdentity = (path: string) =>
  path === paths.inverse ? paths.shared : path

export function transferGuestState<K extends string, T>(
  records: Partial<Record<K | 'guest', T>>,
  recipient: K,
) {
  if (records.guest === undefined) return records
  const { guest, ...remaining } = records
  return { ...remaining, [recipient]: guest } as Partial<Record<K | 'guest', T>>
}

export function onlyGuestAttempts<T>(attempts: Record<string, T>) {
  return Object.fromEntries(
    Object.entries(attempts).filter(([key]) => key.startsWith('guest-0-')),
  )
}
