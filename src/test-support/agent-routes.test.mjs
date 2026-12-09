import { describe, expect, it } from 'vitest'

import {
  checkInstructionFile,
  headingSlugs,
  instructionFiles,
  runCheck,
} from '../../.ai/scripts/agent-routes.mjs'

const IMPORT = '@AGENTS.md\n'

function repo(files, directories = []) {
  const dirs = new Set(directories)
  return {
    exists: (path) => path in files || dirs.has(path),
    read: (path) => files[path],
  }
}

function lines(count) {
  return Array.from({ length: count }, (_, index) => `line ${index}`).join('\n')
}

describe('headingSlugs', () => {
  it('derives GitHub anchors and ignores headings inside code fences', () => {
    const markdown = [
      '# Web client (`src/`)',
      '## Pudełkowo: Run & verify',
      '```sh',
      '# not a heading',
      '```',
      '## Repeat',
      '## Repeat',
    ].join('\n')

    expect([...headingSlugs(markdown)]).toEqual([
      'web-client-src',
      'pudełkowo-run--verify',
      'repeat',
      'repeat-1',
    ])
  })
})

describe('checkInstructionFile', () => {
  it('accepts a root file whose routes, anchors and import resolve', () => {
    const text = [
      '# Root',
      '[guide](docs/guide.md#start-here) [site](https://example.com)',
      '[self](#root) [notes](.ai/notes/) [mail](mailto:a@b.c)',
      '```md',
      '[ignored](missing.md)',
      '```',
    ].join('\n')
    const files = {
      'AGENTS.md': text,
      'CLAUDE.md': IMPORT,
      'docs/guide.md': '# Guide\n## Start here\n',
    }

    expect(
      checkInstructionFile({
        file: 'AGENTS.md',
        ...repo(files, ['.ai/notes']),
      }),
    ).toEqual([])
  })

  it('resolves unit routes relative to the unit directory', () => {
    const files = {
      'src/AGENTS.md': '[root](../AGENTS.md) [catalog](locales/pl.ts)\n',
      'src/CLAUDE.md': IMPORT,
      'AGENTS.md': '# Root\n',
      'src/locales/pl.ts': '',
    }

    expect(
      checkInstructionFile({ file: 'src/AGENTS.md', ...repo(files) }),
    ).toEqual([])
  })

  it('reports missing paths, unknown anchors and paths outside the repository', () => {
    const files = {
      'AGENTS.md': [
        '# Root',
        '[gone](docs/gone.md)',
        '[bad anchor](docs/guide.md#nowhere)',
        '[self](#missing)',
        '[escape](../outside.md)',
      ].join('\n'),
      'CLAUDE.md': IMPORT,
      'docs/guide.md': '# Guide\n',
    }

    expect(checkInstructionFile({ file: 'AGENTS.md', ...repo(files) })).toEqual(
      [
        'AGENTS.md:2: route docs/gone.md does not exist',
        'AGENTS.md:3: anchor #nowhere not found in docs/guide.md',
        'AGENTS.md:4: anchor #missing not found in AGENTS.md',
        'AGENTS.md:5: route ../outside.md leaves the repository',
      ],
    )
  })

  it('enforces the root and unit line budgets at their boundaries', () => {
    const files = {
      'AGENTS.md': lines(150),
      'CLAUDE.md': IMPORT,
      'a/AGENTS.md': `${lines(121)}\n`,
      'a/CLAUDE.md': IMPORT,
      'b/AGENTS.md': `${lines(120)}\n`,
      'b/CLAUDE.md': IMPORT,
    }
    const check = (file) => checkInstructionFile({ file, ...repo(files) })

    expect(check('AGENTS.md')).toEqual([])
    expect(check('b/AGENTS.md')).toEqual([])
    expect(check('a/AGENTS.md')).toEqual([
      'a/AGENTS.md: 121 lines exceeds the unit budget of 120',
    ])
    expect(
      checkInstructionFile({
        file: 'AGENTS.md',
        ...repo({ ...files, 'AGENTS.md': lines(151) }),
      }),
    ).toEqual(['AGENTS.md: 151 lines exceeds the root budget of 150'])
  })

  it('requires a sibling CLAUDE.md that only imports AGENTS.md', () => {
    const missing = { 'x/AGENTS.md': '# X\n' }
    const wrong = { ...missing, 'x/CLAUDE.md': '@AGENTS.md\nextra\n' }

    expect(
      checkInstructionFile({ file: 'x/AGENTS.md', ...repo(missing) }),
    ).toEqual(['x/CLAUDE.md must contain only @AGENTS.md'])
    expect(
      checkInstructionFile({ file: 'x/AGENTS.md', ...repo(wrong) }),
    ).toEqual(['x/CLAUDE.md must contain only @AGENTS.md'])
  })
})

