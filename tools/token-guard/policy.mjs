// Reviewed complete utilities. Variants select state or breakpoints, never new values.
export const structuralClasses = new Set(
  'mx-auto flex inline-flex flex-wrap items-center justify-between justify-center order-last order-none w-full w-auto grid grid-cols-2 grid-cols-[1fr_auto] place-items-center'.split(
    ' ',
  ),
)
export const componentClasses = new Set(
  'focus-specimen learning-sections learning-activity lab-regions lab-subgroups lab-sections lab-group lab-action-label type-specimen numeric-grid surface-specimen'.split(
    ' ',
  ),
)
export const structuralDeclarations = new Set([
  'vector-effect: non-scaling-stroke',
  'display: none',
  'display: inline-grid',
  'position: relative',
  'position: static',
  'min-width: max-content',
  'position: absolute',
  'flex: none',
  'flex: 1',
  'flex-basis: 100%',
  'justify-content: start',
  'justify-content: center',
  'justify-self: start',
  'align-items: start',
  'align-content: center',
  'place-items: center',
  'width: 100%',
  'width: fit-content',
  'min-width: 0',
  'list-style: none',
  'padding: 0',
  'gap: 0',
  'cursor: pointer',
  'cursor: grab',
  'cursor: default',
  'field-sizing: content',
  'display: grid',
  'display: flex',
  'flex-wrap: wrap',
  'display: inline-flex',
  'text-decoration: underline',
  'border-style: dashed',
  'overflow-wrap: anywhere',
  'white-space: pre-wrap',
  'margin-inline: auto',
  'margin: auto',
  'justify-content: space-between',
  'align-items: center',
  'display: block',
  'max-width: 100%',
  'color-scheme: light',
  'color-scheme: dark',
])
// Each exception identifies its owner and the exact surface where it applies.
export const exceptions = [
  ...[
    'src/design-system/styles/learner.css',
    'src/design-system/styles/controls.css',
  ].map((path) => [
    path,
    'height: max(var(--control-target-min), 2em)',
    'WebKit native selects need an explicit target height; the em term grows with enlarged text.',
  ]),
  [
    'src/design-system/styles/controls.css',
    'box-shadow: inset 0 0 0 var(--control-border-width) var(--text-on-action)',
    'Provide the primary pressed edge inside its fill while leaving the keyboard outline independent.',
  ],
  ...[
    'min-height: 100vh',
    'text-decoration: none',
    'grid-template-columns: repeat(2, minmax(0, 1fr))',
    'align-content: start',
    'max-height: 9rem',
    'max-width: 82rem',
    'max-width: 68ch',
    'max-height: 16rem',
    "content: '⌄'",
    'z-index: 1',
    'grid-template-columns: minmax(0, 3fr) minmax(0, 2fr)',
    'grid-template-columns: minmax(0, 1fr)',
  ].map((value) => [
    'src/design-system/styles/learner.css',
    value,
    'Public shell reading measure, illustration geometry or responsive navigation.',
  ]),
  ...[
    'max-height: 9rem',
    'width: 7ch',
    'background: transparent',
    'border-color: transparent',
    'grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.65fr) minmax(0, 0.64fr)',
    'grid-template-columns: minmax(0, 1.65fr) minmax(0, 0.64fr)',
    'grid-template-columns: minmax(0, 1.12fr) minmax(0, 0.95fr) minmax(0, 0.95fr)',
    'grid-template-columns: minmax(0, 0.75fr) minmax(0, 1.4fr)',
    'grid-template-columns: minmax(0, 1.12fr) minmax(0, 0.95fr)',
    'grid-template-columns: minmax(0, 1fr)',
    'grid-template-columns: auto auto minmax(0, 1fr) auto',
    'grid-template-columns: auto minmax(0, 1fr) auto',
    "grid-template-areas: 'number tools sentence remove' 'notice notice notice notice'",
    "grid-template-areas: 'number sentence remove' 'notice notice notice'",
    "grid-template-areas: 'number tools tools' 'sentence sentence remove' 'notice notice notice'",
    'grid-area: number',
    'grid-area: tools',
    'grid-area: sentence',
    'grid-area: remove',
    'grid-area: notice',
    'grid-column: auto',
    'grid-column: 2',
    'grid-column: 1/-1',
  ].map((value) => [
    'stories/laboratory/laboratory.css',
    value,
    'Reflow the task, program and monitor, while preserving the separately named row tools and operands.',
  ]),
  [
    '.storybook/preview.css',
    'background: var(--counting-tray-piece)',
    'The contrast specimen paints the counter face for the required contour test.',
  ],
  [
    'stories/account/account.css',
    'max-width: 46rem',
    'Limit the account reading measure.',
  ],
  [
    'src/design-system/styles/controls.css',
    'max-width: min(100%, 32rem)',
    'Keep the confirmation dialog within the viewport.',
  ],

  [
    'src/design-system/styles/memory.css',
    'grid-template-columns: repeat(\n    auto-fit,\n    minmax(min(100%, calc(7ch + var(--space-32))), 1fr)\n  )',
    'Reflow the matched comparison while preserving complete signed values.',
  ],

  [
    '.storybook/preview.css',
    'grid-template-columns: repeat(auto-fit, minmax(min(100%, 8ch), 1fr))',
    'Reflow columns before signed seven-character values would clip.',
  ],
  [
    '.storybook/preview.css',
    '--storybook-focus-specimen-gap: var(--layout-lab-group)',
    'Deployment marker for preview-only styles.',
  ],
  [
    '.storybook/preview.css',
    'gap: var(--storybook-focus-specimen-gap)',
    'Exercise the deployment marker in the focus specimen.',
  ],
  [
    'index.html',
    'theme-color [(prefers-color-scheme: light)]: #f4f6fb',
    'The light OS preference selects the light production canvas for browser chrome.',
  ],
  [
    'index.html',
    'theme-color [(prefers-color-scheme: dark)]: #171b28',
    'The dark OS preference selects the dark production canvas for browser chrome.',
  ],
].map(([path, value, reason]) => ({
  path,
  value,
  reason,
  owner: 'Design system maintainers',
}))

export function comparisonRevision(env, mergeBase) {
  const branch = env.TOKEN_DEFAULT_BRANCH || 'main'
  if (env.GITHUB_EVENT_NAME === 'pull_request') return env.TOKEN_PR_BASE
  if (
    env.GITHUB_EVENT_NAME === 'push' &&
    env.GITHUB_REF === 'refs/heads/' + branch
  )
    return env.TOKEN_PUSH_BEFORE
  return mergeBase(branch)
}
