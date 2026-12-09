// Runs the lock helpers exactly as published in the GitHub tracker descriptor
// against stubbed gh and git executables, so SHA-1 and SHA-256 repositories
// keep the same create-only acquisition and expected-SHA release.
import { spawnSync } from 'node:child_process'
import {
  chmodSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const descriptor = readFileSync('.ai/trackers/github.md', 'utf8')
const helpers = [
  'tracker_repo',
  'gh_full_object_id',
  'gh_lock_target',
  'gh_get_lock',
  'gh_acquire_lock',
  'gh_release_lock',
]
// Every fenced bash block that defines one of the lock helpers, without the
// placeholder invocation lines that follow each definition.
const library = [...descriptor.matchAll(/```bash\n([\s\S]*?)```/g)]
  .map(([, block]) => block!)
  .filter((block) =>
    helpers.some((name) => new RegExp(`^${name}\\(\\)`, 'm').test(block)),
  )
  .map((block) =>
    block
      .split('\n')
      .filter((line) => !/^gh_\w+ "\{/.test(line))
      .join('\n'),
  )
  .join('\n')

const repo = 'synthetic/repository'
const sha1 = 'a'.repeat(40)
const sha256 = 'b'.repeat(64)
const proposed256 = 'c'.repeat(64)
const proposed1 = 'd'.repeat(40)
const run = 'run-1'
const actor = 'synthetic-bot'

let dir = ''
const state = (name: string) => join(dir, name)

// gh stand-in: serves one lock ref from a state file, records every call.
const ghStub = `#!/bin/bash
printf '%s\\n' "$*" >> "$STATE/gh.log"
case "$*" in
  "api repos/${repo}/git/matching-refs/"*)
    if [ -f "$STATE/ref" ]; then
      printf '[{"ref":"refs/om-locks/pr-7","object":{"type":"commit","sha":"%s"}}]' "$(cat "$STATE/ref")"
    else printf '[]'; fi ;;
  "api repos/${repo}/git/commits/"*" --jq .tree.sha") printf 'tree\\n' ;;
  "api repos/${repo}/git/commits/"*)
    owner=$(cat "$STATE/owner")
    printf '{"committer":{"date":"2026-12-09T12:00:00Z"},"message":%s}' \\
      "$(jq -cn --arg owner "$owner" '"om-claim-v1\\n" + ({repo:"${repo}",kind:"pr",item:"7"} + ($owner|fromjson) | tojson)')" ;;
  "api -X POST repos/${repo}/git/commits --input -")
    cat > /dev/null
    printf '{"sha":"%s"}' "$(cat "$STATE/proposed")" ;;
  "api -X POST repos/${repo}/git/refs -f ref=refs/om-locks/pr-7 -f sha="*)
    [ -f "$STATE/ref" ] && exit 1
    last="\${@: -1}"
    printf '%s' "\${last#sha=}" > "$STATE/ref"
    cp "$STATE/proposed-owner" "$STATE/owner" ;;
  "repo view ${repo} --json url --jq .url") printf 'https://github.com/${repo}\\n' ;;
  *) echo "unexpected gh $*" >&2; exit 2 ;;
esac
`

// git stand-in: a conditional delete succeeds only with the matching lease.
const gitStub = `#!/bin/bash
printf '%s\\n' "$*" >> "$STATE/git.log"
case "$*" in
  "init --bare -q "*) exit 0 ;;
  *"push --porcelain --force-with-lease=refs/om-locks/pr-7:"*)
    lease=''
    for arg in "$@"; do
      case "$arg" in --force-with-lease=*) lease=\${arg##*:} ;; esac
    done
    [ "$lease" = "$(cat "$STATE/ref")" ] || exit 1
    rm "$STATE/ref" ;;
  *) echo "unexpected git $*" >&2; exit 2 ;;
esac
`

function bash(script: string) {
  const result = spawnSync(
    'bash',
    ['-c', `${library}\nREPO=${repo}\n${script}`],
    {
      encoding: 'utf8',
      env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, STATE: dir },
    },
  )
  return { status: result.status, stdout: result.stdout.trim() }
}

function holdLock(sha: string, owner = { runId: run, actor }) {
  writeFileSync(state('ref'), sha)
  writeFileSync(state('owner'), JSON.stringify(owner))
}

function prepareProposal(sha: string, owner = { runId: run, actor }) {
  writeFileSync(state('proposed'), sha)
  writeFileSync(state('proposed-owner'), JSON.stringify(owner))
}

const log = (name: 'gh' | 'git') =>
  existsSync(state(`${name}.log`))
    ? readFileSync(state(`${name}.log`), 'utf8')
    : ''

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'tracker-locks-'))
  writeFileSync(state('gh'), ghStub)
  writeFileSync(state('git'), gitStub)
  chmodSync(state('gh'), 0o755)
  chmodSync(state('git'), 0o755)
})

afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
})

it('extracts every lock helper from the descriptor', () => {
  for (const name of helpers) expect(library).toMatch(`${name}()`)
  expect(library).not.toMatch('"{kind}"')
})

describe('gh_full_object_id', () => {
  it.each([
    ['SHA-1', sha1, 0],
    ['SHA-256', sha256, 0],
    ['39 digits', 'a'.repeat(39), 1],
    ['41 digits', 'a'.repeat(41), 1],
    ['63 digits', 'a'.repeat(63), 1],
    ['65 digits', 'a'.repeat(65), 1],
    ['uppercase', 'A'.repeat(40), 1],
    ['non-hex', 'g'.repeat(64), 1],
    ['empty', '', 1],
    ['a trailing newline', `${sha1}\n`, 1],
    ['a line after junk', `junk\n${sha256}`, 1],
  ])('accepts only a full object ID: %s', (_, value, status) => {
    expect(bash(`gh_full_object_id "$1"`.replace('$1', value)).status).toBe(
      status,
    )
  })
})

describe.each([
  ['SHA-1', sha1, proposed1],
  ['SHA-256', sha256, proposed256],
])('in a %s repository', (_, base, proposed) => {
  it('acquires create-only, reports the owner and releases by lease', () => {
    prepareProposal(proposed)
    const acquired = JSON.parse(
      bash(`gh_acquire_lock pr 7 ${run} ${actor} ${base}`).stdout,
    )
    expect(acquired).toMatchObject({
      status: 'acquired',
      lock: { sha: proposed, runId: run, actor, ref: 'refs/om-locks/pr-7' },
    })
    expect(bash(`gh_get_lock pr 7`).stdout).toContain(proposed)
    const released = bash(`gh_release_lock pr 7 ${proposed} ${run} ${actor}`)
    expect(released).toEqual({ status: 0, stdout: 'released' })
    expect(log('git')).toContain(
      `--force-with-lease=refs/om-locks/pr-7:${proposed}`,
    )
  })

  it('reports another owner as a conflict without creating a ref', () => {
    holdLock(proposed, { runId: 'other-run', actor })
    const result = JSON.parse(
      bash(`gh_acquire_lock pr 7 ${run} ${actor} ${base}`).stdout,
    )
    expect(result).toMatchObject({ status: 'conflict' })
    expect(log('gh')).not.toContain('-X POST')
  })

  it('re-enters its own lock as owned', () => {
    holdLock(proposed)
    const result = JSON.parse(
      bash(`gh_acquire_lock pr 7 ${run} ${actor} ${base}`).stdout,
    )
    expect(result).toMatchObject({ status: 'owned', lock: { sha: proposed } })
  })

  it('refuses to release another SHA or owner', () => {
    holdLock(proposed)
    const other = proposed.replace(/^./, 'e')
    expect(bash(`gh_release_lock pr 7 ${other} ${run} ${actor}`).status).toBe(1)
    expect(bash(`gh_release_lock pr 7 ${proposed} other ${actor}`).status).toBe(
      1,
    )
    expect(log('git')).toBe('')
    expect(readFileSync(state('ref'), 'utf8')).toBe(proposed)
  })
})

it.each([
  [
    'a truncated SHA-256 base',
    `gh_acquire_lock pr 7 ${run} ${actor} ${'b'.repeat(63)}`,
  ],
  [
    'an overlong SHA-1 base',
    `gh_acquire_lock pr 7 ${run} ${actor} ${'a'.repeat(41)}`,
  ],
  [
    'a truncated release SHA',
    `gh_release_lock pr 7 ${'c'.repeat(63)} ${run} ${actor}`,
  ],
])('rejects %s before contacting GitHub', (_, script) => {
  expect(bash(script).status).not.toBe(0)
  expect(log('gh')).toBe('')
  expect(log('git')).toBe('')
})

it.each([
  ['a truncated lock ref', 'c'.repeat(63)],
  ['an uppercase lock ref', 'C'.repeat(64)],
])('treats %s as an unreadable lock', (_, sha) => {
  holdLock(sha)
  expect(bash('gh_get_lock pr 7').status).not.toBe(0)
  expect(
    bash(`gh_acquire_lock pr 7 ${run} ${actor} ${sha256}`).status,
  ).not.toBe(0)
  expect(log('gh')).not.toContain('-X POST')
})

it('rejects a proposed metadata commit that is not a full object ID', () => {
  prepareProposal('c'.repeat(63))
  expect(
    bash(`gh_acquire_lock pr 7 ${run} ${actor} ${sha256}`).status,
  ).not.toBe(0)
  expect(log('gh')).not.toContain('git/refs')
  expect(existsSync(state('ref'))).toBe(false)
})
