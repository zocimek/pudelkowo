// Fails when an AGENTS.md route points to a missing path or anchor, a file
// exceeds its line budget, or a sibling CLAUDE.md does not import AGENTS.md.
// The decisions live in agent-routes.mjs, which the coverage gate measures.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'

import { instructionFiles, runCheck } from './agent-routes.mjs'

const listing = execFileSync(
  'git',
  ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
  { encoding: 'utf8' },
)

const { code, output } = runCheck({
  files: instructionFiles(listing),
  exists: existsSync,
  read: (path) => readFileSync(path, 'utf8'),
})

const stream = code === 0 ? process.stdout : process.stderr
stream.write(output)
process.exitCode = code
