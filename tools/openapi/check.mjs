import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  appendFileSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../..', import.meta.url))
const fixture = 'contracts/fixtures/interop/openapi.yaml'
const access = 'contracts/individual-access/v1/openapi.yaml'
const family = 'contracts/family-access/v1/openapi.yaml'
const preferences = 'contracts/profile-preferences/v1/openapi.yaml'
const toolchain = join(root, 'tools/openapi/toolchain.sh')
const oasdiff = join(root, 'tools/openapi/.bin/oasdiff')
const outputs = [
  {
    generator: 'go',
    file: 'backend/internal/contractfixture/generated/fixture.gen.go',
  },
  { generator: 'ts', file: 'tests/fixtures/openapi/generated/schema.ts' },
  {
    generator: 'go',
    file: 'backend/internal/individualaccess/generated/access.gen.go',
  },
  { generator: 'ts', file: 'src/api/individual-access/generated/schema.ts' },
  {
    generator: 'go',
    file: 'backend/internal/familyaccess/generated/access.gen.go',
  },
  { generator: 'ts', file: 'src/api/family-access/generated/schema.ts' },
  {
    generator: 'go',
    file: 'backend/internal/profilepreferences/generated/preferences.gen.go',
  },
  { generator: 'ts', file: 'src/api/profile-preferences/generated/schema.ts' },
].map(({ generator, file }) => ({
  generator,
  file,
  dir: file.slice(0, file.lastIndexOf('/')),
}))
const failures = []

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: root,
    encoding: 'utf8',
    ...options,
  })
  if (result.error) throw result.error
  if (result.signal)
    throw new Error(`${command} terminated with ${result.signal}`)
  return result
}

function command(command, args, options) {
  const result = run(command, args, options)
  assert.equal(
    result.status,
    0,
    `${command} ${args.join(' ')} exited ${result.status}\n${result.stderr ?? ''}`,
  )
  return result.stdout
}

function stage(name, check) {
  console.log(`\n== OpenAPI: ${name} ==`)
  try {
    const priorFailures = failures.length
    check()
    if (failures.length === priorFailures) console.log(`PASS: ${name}`)
  } catch (error) {
    failures.push(name)
    console.error(`FAIL: ${name}\n${error.message}`)
  }
}

function regenerate(cwd, generator) {
  for (const { dir } of outputs.filter(
    (output) => output.generator === generator,
  ))
    rmSync(join(cwd, dir), { recursive: true, force: true })
  command('bash', [toolchain, `generate-${generator}`, cwd], {
    stdio: 'inherit',
  })
}

function generatedStatus(cwd, { dir, file }) {
  // Pass tracked and newly generated paths, including ignored ones, to check-ignore.
  const paths = command(
    'git',
    ['ls-files', '-z', '--cached', '--others', '--', dir],
    { cwd },
  )
  const ignored = run('git', ['check-ignore', '--no-index', '-z', '--stdin'], {
    cwd,
    input: `${dir}\0${file}\0${paths}`,
  })
  assert.notEqual(
    ignored.status,
    0,
    `Generated paths are Git-ignored:\n${ignored.stdout.replaceAll('\0', '\n')}`,
  )
  assert.equal(ignored.status, 1, ignored.stderr)

  const diff = run(
    'git',
    ['diff', '--exit-code', '--name-status', 'HEAD', '--', dir],
    { cwd },
  )
  assert.ok([0, 1].includes(diff.status), diff.stderr)
  const status = command(
    'git',
    ['status', '--porcelain=v1', '--untracked-files=all', '--', dir],
    { cwd },
  )
  if (diff.stdout) process.stdout.write(diff.stdout)
  if (status) process.stdout.write(status)
  return { diff: diff.status, status: status.trimEnd() }
}

