import { execFileSync } from 'node:child_process'
import {
  cpSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../..', import.meta.url))
const migrations = 'backend/db/migrations'
const release = 'backend/integration/testdata/release'
const baseline = {
  ref: 'refs/fixtures/postgresql-baseline-v1',
  // Set a full release tag ref once the first production migration is published.
  tag: null,
  commit: 'fb764cd42192802cc6b726e9597ecc84e8818f75ed9501d24e968009282b97a5',
  tree: '192c16bd124bb01c7c044c94221a1e74b9c8312eef98b9b44d1e02f0d79b7785',
}
const fetchBaseline = [
  'fetch',
  '--no-tags',
  'origin',
  `+${baseline.tag ?? baseline.commit}:${baseline.ref}`,
]
const releases = ['previous', 'transition', 'successor']
const outputDirectories = [
  'backend/internal/dbmeta/metaqueries',
  ...releases.map((version) => `${release}/${version}/fixturequeries`),
]
const handwrittenTest = 'backend/internal/dbmeta/metaqueries/queries_test.go'

function git(args, options = {}) {
  return execFileSync('git', args, {
    cwd: root,
    env: { ...process.env, GIT_NO_REPLACE_OBJECTS: '1' },
    encoding: 'utf8',
    ...options,
  })
}

function checkBaseline() {
  try {
    const refs = git(['for-each-ref', '--format=%(refname)', baseline.ref])
    const revision = refs.trim() ? baseline.ref : baseline.commit
    const commit = git(['rev-parse', '--verify', `${revision}^{commit}`]).trim()
    const tree = git([
      'rev-parse',
      '--verify',
      `${commit}:${migrations}`,
    ]).trim()
    if (commit === baseline.commit && tree === baseline.tree) return
  } catch {
    // A shallow or offline checkout can lack the published fixture object.
  }
  throw new Error(
    `Cannot verify database baseline ${baseline.ref} at ${baseline.commit}.\n` +
      `Retry online with: git ${fetchBaseline.join(' ')}`,
  )
}

function indexEntries(paths) {
  return git(['ls-files', '--stage', '-z', '--', ...paths])
    .split('\0')
    .filter(Boolean)
    .map((entry) => {
      const tab = entry.indexOf('\t')
      const [mode, hash, stage] = entry.slice(0, tab).split(' ')
      return { mode, hash, stage, path: entry.slice(tab + 1) }
    })
}

function migrationRevision(path) {
  const match =
    /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})_[a-z0-9][a-z0-9_-]*\.sql$/.exec(
      relative(migrations, path),
    )
  if (!match) throw new Error(`Invalid production migration path: ${path}`)
  const [, year, month, day, hour, minute, second] = match
  const timestamp = `${year}-${month}-${day}T${hour}:${minute}:${second}.000Z`
  if (new Date(timestamp).toJSON() !== timestamp) {
    throw new Error(`Invalid UTC migration timestamp: ${path}`)
  }
  return `${year}${month}${day}${hour}${minute}${second}`
}

function checkMigrations() {
  const published = new Map(
    git(['ls-tree', '-z', baseline.tree])
      .split('\0')
      .filter(Boolean)
      .map((entry) => {
        const tab = entry.indexOf('\t')
        const [mode, , hash] = entry.slice(0, tab).split(' ')
        return [`${migrations}/${entry.slice(tab + 1)}`, { mode, hash }]
      }),
  )
  const tip = [...published.keys()].map(migrationRevision).sort().at(-1)
  const staged = new Map(
    indexEntries([migrations]).map((entry) => [entry.path, entry]),
  )
  const paths = readdirSync(join(root, migrations)).map(
    (name) => `${migrations}/${name}`,
  )
  const revisions = new Set()
  for (const [path, original] of published) {
    const entry = staged.get(path)
    if (
      entry?.mode !== original.mode ||
      entry.hash !== original.hash ||
      !paths.includes(path)
    ) {
      throw new Error(
        `Published migration was changed, removed, or renamed: ${path}`,
      )
    }
  }
  for (const path of paths.sort()) {
    const revision = migrationRevision(path)
    if (!published.has(path) && revision <= tip) {
      throw new Error(
        `New migration ${path} must be strictly after published revision ${tip}.`,
      )
    }
    if (revisions.has(revision))
      throw new Error(`Duplicate migration revision ${revision}.`)
    revisions.add(revision)

    const entry = staged.get(path)
    if (
      entry?.stage !== '0' ||
      entry.mode !== '100644' ||
      !lstatSync(join(root, path)).isFile()
    ) {
      throw new Error(
        `Stage the production migration as a regular SQL file: ${path}`,
      )
    }
    const actual = git(['hash-object', '--no-filters', '--', path]).trim()
    if (actual !== entry.hash) {
      if (published.has(path))
        throw new Error(`Published migration bytes changed: ${path}`)
      throw new Error(`Stage the current production migration bytes: ${path}`)
    }
  }
  for (const path of staged.keys()) {
    if (!paths.includes(path))
      throw new Error(`Production migration is missing: ${path}`)
  }
  console.log(`Verified immutable production migrations through ${tip}.`)
}

