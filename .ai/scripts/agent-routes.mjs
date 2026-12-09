import { posix } from 'node:path'

export const BUDGETS = { root: 150, unit: 120 }

const IMPORT = '@AGENTS.md'
const FENCE = /^ {0,3}(`{3,}|~{3,})(.*)$/
const ATX = /^ {0,3}#{1,6}\s+(.+?)(?:\s+#+)?\s*$/
const SETEXT = /^ {0,3}(=+|-+)\s*$/
const INLINE_CODE = /(`+)(?!`)[\s\S]*?(?<!`)\1(?!`)/g
// Destination is either <wrapped> or bare, optionally followed by a title.
const LINK =
  /\[[^\]]*\]\(\s*(?:<([^>]*)>|([^)\s]+))(?:\s+(?:"[^"]*"|'[^']*'|\([^)]*\)))?\s*\)/g
const DEFINITION = /^ {0,3}\[[^\]]+\]:\s*(?:<([^>]*)>|(\S+))/
const SCHEME = /^[a-z][a-z0-9+.-]*:/i

function closesFence(fence, match) {
  return (
    match !== null &&
    match[1][0] === fence[0] &&
    match[1].length >= fence.length &&
    match[2].trim() === ''
  )
}

// Blanks fenced code so it yields neither headings nor routes.
function proseLines(markdown) {
  let fence = null
  return markdown.split('\n').map((line) => {
    const match = FENCE.exec(line)
    if (fence) {
      if (closesFence(fence, match)) fence = null
      return ''
    }
    if (match) fence = match[1]
    return match ? '' : line
  })
}

function slugify(heading) {
  return heading
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-')
}

function headingTexts(markdown) {
  const lines = proseLines(markdown)
  return lines.flatMap((line, index) => {
    const atx = ATX.exec(line)
    if (atx) return [atx[1]]
    const next = lines[index + 1] ?? ''
    const paragraph = line.trim() !== '' && !SETEXT.test(line)
    return paragraph && SETEXT.test(next) ? [line.trim()] : []
  })
}

export function headingSlugs(markdown) {
  const seen = new Map()
  const slugs = new Set()
  for (const heading of headingTexts(markdown)) {
    const base = slugify(heading)
    const count = seen.get(base) ?? 0
    seen.set(base, count + 1)
    slugs.add(count === 0 ? base : `${base}-${count}`)
  }
  return slugs
}

function routes(markdown) {
  return proseLines(markdown).flatMap((line, index) => {
    const prose = line.replace(INLINE_CODE, '')
    const definition = DEFINITION.exec(prose)
    return [...(definition ? [definition] : []), ...prose.matchAll(LINK)]
      .map((match) => match[1] ?? match[2])
      .filter((target) => !SCHEME.test(target))
      .map((target) => ({ target, line: index + 1 }))
  })
}

function decodeTarget(target) {
  const hash = target.indexOf('#')
  const raw = hash < 0 ? target : target.slice(0, hash)
  const anchor = hash < 0 ? '' : target.slice(hash + 1)
  try {
    return {
      raw,
      path: decodeURIComponent(raw),
      anchor: decodeURIComponent(anchor),
    }
  } catch {
    return null
  }
}

function checkRoute({ file, dir, target, line, exists, read }) {
  const where = `${file}:${line}:`
  const decoded = decodeTarget(target)
  if (!decoded) return [`${where} route ${target} is not a valid URL path`]
  const { raw, path, anchor } = decoded
  const resolved = path ? posix.normalize(posix.join(dir, path)) : file
  if (resolved.startsWith('..')) {
    return [`${where} route ${target} leaves the repository`]
  }
  const key = resolved.replace(/\/$/, '')
  if (!exists(key)) return [`${where} route ${raw} does not exist`]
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
