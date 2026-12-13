import { comparisonRevision } from './policy.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createPolicy, scan, tokensPath } from './scan.mjs'
const policy = createPolicy(readFileSync(tokensPath, 'utf8'))
test('Radix provides popup measurements without supplying AlgoLab paint or arbitrary application widths', () => {
  const path = 'src/design-system/styles/controls.css'
  assert.deepEqual(
    scan(
      path,
      'p{max-height:var(--radix-select-content-available-height);background:var(--surface-panel)}',
      policy,
    ),
    [],
  )
  assert.deepEqual(
    scan(
      path,
      'p{max-height:var(--unreviewed-height);background:var(--radix-overlay-color);width:480px}',
      policy,
    ),
    [
      'max-height: var(--unreviewed-height)',
      'background: var(--radix-overlay-color)',
      'width: 480px',
    ],
  )
})
test('only an individual pointer-highlighted option may suppress its native outline', () => {
  const file = 'src/design-system/styles/controls.css'
  const selector =
    '[data-select-content][data-pointer-highlight] [data-select-item][data-highlighted]'
  assert.deepEqual(scan(file, selector + '{outline:0}', policy), [])
  for (const css of [
    'button:focus-visible{outline:0}',
    selector + ',button{outline:0}',
    selector + '{outline:0!important}',
  ]) {
    assert.deepEqual(scan(file, css, policy), ['outline: 0'])
  }
})

test('drag handles leave touch scrolling and pointer editing available on the program', () => {
  const file = 'src/design-system/styles/program-drag.css'
  const rowPadding = 'padding-block: calc(var(--layout-lab-subgroup) + 0.5lh)'
  assert.deepEqual(
    scan(file, '[data-drop-slot]{' + rowPadding + '}', policy),
    [],
  )
  assert.deepEqual(scan(file, '[data-row-grip]{' + rowPadding + '}', policy), [
    rowPadding,
  ])
  assert.deepEqual(
    scan(
      file,
      '[data-row-grip], [data-palette-grip]{touch-action:none}',
      policy,
    ),
    [],
  )
  assert.deepEqual(
    scan(file, '[data-labor-program]{touch-action:none}', policy),
    ['touch-action: none'],
  )
  assert.deepEqual(
    scan(file, '[data-operand-field]{pointer-events:none}', policy),
    ['pointer-events: none'],
  )
})

test('the reading measure belongs to task prose and the palette width to the build grid', () => {
  for (const [file, selector, rule] of [
    ['src/design-system/styles/lab.css', '[data-task-body]', 'max-width: 68ch'],
    [
      'stories/laboratory/laboratory.css',
      "[data-labor-grid='build']",
      'grid-template-columns: minmax(0, 1fr) 19rem',
    ],
  ]) {
    assert.deepEqual(scan(file, selector + '{' + rule + '}', policy), [])
    assert.deepEqual(scan(file, '[data-row-grip]{' + rule + '}', policy), [
      rule,
    ])
  }
})

test('overlay and editor geometry stays scoped to its consumer', () => {
  const values = [
    'position: fixed',
    'border: 0',
    'inset: 0',
    'display: contents',
    'height: 100%',
    'overflow: hidden',
  ]
  assert.deepEqual(
    scan('stories/account/account.css', 'p{' + values.join(';') + '}', policy),
    values,
  )
})