function checkDrift() {
  const scratch = mkdtempSync(join(resolve(tmpdir()), 'pudelkowo-api-drift-'))
  const checkouts = [
    join(scratch, 'candidate'),
    join(scratch, 'other-path', 'candidate'),
  ]
  const owned = []
  const gitArgs = ['-c', `core.hooksPath=${join(scratch, 'no-hooks')}`]
  const git = (args, options) => command('git', [...gitArgs, ...args], options)
  try {
    const candidate = git(['rev-parse', '--verify', 'HEAD^{commit}']).trim()
    console.log(`Committed generation oracle: ${candidate}`)
    for (const checkout of checkouts) {
      stage(`detached worktree at ${checkout}`, () => {
        git(['worktree', 'add', '--detach', checkout, candidate])
        owned.push(checkout)
        assert.equal(
          git(['status', '--porcelain=v1', '--untracked-files=all'], {
            cwd: checkout,
          }),
          '',
        )
        for (const generator of ['go', 'ts']) {
          stage(`${generator} generation at ${checkout}`, () => {
            regenerate(checkout, generator)
            for (const output of outputs.filter(
              (output) => output.generator === generator,
            ))
              assert.deepEqual(generatedStatus(checkout, output), {
                diff: 0,
                status: '',
              })
          })
        }
      })
    }

    if (owned.length !== checkouts.length)
      throw new Error('Both detached worktrees are required for drift controls')
    const [mutations, probe] = checkouts
    for (const output of outputs) {
      const obsolete = `${output.dir}/obsolete.fixture`
      const mutationsForOutput = [
        [
          'stale',
          output.file,
          ' M',
          1,
          () =>
            appendFileSync(
              join(mutations, output.file),
              '\n// stale output control\n',
            ),
        ],
        [
          'obsolete',
          obsolete,
          ' D',
          1,
          () =>
            writeFileSync(
              join(mutations, obsolete),
              'obsolete output control\n',
            ),
        ],
        [
          'missing',
          output.file,
          '??',
          0,
          () => rmSync(join(mutations, output.file)),
        ],
      ]
      for (const [label, path, status, diff, mutate] of mutationsForOutput) {
        stage(`${output.file} ${label} output control`, () => {
          // Recreate only the two disposable worktrees' state from the committed candidate.
          for (const checkout of checkouts) {
            for (const { dir } of outputs)
              rmSync(join(checkout, dir), { recursive: true, force: true })
            git(['checkout', '--detach', '--force', candidate], {
              cwd: checkout,
            })
            git(
              [
                'restore',
                '--source=HEAD',
                '--worktree',
                '--',
                ...outputs.map(({ dir }) => dir),
              ],
              { cwd: checkout },
            )
            assert.equal(
              git(['status', '--porcelain=v1', '--untracked-files=all'], {
                cwd: checkout,
              }),
              '',
            )
          }
          mutate()
          git(['add', '-A', '--', output.dir], { cwd: mutations })
          git(
            [
              '-c',
              'user.name=OpenAPI controls',
              '-c',
              'user.email=openapi@example.invalid',
              'commit',
              '--no-gpg-sign',
              '-m',
              `Control: ${output.generator} ${label} output`,
            ],
            { cwd: mutations },
          )
          const control = git(['rev-parse', 'HEAD'], { cwd: mutations }).trim()
          git(['checkout', '--detach', control], { cwd: probe })
          assert.equal(
            git(['status', '--porcelain=v1', '--untracked-files=all'], {
              cwd: probe,
            }),
            '',
          )
          console.log(`Control commit: ${control}`)
          regenerate(probe, output.generator)
          assert.deepEqual(generatedStatus(probe, output), {
            diff,
            status: `${status} ${path}`,
          })
        })
      }
    }
  } finally {
    const priorFailures = failures.length
    for (const checkout of owned) {
      stage(`remove owned worktree ${checkout}`, () => {
        git(['worktree', 'remove', '--force', checkout])
      })
    }
    if (failures.length === priorFailures) {
      rmSync(scratch, { recursive: true, force: true })
    } else {
      console.error(`Preserved worktrees for cleanup under ${scratch}`)
    }
  }
}

