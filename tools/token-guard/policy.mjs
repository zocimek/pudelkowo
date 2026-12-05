// Reviewed complete utilities. Variants select state or breakpoints, never new values.
export const structuralClasses = new Set(
  'mx-auto flex inline-flex flex-wrap items-center justify-between justify-center order-last order-none w-full w-auto grid grid-cols-2 grid-cols-[1fr_auto] place-items-center'.split(
    ' ',
  ),
)
export const componentClasses = new Set(
  'control brand-block toy-block focus-specimen learning-sections learning-activity lab-regions lab-subgroups lab-sections lab-group lab-action-label type-specimen numeric-grid surface-specimen'.split(
    ' ',
  ),
)
export const structuralDeclarations = new Set([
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
    'src/screens/SectionScreen.tsx',
    'max-w-lg',
    'Limit line length of the section description.',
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
