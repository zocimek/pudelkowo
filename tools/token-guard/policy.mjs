// Reviewed complete utilities. Variants select state or breakpoints, never new values.
export const structuralClasses = new Set(
  'sr-only mx-auto flex inline-flex flex-wrap items-center justify-between justify-center order-last order-none w-full w-auto grid grid-cols-2 grid-cols-[1fr_auto] place-items-center'.split(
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
  'stroke-linejoin: round',
  'text-align: center',
  'flex-direction: column',
  'min-inline-size: 0',
  'font-variant-numeric: tabular-nums',
  'align-self: start',
  'width: auto',
  'align-items: baseline',
  'margin-inline-start: auto',
  'margin-inline-start: 0',
  'padding-inline-start: 0',
  'border-inline-start: 0',
  'align-content: start',

  'display: none',
  'display: inline-grid',
  'position: relative',
  'position: static',
  'text-align: start',
  'text-decoration: none',
  'height: fit-content',
  'justify-content: flex-end',
  'align-items: end',
  'justify-items: start',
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
  'display: grid',
  'display: flex',
  'flex-wrap: wrap',
  'display: inline-flex',
  'text-decoration: underline',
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
function scoped(path, reason, values) {
  return values.map((value) => [path, value, reason])
}

// Each exception identifies its owner and the exact surface where it applies.
export const exceptions = [
  ...scoped(
    'src/account/settings.css',
    'Bound the settings page and password forms, and let the security columns stack as space runs out. The language card owns its border and the chevron indicates disclosure state.',
    [
      'max-width: 46rem',
      'max-width: 46ch',
      'max-width: 32ch',
      'grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr))',
      'border: 0',
      'rotate: 180deg',
    ],
  ),
  [
    'src/design-system/styles/controls.css',
    'outline: 0',
    'Only pointer-highlighted list options remove the browser default outline. Keyboard highlighting retains the three-pixel focus ring.',
    '[data-select-content][data-pointer-highlight] [data-select-item][data-highlighted]',
  ],
  [
    'src/design-system/styles/program-drag.css',
    'padding-block: calc(var(--layout-lab-subgroup) + 0.5lh)',
    'The fine-pointer row stacks two movement controls. Grow the insertion slot by the second text line as its type enlarges.',
    '[data-drop-slot]',
  ],
  [
    'src/design-system/styles/program-drag.css',
    'touch-action: none',
    'Reserve a finger gesture on the two grips for placement. Keep page scrolling available on instructions and their fields.',
    '[data-row-grip], [data-palette-grip]',
  ],
  [
    'src/design-system/styles/program-drag.css',
    'pointer-events: none',
    'Let the pointer reach the program through the visual preview.',
    '[data-program-drag-preview]',
  ],
  [
    'src/design-system/styles/program-drag.css',
    'visibility: hidden',
    'One inactive slot reserves the exact localized marker size at the end of the droppable program.',
    '[data-drop-slot]:not([data-drop-index])',
  ],
  ...scoped(
    'src/design-system/styles/program-drag.css',
    'Reserve room for the insertion marker and the palette grip hit area.',
    [
      'padding-block: 0',
      'padding-inline-end: 0',
      'min-height: var(--layout-lab-region)',
    ],
  ),
  ...scoped(
    'src/design-system/styles/controls.css',
    'Measure the actual input glyphs using the same font and whitespace. The editable input occupies the measured area in each browser.',
    [
      'min-height: max(\n    var(--control-editor-target-min),\n    calc(1lh + var(--layout-lab-group) + 2 * var(--control-border-width))\n  )',
      'content: attr(data-input-measure)',
      'visibility: hidden',
      'white-space: pre',
      'height: 100%',
    ],
  ),
  ...scoped(
    'src/design-system/styles/lab.css',
    'Join the number and its adjacent source picker into one field while leaving both keyboard and pointer targets independent.',
    [
      'border-start-end-radius: 0',
      'border-end-end-radius: 0',
      'border-start-start-radius: 0',
      'border-end-start-radius: 0',
    ],
  ),
  ...scoped(
    'src/design-system/styles/controls.css',
    'Keep modal surfaces in the viewport and bound the option list to its scroll area.',
    ['overflow: hidden', 'position: fixed', 'inset: 0', 'overflow: auto'],
  ),
  ...scoped(
    'src/design-system/styles/lab.css',
    'The verb shares its instruction chip and the selected row perimeter occupies that row.',
    ['border: 0', 'inset: 0'],
  ),
  ...scoped(
    'src/design-system/styles/memory.css',
    'The decorative projection tracks its value container without clipping the numeral.',
    ['inset: 0', 'height: 100%'],
  ),
  ...scoped(
    'src/design-system/styles/learner.css',
    'Let the menu scroll at the viewport edge and keep the compact header on its parent grid.',
    ['overflow-y: auto', 'display: contents'],
  ),
  ...scoped(
    '.storybook/preview.css',
    'Show the flat comparison value on its original surface without a perspective wrapper.',
    ['display: contents'],
  ),
  ...scoped(
    'stories/account/account.css',
    'Contain the practice context surface within the rounded workspace.',
    ['overflow: clip'],
  ),
  ...scoped(
    'src/design-system/styles/controls.css',
    'The pressed primary action keeps its contrasting inner edge independently of the focus outline.',
    [
      'box-shadow: inset 0 0 0 var(--control-border-width) var(--text-on-action)',
    ],
  ),
  ...scoped(
    'src/design-system/styles/memory.css',
    'Each A–D face and label inherits its own approved memory role. The top and side express relief and the changed face has an accent perimeter.',
    [
      ...['a', 'b', 'c', 'd'].flatMap((letter) => [
        '--box-face: var(--box-' + letter + ')',
        '--box-mark: var(--memory-box-mark-' + letter + ')',
      ]),
      'color: var(--box-mark)',
      'background: var(--box-face)',
      'fill: var(--box-face)',
      'fill: var(--border-divider)',
      'stroke: var(--action-primary)',
      'stroke-width: var(--control-border-width)',
      'stroke-width: var(--memory-box-relief-width)',
      'min-height: calc(var(--control-target-min) + var(--inset-panel))',
      'max-width: calc(\n    4 * (7ch + var(--layout-learning)) + 3 * var(--layout-lab-group)\n  )',
    ],
  ),
  ...scoped(
    'src/design-system/styles/controls.css',
    'Fit portalled surfaces to the trigger, available viewport and dialog reading measure. Paint the dialog above its backdrop.',
    [
      'z-index: 2',
      'min-width: min(\n    max(8ch, var(--radix-select-trigger-width)),\n    var(--radix-select-content-available-width)\n  )',
      'max-width: min(\n    var(--radix-select-content-available-width),\n    calc(100vw - var(--inset-panel))\n  )',
      'max-height: var(--radix-select-content-available-height)',
      'z-index: 3',
      'width: min(calc(100% - var(--layout-learning)), 32rem)',
      'max-height: calc(100% - var(--layout-learning))',
    ],
  ),
  ...scoped(
    'src/design-system/styles/controls.css',
    'Keep ghost controls unframed and inset the highlighted option outline so it remains visible at list edges.',
    [
      'border-color: transparent',
      'background: transparent',
      'outline-offset: calc(-1 * var(--focus-width))',
    ],
  ),
  ...scoped(
    'src/design-system/styles/lab.css',
    'Apply the approved ink of the selected Assembly instruction family to its opcode and palette marker.',
    [
      '--operation-ink: var(--instruction-row-input)',
      '--operation-ink: var(--instruction-row-output)',
      '--operation-ink: var(--instruction-row-arithmetic)',
      '--operation-ink: var(--text-primary)',
      'color: var(--operation-ink)',
      'background: transparent',
      "content: ''",
      'inset-inline-start: var(--layout-inline)',
      'inset-block: var(--inset-control)',
      'border-inline-start: var(--focus-width) solid currentColor',
    ],
  ),
  ...scoped(
    'src/design-system/styles/lab.css',
    'Keep the line number, tools, instruction and trailing delete in their own tracks across editor and trace layouts.',
    [
      'container: assembly-editor / inline-size',
      'pointer-events: none',
      'grid-template-columns: auto minmax(0, 1fr) auto',
      'grid-column: 1/-1',
      'grid-template-columns: minmax(2ch, max-content) minmax(0, 1fr)',
      'grid-template-columns: minmax(0, 1fr) auto',
      'grid-column: 1',
      'grid-row: 1',
      'grid-column: 2',
      'grid-template-columns: minmax(0, 1fr)',
    ],
  ),
  ...scoped(
    'src/design-system/styles/learner.css',
    'Constrain the navigation menu at viewport edges and keep its item focus outline inside the scrollable surface.',
    [
      'min-width: min(10rem, var(--radix-dropdown-menu-content-available-width))',
      'max-width: var(--radix-dropdown-menu-content-available-width)',
      'max-height: var(--radix-dropdown-menu-content-available-height)',
      'outline-offset: calc(-1 * var(--focus-width))',
    ],
  ),
  ...scoped(
    'src/design-system/styles/learner.css',
    'Limit the learning reading measure and align short answer inputs with their action, feedback and label.',
    [
      'max-width: 68rem',
      'grid-template-columns: minmax(0, 12ch) minmax(0, max-content)',
      'grid-column: 1/-1',
      'max-width: 12ch',
      'grid-row: 3',
      'grid-row: auto',
    ],
  ),
  ...scoped(
    'stories/account/account.css',
    'Balance the practice timer, activity navigation and readable question column across phone and desktop.',
    [
      'max-width: 68rem',
      'grid-template-columns: minmax(0, 1fr) minmax(0, 2fr)',
      'min-width: 2ch',
      'max-width: 34ch',
      'grid-template-columns: minmax(0, 1fr)',
    ],
  ),
  [
    'stories/laboratory/laboratory.css',
    'min-width: min(100%, 12ch)',
    'Provide room to enter more than one integer while allowing the field to shrink on a narrow phone.',
    '[data-labor-input] [data-input-measure]',
  ],
  ...scoped(
    'stories/laboratory/laboratory.css',
    'Keep execution controls, effect, memory, exact I/O and line trace in named responsive regions.',
    [
      'grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr) minmax(0, 1.05fr)',
      "grid-template-areas: 'controls controls controls' 'observation memory trace' 'io io trace'",
      'grid-area: observation',
      'grid-area: controls',
      'grid-area: memory',
      'grid-area: trace',
      'grid-area: io',
      'grid-template-columns: repeat(2, minmax(0, 1fr))',
      "grid-template-areas: 'controls controls' 'observation memory' 'trace io'",
      "grid-template-areas: 'observation' 'controls' 'memory' 'io' 'trace'",
    ],
  ),
  ...[
    'min-height: 100vh',
    'grid-template-columns: repeat(2, minmax(0, 1fr))',
    'max-height: 9rem',
    'max-width: 82rem',
    'max-width: 68ch',
    'max-height: 16rem',
    'z-index: 1',
    'grid-template-columns: minmax(0, 3fr) minmax(0, 2fr)',
    'grid-template-columns: minmax(0, 1fr)',
  ].map((value) => [
    'src/design-system/styles/learner.css',
    value,
    'Public shell reading measure, illustration geometry or responsive navigation.',
  ]),
  ...[
    [
      'container: task-instructions / inline-size',
      '[data-task-instructions]',
      'Measure the available reading area, including at enlarged text.',
    ],
    [
      'max-width: 68ch',
      '[data-task-body]',
      'Use the same readable line length as educational material elsewhere.',
    ],
    [
      'list-style-type: decimal',
      '[data-task-body] ol',
      'Preserve the order of authored steps after the CSS reset.',
    ],
    [
      'list-style-type: disc',
      '[data-task-body] ul',
      'Preserve the bullets of authored task lists after the CSS reset.',
    ],
    [
      'max-height: 9rem',
      '[data-task-illustration] figure svg',
      'Bound the task figure independently of the length of the reading material.',
    ],
    [
      'grid-template-columns: minmax(0, 3fr) minmax(0, 2fr)',
      '[data-task-layout]:has([data-task-illustration])',
      'Reserve a second reading column only for an authored illustration.',
    ],
  ].map(([value, selector, reason]) => [
    'src/design-system/styles/lab.css',
    value,
    reason,
    selector,
  ]),
  [
    'stories/laboratory/laboratory.css',
    'grid-template-columns: minmax(0, 1fr) 19rem',
    'Keep the desktop program and instruction palette tracks independent of task disclosure.',
    "[data-labor-grid='build']",
  ],
  ...[
    "[data-labor-grid='build']:has([data-labor-palette])",
    '[data-labor-io]',
    "[data-labor-grid='execution']",
  ].map((selector) => [
    'stories/laboratory/laboratory.css',
    'grid-template-columns: minmax(0, 1fr)',
    'Stack the narrow program, execution regions and exact input/output without overflowing the page.',
    selector,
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
].map(([path, value, reason, selector]) => ({
  selector,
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