function checkCompatibility() {
  const scratch = mkdtempSync(join(resolve(tmpdir()), 'pudelkowo-api-diff-'))
  try {
    const config = join(scratch, 'empty.yaml')
    writeFileSync(config, '{}\n')
    const diff = (subcommand, inputs, flags) => {
      const result = run(oasdiff, [
        '--config',
        config,
        subcommand,
        ...inputs,
        '--allow-external-refs=false',
        ...flags,
      ])
      process.stdout.write(result.stdout)
      process.stderr.write(result.stderr)
      console.log(`oasdiff ${subcommand} exit ${result.status}`)
      return result
    }
    const lint = (path) =>
      assert.equal(
        diff('validate', [path], ['--fail-on', 'WARN']).status,
        0,
        path,
      )
    const breaking = (base, revision, level = 'WARN') =>
      diff(
        'breaking',
        [base, revision],
        ['--fail-on', level, '--format', 'json'],
      )
    const assertFinding = (result, code, id, level, text) => {
      assert.equal(
        result.status,
        code,
        `Expected oasdiff exit ${code} for ${id}`,
      )
      const findings = JSON.parse(result.stdout)
      assert.equal(findings.length, 1, 'Expected exactly one control finding')
      const [finding] = findings
      assert.equal(finding.id, id)
      assert.equal(finding.level, level)
      assert.equal(finding.operation, 'POST')
      assert.equal(finding.path, '/fixture/{probe}')
      assert.equal(finding.text, text)
    }

    stage('PR-base compatibility', () => {
      const ref = process.env.API_BASE_REF || 'origin/main'
      const retrieval = `Fetch the comparison base with git fetch origin and set API_BASE_REF to the fetched PR base ref or commit (${ref}).`
      const baseline = run('git', [
        'rev-parse',
        '--verify',
        '--end-of-options',
        `${ref}^{commit}`,
      ])
      assert.equal(
        baseline.status,
        0,
        `Cannot resolve API base ${ref}. ${retrieval}`,
      )
      const sha = baseline.stdout.trim()
      for (const contract of [fixture, access, family, preferences]) {
        if (!command('git', ['ls-tree', sha, '--', contract])) {
          console.log(`No predecessor for ${contract} at ${ref} (${sha}).`)
          continue
        }
        console.log(`Comparing ${contract} with API base ${ref} (${sha})`)
        const base = join(scratch, 'pr-base.yaml')
        writeFileSync(base, command('git', ['show', `${sha}:${contract}`]))
        const result = breaking(base, contract)
        assert.equal(
          result.status,
          0,
          `Comparison with ${ref} (${sha}) failed. ${result.status === 102 ? retrieval : 'See the unfiltered report above.'}`,
        )
      }
    })

    const source = readFileSync(join(root, fixture), 'utf8')
    const variant = (name, pattern, replacement) => {
      assert.equal(
        [...source.matchAll(pattern)].length,
        1,
        `Expected one mutation target for ${name}`,
      )
      const path = join(scratch, `${name}.yaml`)
      writeFileSync(path, source.replace(pattern, replacement))
      lint(fixture)
      lint(path)
      return path
    }

    stage('count became required (ERR)', () => {
      const required = variant(
        'required',
        /required: \[mode, labels\]/g,
        'required: [mode, labels, count]',
      )
      assertFinding(
        breaking(fixture, required),
        1,
        'request-property-became-required',
        3,
        'the request property `count` became required',
      )
    })
    stage('optional count stopped accepting null (ERR)', () => {
      const nullable = /^openapi: 3\.0\.3$/m.test(source)
        ? variant('non-null', /\n          nullable: true(?=\n)/g, '')
        : variant(
            'non-null',
            /type: \[integer, ['"]null['"]\]/g,
            'type: integer',
          )
      assertFinding(
        breaking(fixture, nullable),
        1,
        'request-property-became-not-nullable',
        3,
        'the request property `count` became not nullable',
      )
    })
    stage('optional request property added (INFO)', () => {
      const optional = variant(
        'optional',
        /^        count:$/gm,
        '        extra:\n          type: string\n        count:',
      )
      const result = breaking(fixture, optional)
      assert.equal(result.status, 0)
      assert.deepEqual(JSON.parse(result.stdout), [])
      assertFinding(
        diff('changelog', [fixture, optional], ['--format', 'json']),
        0,
        'new-optional-request-property',
        1,
        'added the new optional request property `extra`',
      )
    })
    stage('optional count removed (WARN)', () => {
      const removed = variant(
        'removed',
        /^        count:\n(?:^          .+\n)+/gm,
        '',
      )
      assertFinding(
        breaking(fixture, removed),
        1,
        'request-property-removed',
        2,
        'removed the request property `count`',
      )
      assert.equal(breaking(fixture, removed, 'ERR').status, 0)
    })
    stage('unreadable baseline and recovery', () => {
      const base = join(scratch, 'unreadable-baseline.yaml')
      const missing = breaking(base, fixture)
      assert.equal(missing.status, 102)
      assert.ok(missing.stderr.includes(base))
      writeFileSync(base, source)
      const recovered = breaking(base, fixture)
      assert.equal(recovered.status, 0)
      assert.deepEqual(JSON.parse(recovered.stdout), [])
    })
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}

stage('committed candidate', () => {
  const status = command('git', [
    'status',
    '--porcelain=v1',
    '--untracked-files=all',
  ])
  if (status)
    throw new Error(
      `Commit the candidate first, then rerun the gate.\n${status}`,
    )
})
stage('contract lint', () =>
  command('npm', ['run', 'lint:api'], { stdio: 'inherit' }),
)
stage('controlled generated-code drift', checkDrift)
stage('independent compatibility comparisons', checkCompatibility)
stage('TypeScript compilation', () =>
  command('npm', ['run', 'typecheck'], { stdio: 'inherit' }),
)
stage('HTTP interoperability', () =>
  command('npm', ['run', 'test:api:http'], { stdio: 'inherit' }),
)
stage('browser credentials', () =>
  command('npm', ['run', 'test:api:browser'], { stdio: 'inherit' }),
)

if (failures.length) {
  console.error(`\nOpenAPI check failed: ${failures.join('; ')}`)
  process.exitCode = 1
}
