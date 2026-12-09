// Fails when an AGENTS.md route points to a missing path or anchor, a file
// exceeds its line budget, or a sibling CLAUDE.md does not import AGENTS.md.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'

import { checkInstructionFile } from './agent-routes.mjs'

const files = execFileSync(
  'git',
  ['ls-files', '--cached', '--others', '--exclude-standard'],
  { encoding: 'utf8' },
)
  .split('\n')
  .filter((path) => path === 'AGENTS.md' || path.endsWith('/AGENTS.md'))

const errors = files.flatMap((file) =>
  checkInstructionFile({
    file,
    exists: existsSync,
    read: (path) => readFileSync(path, 'utf8'),
  }),
)

if (errors.length > 0) {
  process.stderr.write(`${errors.join('\n')}\n`)
  process.exit(1)
}
process.stdout.write(`Checked ${files.length} AGENTS.md files.\n`)