describe('route links with optional titles', () => {
  it('checks destinations followed by a title or wrapped in angle brackets', () => {
    const files = {
      'AGENTS.md': [
        '# Root',
        '[a](missing.md "Read first")',
        "[b](<gone dir/file.md> 'title')",
        '[c](docs/guide.md (title))',
      ].join('\n'),
      'CLAUDE.md': IMPORT,
      'docs/guide.md': '# Guide\n',
    }

    expect(checkInstructionFile({ file: 'AGENTS.md', ...repo(files) })).toEqual(
      [
        'AGENTS.md:2: route missing.md does not exist',
        'AGENTS.md:3: route gone dir/file.md does not exist',
      ],
    )
  })
})

describe('instructionFiles', () => {
  it('keeps AGENTS.md paths verbatim from NUL-separated git output', () => {
    const output = [
      'AGENTS.md',
      'lekcję/AGENTS.md',
      'docs/NOT-AGENTS.md',
      'src/AGENTS.md.bak',
      'src/AGENTS.md',
      '',
    ].join('\0')

    expect(instructionFiles(output)).toEqual([
      'AGENTS.md',
      'lekcję/AGENTS.md',
      'src/AGENTS.md',
    ])
  })
})

describe('runCheck', () => {
  it('passes and counts the files when every route resolves', () => {
    const files = { 'AGENTS.md': '# Root\n', 'CLAUDE.md': IMPORT }

    expect(runCheck({ files: ['AGENTS.md'], ...repo(files) })).toEqual({
      code: 0,
      output: 'Checked 1 AGENTS.md files.\n',
    })
  })

  it('fails with every error from every checked file', () => {
    const files = {
      'AGENTS.md': '[x](gone.md)\n',
      'CLAUDE.md': IMPORT,
      'u/AGENTS.md': '# U\n',
    }

    expect(
      runCheck({ files: ['AGENTS.md', 'u/AGENTS.md'], ...repo(files) }),
    ).toEqual({
      code: 1,
      output:
        'AGENTS.md:1: route gone.md does not exist\n' +
        'u/CLAUDE.md must contain only @AGENTS.md\n',
    })
  })

  it('fails when no instruction files are found', () => {
    expect(runCheck({ files: [], ...repo({}) })).toEqual({
      code: 1,
      output: 'No AGENTS.md files found.\n',
    })
  })
})

describe('Markdown fidelity', () => {
  const check = (text, extra = {}) =>
    checkInstructionFile({
      file: 'AGENTS.md',
      ...repo({ 'AGENTS.md': text, 'CLAUDE.md': IMPORT, ...extra }),
    })

  it('collects underlined headings but not thematic breaks or tables', () => {
    const markdown = [
      'Start here',
      '----------',
      '',
      'Second',
      '======',
      '',
      '| a | b |',
      '| --- | --- |',
      '',
      '---',
    ].join('\n')

    expect([...headingSlugs(markdown)]).toEqual(['start-here', 'second'])
  })

  it('closes a fence only with the same character and at least its length', () => {
    const text = [
      '````md',
      '~~~',
      '```',
      '```sh',
      '````',
      '[broken](missing.md)',
    ].join('\n')

    expect(check(text)).toEqual([
      'AGENTS.md:6: route missing.md does not exist',
    ])
  })

  it('ignores link syntax inside inline code spans', () => {
    expect(
      check('Write `[label](path.md)` or ``[x](`y`.md)`` here.\n'),
    ).toEqual([])
  })

  it('checks reference definitions as routes', () => {
    const text = [
      '[Guide][guide] and [Docs][docs]',
      '',
      '[guide]: missing.md',
      '  [docs]: <docs/guide.md> "Title"',
      '[web]: https://example.com',
    ].join('\n')

    expect(check(text, { 'docs/guide.md': '# Guide\n' })).toEqual([
      'AGENTS.md:3: route missing.md does not exist',
    ])
  })

  it('decodes percent-encoded paths and anchors and rejects malformed ones', () => {
    const text = [
      '[a](guide%20file.md#pude%C5%82kowo)',
      '[b](bad%zz.md)',
      '[c](guide%20file.md#bad%zz)',
    ].join('\n')

    expect(check(text, { 'guide file.md': '# Pudełkowo\n' })).toEqual([
      'AGENTS.md:2: route bad%zz.md is not a valid URL path',
      'AGENTS.md:3: route guide%20file.md#bad%zz is not a valid URL path',
    ])
  })
})
