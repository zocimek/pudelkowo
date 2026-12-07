export const paths = {
  library: 'exercises',
  scenario: 'scenario/demo-trays',
  total: 'scenario/demo-trays/exercise/demo-total',
  inverse: 'scenario/demo-trays/exercise/demo-trays-needed',
  shared: 'exercise/demo-trays-needed',
  lock: 'exercise/demo-lock',
  missing: 'exercise/missing',
} as const
export type Item = 'total' | 'inverse' | 'lock'
export function destination(path: string) {
  switch (path) {
    case paths.library:
      return 's01'
    case paths.scenario:
      return 's02'
    case paths.inverse:
    case paths.total:
    case paths.shared:
    case paths.lock:
      return 's03'
    default:
      return 's04'
  }
}
export function question(path: string): Item {
  if (path === paths.lock) return 'lock'
  if (path === paths.total) return 'total'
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
