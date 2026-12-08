import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import {
  appendFileSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

const source = fileURLToPath(new URL('../..', import.meta.url))
const baselineRef = 'refs/fixtures/postgresql-baseline-v1'
const baselineCommit =
  'fb764cd42192802cc6b726e9597ecc84e8818f75ed9501d24e968009282b97a5'
const migrations = 'backend/db/migrations'
const published = `${migrations}/20261208000000_schema_compatibility.sql`
const generated = 'backend/internal/dbmeta/metaqueries/queries.sql.go'
const obsolete = 'backend/internal/dbmeta/metaqueries/obsolete.go'
const successor = 'backend/integration/testdata/release/successor/queries.sql'
const transition = 'backend/integration/testdata/release/transition/queries.sql'
const later = `${migrations}/20261209000000_add_fixture_table.sql`
const leapDay = `${migrations}/20280229235959_leap_day.sql`
const validSQL =
  '-- +goose Up\nCREATE TABLE pudelkowo.check_fixture(id integer);\n-- +goose Down\nDROP TABLE pudelkowo.check_fixture;\n'

const git = (cwd, ...args) =>
  execFileSync('git', args, { cwd, encoding: 'utf8' })
const check = (cwd) => {
  const result = spawnSync('npm', ['run', 'check:db'], {
    cwd,
    encoding: 'utf8',
  })
  assert.ifError(result.error)
  return { status: result.status, output: result.stdout + result.stderr }
}

function assertPass(cwd) {
  const { status, output } = check(cwd)
  assert.equal(status, 0, output)
  assert.match(output, /Verified immutable production migrations/)
  assert.match(
    output,
    /Verified sqlc output for production and all three rehearsal readers/,
  )
}

function assertFailure(cwd, diagnostic) {
  const { status, output } = check(cwd)
  assert.equal(status, 1, output)
  assert.match(output, diagnostic)
}

test('database validation in a clean clone and with isolated drift controls', async (t) => {
  const temporary = mkdtempSync(join(tmpdir(), 'pudelkowo-db-controls-'))
  t.after(() => rmSync(temporary, { recursive: true, force: true }))
  const checkout = join(temporary, 'candidate')
  const shallow = join(temporary, 'shallow')
  function cloneShallow(destination) {
    git(
      temporary,
      'clone',
      '--quiet',
      '--depth=1',
      '--no-tags',
      pathToFileURL(source).href,
      destination,
    )
  }
  cloneShallow(checkout)
  git(
    checkout,
    'fetch',
    '--quiet',
    '--no-tags',
    '--depth=1',
    'origin',
    `${baselineCommit}:${baselineRef}`,
  )
  const write = (path, data) => writeFileSync(join(checkout, path), data)
  const stage = (...paths) => git(checkout, 'add', '--', ...paths)

  await t.test(
    'clean checkout passes without changing the index or worktree',
    () => {
      assert.equal(git(checkout, 'status', '--porcelain'), '')
      assertPass(checkout)
      assert.equal(git(checkout, 'status', '--porcelain'), '')
    },
  )

  await t.test(
    'shallow checkout without the trusted object reports the exact fetch',
    () => {
      cloneShallow(shallow)
      assertFailure(
        shallow,
        /Retry online with: git fetch --no-tags origin \+fb764cd42192802cc6b726e9597ecc84e8818f75ed9501d24e968009282b97a5:refs\/fixtures\/postgresql-baseline-v1/,
      )
    },
  )

  const controls = [
    [
      'moved baseline ref',
      () => {
        git(checkout, 'update-ref', baselineRef, 'HEAD')
      },
      /Cannot verify database baseline/,
    ],
    [
      'working published edit',
      () => {
        appendFileSync(
          join(checkout, published),
          '\n-- changed published bytes\n',
        )
      },
      /Published migration bytes changed/,
    ],
    [
      'staged published edit',
      () => {
        appendFileSync(
          join(checkout, published),
          '\n-- changed published bytes\n',
        )
        stage(published)
      },
      /Published migration was changed, removed, or renamed/,
    ],
    [
      'deleted published migration',
      () => {
        rmSync(join(checkout, published))
        stage(published)
      },
      /Published migration was changed, removed, or renamed/,
    ],
    [
      'renamed published migration',
      () => {
        renameSync(join(checkout, published), join(checkout, later))
        stage(migrations)
      },
      /Published migration was changed, removed, or renamed/,
    ],
    [
      'backdated migration',
      () => {
        const early = `${migrations}/20261207000000_backdated.sql`
        write(early, validSQL)
        stage(early)
      },
      /must be strictly after published revision 20261208000000/,
    ],
    [
      'stale tracked sqlc bytes',
      () => {
        appendFileSync(join(checkout, generated), '\n// stale output\n')
        stage(generated)
      },
      /Generated output is stale: .*queries\.sql\.go/,
    ],
    [
      'missing sqlc output',
      () => {
        rmSync(join(checkout, generated))
      },
      /Generated output is missing or is not a regular file: .*queries\.sql\.go/,
    ],
    [
      'obsolete tracked sqlc output',
      () => {
        write(obsolete, 'package metaqueries\n')
        stage(obsolete)
      },
      /Obsolete or unexpected generated output: .*obsolete\.go/,
    ],
    [
      'new untracked sqlc output',
      () => {
        write(obsolete, 'package metaqueries\n')
      },
      /Obsolete or unexpected generated output: .*obsolete\.go/,
    ],
    [
      'expected sqlc output left untracked',
      () => {
        git(checkout, 'rm', '--quiet', '--cached', '--', generated)
      },
      /Generated output is untracked: .*queries\.sql\.go/,
    ],
    [
      'successor query incompatible with contraction',
      () => {
        write(
          successor,
          '-- name: ReadSentinel :one\nSELECT value FROM rehearsal.sentinel WHERE id = $1;\n',
        )
      },
      /column "value" does not exist/,
    ],
  ]
  controls.push([
    'transition query works at B but fails after contraction',
    () =>
      write(
        transition,
        '-- name: ReadSentinel :one\nSELECT value FROM rehearsal.sentinel WHERE id = $1;\n',
      ),
    /column "value" does not exist/,
  ])
  controls.push([
    'tool source checksum mismatch',
    () => {
      const sums = 'tools/db-checks/go.sum'
      const file = readFileSync(join(checkout, sums), 'utf8')
      write(
        sums,
        file.replace(/(^github\.com\/sqlc-dev\/sqlc v1\.31\.1 h1:)./m, '$1A'),
      )
    },
    /checksum mismatch/,
  ])
  for (const [timestamp, reason] of [
    ['20261340000000', 'month overflow'],
    ['20270431000000', 'April day overflow'],
    ['20270229000000', 'non-leap February 29'],
    ['20270101240000', 'hour overflow'],
    ['20270101006000', 'minute overflow'],
    ['20270101000060', 'second overflow'],
  ]) {
    controls.push([
      `invalid migration timestamp (${reason})`,
      () => {
        const path = `${migrations}/${timestamp}_invalid_timestamp.sql`
        write(path, validSQL)
        stage(path)
      },
      new RegExp(`Invalid UTC migration timestamp: .*${timestamp}`),
    ])
  }
  for (const [name, mutate, diagnostic] of controls) {
    await t.test(name, () => {
      try {
        mutate()
        const before = git(checkout, 'status', '--porcelain')
        assertFailure(checkout, diagnostic)
        assert.equal(git(checkout, 'status', '--porcelain'), before)
      } finally {
        git(checkout, 'update-ref', baselineRef, baselineCommit)
        git(checkout, 'reset', '--quiet', '--hard', 'HEAD')
        git(checkout, 'clean', '-qfd')
      }
    })
  }

  await t.test(
    'valid later migration passes with frozen generated output',
    () => {
      write(later, validSQL)
      write(leapDay, validSQL.replaceAll('check_fixture', 'leap_fixture'))
      stage(later, leapDay)
      assertPass(checkout)
      assert.equal(
        git(checkout, 'status', '--porcelain'),
        `A  ${later}\nA  ${leapDay}\n`,
      )
    },
  )
})
