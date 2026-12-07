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
  'display: grid',
  'display: flex',
  'align-items: center',
  'display: block',
  'max-width: 100%',
  'color-scheme: light',
  'color-scheme: dark',
])
// Each exception identifies its owner and the exact surface where it applies.
export const exceptions = [
  [
    'src/design-system/styles/lab.css',
    'padding-block: var(--space-8)',
    'Contain the Learning title glyphs on the panel without narrowing memory boxes.',
  ],
  [
    'src/design-system/styles/lab.css',
    'padding: var(--space-8)',
    'Inset the editor fieldset.',
  ],
  [
    'src/design-system/styles/lab.css',
    'border-inline-end: var(--instruction-row-next-marker)',
    'Keep next and executed markers visible together.',
  ],
  [
    'src/design-system/styles/lab.css',
    'white-space: pre-wrap',
    'Preserve exact program output on wrapped lines.',
  ],
  [
    'src/design-system/styles/lab.css',
    'overflow-wrap: anywhere',
    'Allow long unbroken output to reflow.',
  ],

  [
    'src/design-system/styles/memory.css',
    'padding: var(--space-12)',
    'Inset the box definition by the approved 12 px stop.',
  ],
  [
    'src/design-system/styles/memory.css',
    'grid-template-columns: repeat(\n    auto-fit,\n    minmax(min(100%, calc(7ch + var(--space-32))), 1fr)\n  )',
    'Reflow the matched comparison while preserving complete signed values.',
  ],
  [
    'src/design-system/styles/memory.css',
    'border-bottom: var(--stroke-3) solid var(--border-control)',
    'A thicker lower edge simulates a shallow box in the owner comparison.',
  ],
  [
    'src/design-system/styles/memory.css',
    'border-inline-end: var(--stroke-3) solid var(--border-control)',
    'Use the same shallow edge on the side of the comparison box.',
  ],

  [
    'src/design-system/styles/controls.css',
    'padding: var(--space-8)',
    'Inset the native control inside its boundary.',
  ],
  [
    'src/design-system/styles/controls.css',
    'padding-block: var(--space-8)',
    'Inset the header at the top and bottom.',
  ],
  [
    'src/design-system/styles/controls.css',
    'display: inline-flex',
    'Align navigation link labels within the hit target.',
  ],
  [
    'src/design-system/styles/controls.css',
    'text-decoration: underline',
    'Mark selection independently of color.',
  ],
  [
    'src/design-system/styles/controls.css',
    'border-style: dashed',
    'Mark disabled actions independently of color.',
  ],
  [
    'src/design-system/styles/controls.css',
    'flex-wrap: wrap',
    'Keep navigation reachable on a short phone.',
  ],

  [
    'src/styles.css',
    'max-width: 64rem',
    'Preserve the shell reading-width cap.',
  ],
  [
    'src/styles.css',
    'padding: var(--space-16)',
    'Inset the shell by one approved stop.',
  ],
  ['src/styles.css', 'padding: var(--space-24)', 'Inset the section panel.'],
  [
    'src/styles.css',
    'padding: var(--space-8)',
    'Inset the decorative letters.',
  ],
  [
    'src/styles.css',
    'margin-block-start: var(--layout-learning)',
    'Separate navigation and section content.',
  ],
  ['src/styles.css', 'place-items: center', 'Center the decorative letters.'],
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
    'theme-color: #faf7ef',
    'Browser chrome requires a literal matching the light production canvas.',
  ],
  [
    '.storybook/preview.css',
    'padding: var(--space-16)',
    'Inset foundation panels and the focus specimen by one 16 px stop.',
  ],
  [
    '.storybook/preview.css',
    'padding: var(--space-8)',
    'Inset the native input within its boundary.',
  ],
  [
    '.storybook/preview.css',
    'padding-inline-start: var(--space-8)',
    'Separate the role label from its marker.',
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
