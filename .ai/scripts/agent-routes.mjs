import { posix } from 'node:path'

export const BUDGETS = { root: 150, unit: 120 }

const IMPORT = '@AGENTS.md'
const FENCE = /^\s*(```|~~~)/
const HEADING = /^#{1,6}\s+(.+?)\s*#*\s*$/
// Destination is either <wrapped> or bare, optionally followed by a title.
const LINK =
  /\[[^\]]*\]\(\s*(?:<([^>]*)>|([^)\s]+))(?:\s+(?:"[^"]*"|'[^']*'|\([^)]*\)))?\s*\)/g
const SCHEME = /^[a-z][a-z0-9+.-]*:/i

function proseLines(markdown) {
  let fenced = false
  return markdown.split('\n').map((line) => {
    if (FENCE.test(line)) {
      fenced = !fenced
      return ''
    }
    return fenced ? '' : line
  })
}

function slugify(heading) {
  return heading
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-')
}

export function headingSlugs(markdown) {
  const seen = new Map()
  const slugs = new Set()
  for (const line of proseLines(markdown)) {
    const match = HEADING.exec(line)
    if (!match) continue
    const base = slugify(match[1])
    const count = seen.get(base) ?? 0
    seen.set(base, count + 1)
    slugs.add(count === 0 ? base : `${base}-${count}`)
  }
  return slugs
}

function routes(markdown) {
  return proseLines(markdown).flatMap((line, index) =>
    [...line.matchAll(LINK)]
      .map((match) => match[1] ?? match[2])
      .filter((target) => !SCHEME.test(target))
      .map((target) => ({ target, line: index + 1 })),
  )
}

function checkRoute({ file, dir, target, line, exists, read }) {
  const [path, anchor] = target.split('#')
  const resolved = path ? posix.normalize(posix.join(dir, path)) : file
  const where = `${file}:${line}:`
  if (resolved.startsWith('..')) {
    return [`${where} route ${target} leaves the repository`]
  }
  const key = resolved.replace(/\/$/, '')
  if (!exists(key)) return [`${where} route ${path} does not exist`]
  if (anchor && key.endsWith('.md') && !headingSlugs(read(key)).has(anchor)) {
    return [`${where} anchor #${anchor} not found in ${key}`]
  }
  return []
}

function lineCount(text) {
  const count = text.split('\n').length
  return text.endsWith('\n') ? count - 1 : count
}

export function checkInstructionFile({ file, exists, read }) {
  const dir = posix.dirname(file)
  const text = read(file)
  const scope = dir === '.' ? 'root' : 'unit'
  const errors = []

  const length = lineCount(text)
  if (length > BUDGETS[scope]) {
    errors.push(
      `${file}: ${length} lines exceeds the ${scope} budget of ${BUDGETS[scope]}`,
    )
  }

  const claude = posix.join(dir, 'CLAUDE.md')
  if (!exists(claude) || read(claude).trim() !== IMPORT) {
    errors.push(`${claude} must contain only ${IMPORT}`)
  }

  for (const route of routes(text)) {
    errors.push(...checkRoute({ file, dir, ...route, exists, read }))
  }
  return errors
}

export function instructionFiles(gitOutput) {
  return gitOutput
    .split('\0')
    .filter((path) => path === 'AGENTS.md' || path.endsWith('/AGENTS.md'))
}

export function runCheck({ files, exists, read }) {
  if (files.length === 0) {
    return { code: 1, output: 'No AGENTS.md files found.\n' }
  }
  const errors = files.flatMap((file) =>
    checkInstructionFile({ file, exists, read }),
  )
  if (errors.length > 0) return { code: 1, output: `${errors.join('\n')}\n` }
  return { code: 0, output: `Checked ${files.length} AGENTS.md files.\n` }
}
