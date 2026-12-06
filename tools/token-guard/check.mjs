import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { createPolicy, isUiFile, scan, tokensPath } from './scan.mjs'
import { comparisonRevision } from './policy.mjs'
import assert from 'node:assert/strict'

const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8' }).trimEnd()
const baseline = 'tools/token-guard/baseline.json'
const bootstrap =
  'fe30a65ebfb37ebf2860536eba3b21e30898720164b1dfae5d95f018bd35c365'
const read = (path) => readFileSync(path, 'utf8')
function inventory(paths, load, policy) {
  const entries = {}
  for (const path of paths.filter(isUiFile).sort()) {
    for (const value of scan(path, load(path), policy)) {
      entries[path] ??= {}
      entries[path][value] = (entries[path][value] ?? 0) + 1
    }
  }
  return entries
}
function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = dir + '/' + entry.name
    return entry.isDirectory() ? files(path) : [path]
  })
}
const base = comparisonRevision(process.env, (branch) =>
  git('merge-base', 'HEAD', 'refs/remotes/origin/' + branch),
)
assert.match(base, /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/)
git('cat-file', '-e', base + '^{commit}')
console.log('Token baseline comparison revision: ' + base)
const policy = createPolicy(read(tokensPath))
const current = inventory(
  ['index.html', ...['src', 'stories', '.storybook'].flatMap(files)],
  read,
  policy,
)
const declared = JSON.parse(read(baseline))
assert.deepEqual(
  current,
  declared,
  'Token findings differ from the committed baseline. Remove migrated entries and replace new literals with approved roles.',
)
let previous
if (git('ls-tree', '--name-only', base, '--', baseline) === baseline) {
  previous = JSON.parse(git('show', base + ':' + baseline))
} else {
  // Before the first baseline, measure only sources from the reviewed Stage 1a merge.
  git('merge-base', '--is-ancestor', bootstrap, base)
  previous = inventory(
    git('ls-tree', '-r', '--name-only', bootstrap).split('\n'),
    (path) => git('show', bootstrap + ':' + path),
    policy,
  )
}
for (const [path, counts] of Object.entries(current)) {
  for (const [value, count] of Object.entries(counts))
    assert.ok(
      count <= (previous[path]?.[value] ?? 0),
      'New or increased token finding: ' + path + ' ' + value,
    )
}