function filePaths(directory) {
  if (!lstatSync(directory, { throwIfNoEntry: false })?.isDirectory()) return []
  return readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => !entry.isDirectory())
    .map((entry) => join(entry.parentPath, entry.name))
}

function regenerate() {
  const scratch = mkdtempSync(join(tmpdir(), 'pudelkowo-db-check-'))
  try {
    for (const path of [
      'backend/db',
      'backend/sqlc.yaml',
      'backend/internal/dbmeta/queries.sql',
      ...releases.map((version) => `${release}/${version}/queries.sql`),
    ]) {
      const destination = join(scratch, path)
      mkdirSync(dirname(destination), { recursive: true })
      cpSync(join(root, path), destination, { recursive: true })
    }
    const inputs = new Set(filePaths(scratch))
    const config = join(scratch, 'backend/sqlc.yaml')
    runSchema('vet', config)
    runSchema('generate', config)
    const generated = new Set(
      filePaths(scratch)
        .filter((path) => !inputs.has(path))
        .map((path) => relative(scratch, path)),
    )
    const entries = new Map(
      indexEntries(outputDirectories)
        .filter(({ path }) => path !== handwrittenTest)
        .map((entry) => [entry.path, entry]),
    )
    const existing = outputDirectories
      .flatMap((directory) =>
        filePaths(join(root, directory)).map((path) => relative(root, path)),
      )
      .filter((path) => path !== handwrittenTest)
    const issues = []
    for (const path of new Set([
      ...generated,
      ...entries.keys(),
      ...existing,
    ])) {
      const entry = entries.get(path)
      const file = join(root, path)
      if (!generated.has(path)) {
        issues.push(`Obsolete or unexpected generated output: ${path}`)
      } else if (!entry || entry.stage !== '0') {
        issues.push(`Generated output is untracked: ${path}`)
      } else if (!lstatSync(file, { throwIfNoEntry: false })?.isFile()) {
        issues.push(
          `Generated output is missing or is not a regular file: ${path}`,
        )
      } else {
        const expected = readFileSync(join(scratch, path))
        const indexed = git(['cat-file', 'blob', entry.hash], {
          encoding: 'buffer',
        })
        if (
          entry.mode !== '100644' ||
          !expected.equals(indexed) ||
          !expected.equals(readFileSync(file))
        ) {
          issues.push(`Generated output is stale: ${path}`)
        }
      }
    }
    for (const directory of outputDirectories) {
      if (![...generated].some((file) => file.startsWith(`${directory}/`))) {
        issues.push(`sqlc produced no output in ${directory}`)
      }
    }
    if (issues.length) {
      throw new Error(
        `${issues.sort().join('\n')}\nRun bash tools/db-checks/schema.sh generate, remove obsolete outputs and stage the result.`,
      )
    }
    console.log(
      'Verified sqlc output for production and all three rehearsal readers.',
    )
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}

function runSchema(command, ...args) {
  execFileSync('bash', ['tools/db-checks/schema.sh', command, ...args], {
    cwd: root,
    stdio: 'inherit',
  })
}

try {
  if (process.argv[2] === '--fetch-baseline') {
    git(fetchBaseline, { stdio: 'inherit' })
    checkBaseline()
  } else {
    checkBaseline()
    checkMigrations()
    runSchema('validate')
    regenerate()
  }
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