for (const path of [
  'stories/laboratory/laboratory.css',
  'src/design-system/styles/controls.css',
  'src/design-system/styles/lab.css',
  'src/design-system/styles/memory.css',
  'src/design-system/styles/learner.css',
]) {
  test('screen composition does not bypass token enforcement: ' + path, () => {
    assert.deepEqual(
      scan(
        path,
        'a{color:#5144b9;padding:7px;grid-template-columns:30rem 1fr}',
        policy,
      ),
      ['color: #5144b9', 'padding: 7px', 'grid-template-columns: 30rem 1fr'],
    )
  })
}
for (const [file, input, expected] of [
  [
    'index.html',
    '<meta name="theme-color" content="#f4f6fb"><meta name="theme-color" media="(prefers-color-scheme: dark)" content="#f4f6fb">',
    [
      'theme-color []: #f4f6fb',
      'theme-color [(prefers-color-scheme: dark)]: #f4f6fb',
    ],
  ],
  [
    'color.css',
    'p{color:var(--memory-box-mark-a);background:var(--surface-selected);font:var(--type-meta)}',
    [],
  ],
  [
    'inverse.css',
    'p{background:var(--memory-box-mark-a);color:var(--box-a);border-color:var(--control-border-width);font:var(--type-tracking-heading)}',
    [
      'background: var(--memory-box-mark-a)',
      'color: var(--box-a)',
      'border-color: var(--control-border-width)',
      'font: var(--type-tracking-heading)',
    ],
  ],
  [
    'stories/account/account.css',
    'button{background:#ffffff;margin:13px;border-color:var(--palette-steel)}',
    [
      'background: #ffffff',
      'margin: 13px',
      'border-color: var(--palette-steel)',
    ],
  ],
  [
    'scroll.css',
    'p{scroll-margin-block-end:var(--layout-lab-group)}a{scroll-margin:var(--space-8)}b{scroll-margin-top:8px}',
    ['scroll-margin: var(--space-8)', 'scroll-margin-top: 8px'],
  ],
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
  [
    'editor.css',
    '[data-assembly-editor] button{min-width:var(--control-editor-target-min);min-height:var(--control-editor-target-min)} [data-assembly-editor] svg{width:var(--icon-editor);height:var(--icon-editor)}',
    [],
  ],
  [
    'wrong-density.css',
    'button{min-width:var(--icon-editor);width:var(--control-editor-target-min);gap:var(--control-editor-target-min);min-height:24px}',
    [
      'min-width: var(--icon-editor)',
      'width: var(--control-editor-target-min)',
      'gap: var(--control-editor-target-min)',
      'min-height: 24px',
    ],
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

for (const prop of [
  'color="#ff0000"',
  'fill="red"',
  'stroke="red"',
  'size={37}',
  'strokeWidth={1}',
  'absoluteStrokeWidth',
  'width="13"',
  'height="13"',
  'bgcolor="red"',
]) {
  test('guard rejects JSX presentation ' + prop, () =>
    assert.deepEqual(
      scan('src/x.tsx', 'const x=<Icon ' + prop + '/>', policy),
      ['presentation attribute: ' + prop.split('=')[0]],
    ),
  )
}
for (const [file, input, expected] of [
  [
    'index.html',
    '<svg><rect fill="red" width="13"/></svg>',
    ['presentation attribute: fill', 'presentation attribute: width'],
  ],
  [
    'index.html',
    '<font color="red">x</font><table bgcolor="blue"></table>',
    ['presentation attribute: color', 'presentation attribute: bgcolor'],
  ],
  [
    's.mdx',
    '<StepForward strokeWidth={1} />',
    ['presentation attribute: strokeWidth'],
  ],
  [
    's.tsx',
    'const props={size:37}; const x=<Icon {...props}/>',
    ['presentation attribute: size'],
  ],
  [
    's.tsx',
    'const x=<p className="text-surface-panel bg-text-primary border-memory-a outline-feedback-error"/>',
    [
      'text-surface-panel',
      'bg-text-primary',
      'border-memory-a',
      'outline-feedback-error',
    ],
  ],
  [
    's.css',
    'a{@apply bg-memory-a text-execution-next text-feedback-error border-border-control outline-focus-ring bg-action-primary;}',
    [],
  ],
  [
    's.tsx',
    'const x=<p className="control brand-block toy-block"/>',
    ['control', 'brand-block', 'toy-block'],
  ],
]) {
  test('review regression ' + input, () =>
    assert.deepEqual(scan(file, input, policy), expected),
  )
}
for (const write of [
  "document.body.style.background='red'",
  "el.className='bg-[#f00]'",
  "el.style.cssText='color:red'",
  "el['style']['color']='red'",
])
  test(write, () =>
    assert.deepEqual(scan('src/x.ts', write, policy), [
      'imperative style/class assignment',
    ]),
  )
for (const call of [
  "style.setProperty('color','red')",
  "el.classList.add('bg-white')",
  "el.classList.toggle('bg-white')",
  "el.setAttribute('class','bg-white')",
  "el.setAttribute('style','color:red')",
  "el.setAttribute('stroke','red')",
  "const list=el.classList;list.remove('control')",
]) {
  test(call, () =>
    assert.deepEqual(scan('src/x.ts', call, policy), [
      'imperative style/class call',
    ]),
  )
}
test('DOM reads and accessible state writes remain usable', () =>
  assert.deepEqual(
    scan(
      'src/x.ts',
      "el.classList.contains('control'); el.style.getPropertyValue('color'); el.setAttribute('aria-current','page')",
      policy,
    ),
    [],
  ))

const original = readFileSync(tokensPath, 'utf8')
for (const [from, to] of [
  [':root {', ':root { --text-loud: #ff00ff;'],
  ['#5144b9', '#aaaaaa'],
  ['--type-leading-52: 3.25rem', '--type-leading-52: 3.5rem'],
  [
    '--memory-box-relief-width: var(--stroke-3)',
    '--memory-box-relief-width: var(--stroke-1)',
  ],
  ['#f4f6fb', '#f4f6fa'],
  ['--space-12: 12px;', ''],
  ['--space-12: 12px;', '--space-12: 12px; --space-12: 12px;'],
  [
    '--spacing-learning: var(--layout-learning)',
    '--spacing-learning: var(--layout-lab-group)',
  ],
  [
    '--control-editor-target-min: var(--control-target-min)',
    '--control-editor-target-min: var(--space-24)',
  ],
  [' and (not (any-pointer: coarse))', ''],
  [
    '[data-assembly-editor] {\n    --control-editor-target-min',
    ':root {\n    --control-editor-target-min',
  ],
  ['prefers-reduced-motion: reduce', 'prefers-reduced-motion: no-preference'],
])
  test('token contract rejects ' + from + ' → ' + to, () =>
    assert.throws(
      () => createPolicy(original.replace(from, to)),
      /Token inventory|Duplicate token/,
    ),
  )

for (const [event, ref, expected] of [
  ['push', 'refs/heads/fix/example', 'merge-base:trunk'],
  ['push', 'refs/heads/trunk', 'previous-tip'],
  ['pull_request', 'refs/pull/15/merge', 'pr-base'],
  [undefined, undefined, 'merge-base:main'],
]) {
  test('baseline for ' + event + ' ' + ref, () =>
    assert.equal(
      comparisonRevision(
        {
          GITHUB_EVENT_NAME: event,
          GITHUB_REF: ref,
          TOKEN_DEFAULT_BRANCH: event ? 'trunk' : undefined,
          TOKEN_PR_BASE: 'pr-base',
          TOKEN_PUSH_BEFORE: 'previous-tip',
        },
        (branch) => 'merge-base:' + branch,
      ),
      expected,
    ),
  )
}
for (const [input, diagnostic] of [
  [
    "const paint=el.style; paint.background='red'",
    'imperative style/class assignment',
  ],
  [
    "const {style:paint}=el; paint.background='red'",
    'imperative style/class assignment',
  ],
  ["Object.assign(el.style,{background:'red'})", 'imperative style/class call'],
  ["el.classList.value='bg-red-500'", 'imperative style/class assignment'],
  ['React.createElement(Icon,{size:37})', 'presentation attribute: size'],
  [
    "import {createElement as h} from 'react'; h(Icon,{color:'red'})",
    'presentation attribute: color',
  ],
])
  test(input, () =>
    assert.deepEqual(scan('src/x.tsx', input, policy), [diagnostic]),
  )
