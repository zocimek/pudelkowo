import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createPolicy, scan, tokensPath } from './scan.mjs'
const policy = createPolicy(readFileSync(tokensPath, 'utf8'))
for (const [file, input, expected] of [
  ['style.mdx', "<style>{'.test {color:red}'}</style>", ['color: red']],
  [
    'call.tsx',
    "const m={a:'w-full'}; Object.assign(m,{a:'bg-red-500'}); const p=<p className={m.a}/>",
    ['unresolved class/style input'],
  ],
  [
    'alias.tsx',
    "const m={a:'w-full'} as const; const c=m; c.a='bg-red-500'; const p=<p className={m.a}/>",
    ['unresolved class/style input'],
  ],
  [
    'shadow.tsx',
    "const cls='w-full'; function Panel({cls}) {return <p className={cls}/>} ",
    ['unresolved class/style input'],
  ],
  [
    'mutation.tsx',
    "const m={a:'w-full'}; m.a='bg-red-500'; const p=<p className={m.a}/>",
    ['unresolved class/style input'],
  ],
  ['style.tsx', "const p=<style>{'p{color:red}'}</style>", ['color: red']],
  [
    'space.css',
    'div{padding:var(--control-target-min);gap:var(--icon-control-size)}',
    ['padding: var(--control-target-min)', 'gap: var(--icon-control-size)'],
  ],
  [
    'old.css',
    'a { color:var(--text-primary,#fff); gap:calc(1px + 1rem); --bad: #abc; @apply hover:bg-red-500; }',
    [
      'color: var(--text-primary,#fff)',
      'gap: calc(1px + 1rem)',
      '--bad: #abc',
      'hover:bg-red-500',
    ],
  ],
  [
    'inline.tsx',
    'const x=<div style={{backgroundColor:"red",width:123}}/>',
    ['background-color: red', 'width: 123'],
  ],
  [
    'runtime.tsx',
    'const x=<div className={\u0060bg-\u0024{color}\u0060} style={props.style}/>',
    ['unresolved class input', 'unresolved class/style input'],
  ],
  [
    'classes.tsx',
    'const x=<a className={"bg-"+color}/>',
    ['unresolved class input'],
  ],
  [
    'map.tsx',
    'const m={ok:"bg-surface-panel",bad:"sm:bg-[#fff]"}; const x=<p className={m[state]}/>',
    ['sm:bg-[#fff]'],
  ],
  [
    'map.tsx',
    'const m={a:"text-text-primary",b:"w-full"} as const; const x=<p className={m[state]}/>',
    [],
  ],
  [
    'index.html',
    '<p style="color: red" class="w-full p-2">x</p>',
    ['p-2', 'color: red'],
  ],
  [
    'demo.mdx',
    '\u0060\u0060\u0060tsx\n<p className="bg-white" />\n\u0060\u0060\u0060\n\n<p className="bg-red-100" />',
    ['bg-red-100'],
  ],
  ['demo.mdx', '<p style={{padding: 20}} />', ['padding: 20']],
  ['ok.css', 'a { color:var(--text-primary); @apply bg-surface-panel; }', []],
]) {
  test(file + ' ' + input, () =>
    assert.deepEqual(scan(file, input, policy), expected),
  )
}
