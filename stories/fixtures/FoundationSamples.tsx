import { StepForward } from 'lucide-react'
import { assemblyCopy } from '../../src/locales/assembly'
import type { Locale } from '../../src/locales'

const copy = {
  en: {
    example: 'Synthetic example',
    step: 'Step',
    prompt: 'What value will A hold?',
    answer: 'Compare your prediction with the input.',
    learning: 'Learning',
    lab: 'Lab',
    editor: 'Instructions',
    monitor: 'Monitor',
    input: 'Input',
    output: 'Output',
    title: 'Read the instruction',
    section: 'Compare the glyphs',
    value: 'Box A',
    label: 'Starting value',
  },
  pl: {
    example: 'Przykład syntetyczny',
    step: 'Krok',
    prompt: 'Jaką wartość będzie miało A?',
    answer: 'Porównaj przewidywanie z danymi.',
    learning: 'Nauka',
    lab: 'Pracownia',
    editor: 'Instrukcje',
    monitor: 'Monitor',
    input: 'Dane',
    output: 'Wynik',
    title: 'Przeczytaj instrukcję',
    section: 'Porównaj znaki',
    value: 'Pudełko A',
    label: 'Wartość początkowa',
  },
} satisfies Record<Locale, Record<string, string>>

export function LayoutSample({ locale }: { locale: Locale }) {
  const t = copy[locale]
  return (
    <article className="learning-sections">
      <p>{t.example}</p>
      <section className="learning-activity">
        <h2>{t.learning}</h2>
        <h3>{t.prompt}</h3>
        <p className="text-text-secondary">{t.answer}</p>
      </section>
      <section className="lab-regions">
        <h2>{t.lab}</h2>
        <section className="lab-subgroups">
          <h3>{t.editor}</h3>
          <code lang={locale}>{assemblyCopy[locale].operations.read} A</code>
          <p className="lab-action-label">
            <StepForward aria-hidden="true" />
            {t.step}
          </p>
        </section>
        <section className="lab-sections">
          <h3>{t.monitor}</h3>
          <div className="lab-group">
            <span>{t.input}</span>
            <code>3</code>
          </div>
          <div className="lab-group">
            <span>{t.output}</span>
            <code>3</code>
          </div>
        </section>
      </section>
    </article>
  )
}

export function TypeSample({ locale }: { locale: Locale }) {
  const t = copy[locale]
  return (
    <article className="type-specimen">
      <p data-type="meta">{t.example}</p>
      <h2 data-type="title">{t.title}</h2>
      <h3 data-type="section">{t.section}</h3>
      <p data-type="body">ĄĆĘŁŃÓŚŹŻ ąćęłńóśźż · 0/O 1/l/I 5/S 8/B</p>
      <h3 data-type="subheading">{t.value}</h3>
      <p data-type="interface">{t.answer}</p>
      <p data-type="label">{t.label}</p>
      <code data-type="code" lang={locale}>
        {assemblyCopy[locale].operations.read} A · Ł · 0/O 1/l/I 5/S 8/B · + − ×
        ÷ ≤ ≥ ≠ √ →
      </code>
      <div className="numeric-grid">
        {['A', 'B'].map((box) => (
          <div key={box}>
            <span>{box}</span>
            <p data-type="box-value">-999999</p>
          </div>
        ))}
      </div>
      <p>{t.output}</p>
      <pre>{'  1  2 \n\n3\n'}</pre>
    </article>
  )
}

// Each foreground is exercised on its approved substrates. The numeric contract
// in the browser test is independent of CSS and this specimen.
const pairs = [
  [
    'text-primary',
    [
      'surface-canvas',
      'surface-panel',
      'surface-subtle',
      'surface-selected',
      'box-a',
      'box-b',
      'box-c',
      'box-d',
    ],
    4.5,
  ],
  [
    'text-secondary',
    ['surface-canvas', 'surface-panel', 'surface-subtle', 'surface-selected'],
    4.5,
  ],
  [
    'action-primary',
    ['surface-canvas', 'surface-panel', 'surface-subtle', 'surface-selected'],
    4.5,
  ],
  ['text-on-action', ['action-primary'], 4.5],
  [
    'action-primary',
    ['surface-canvas', 'surface-panel', 'surface-subtle', 'surface-selected'],
    3,
  ],
  [
    'border-control',
    [
      'surface-canvas',
      'surface-panel',
      'surface-subtle',
      'surface-selected',
      'box-a',
      'box-b',
      'box-c',
      'box-d',
      'counting-tray-piece',
    ],
    3,
  ],
  [
    'focus-ring',
    ['surface-canvas', 'surface-panel', 'surface-subtle', 'surface-selected'],
    3,
  ],
  [
    'feedback-success',
    ['surface-panel', 'surface-subtle', 'surface-selected'],
    4.5,
  ],
  [
    'feedback-success',
    ['surface-panel', 'surface-subtle', 'surface-selected'],
    3,
  ],
  [
    'feedback-warning',
    ['surface-panel', 'surface-subtle', 'surface-selected'],
    4.5,
  ],
  [
    'feedback-warning',
    ['surface-panel', 'surface-subtle', 'surface-selected'],
    3,
  ],
  [
    'feedback-error',
    ['surface-panel', 'surface-subtle', 'surface-selected'],
    4.5,
  ],
  [
    'feedback-error',
    ['surface-panel', 'surface-subtle', 'surface-selected'],
    3,
  ],
  [
    'execution-executed',
    ['surface-panel', 'surface-subtle', 'surface-selected'],
    4.5,
  ],
  [
    'execution-executed',
    ['surface-panel', 'surface-subtle', 'surface-selected'],
    3,
  ],
  [
    'execution-next',
    ['surface-panel', 'surface-subtle', 'surface-selected'],
    4.5,
  ],
  [
    'execution-next',
    ['surface-panel', 'surface-subtle', 'surface-selected'],
    3,
  ],
  ['memory-box-mark-a', ['box-a', 'surface-selected'], 4.5],
  ['memory-box-mark-b', ['box-b', 'surface-selected'], 4.5],
  ['memory-box-mark-c', ['box-c', 'surface-selected'], 4.5],
  ['memory-box-mark-d', ['box-d', 'surface-selected'], 4.5],
  [
    'instruction-row-input',
    ['surface-panel', 'surface-subtle', 'surface-selected'],
    4.5,
  ],
  [
    'instruction-row-arithmetic',
    ['surface-panel', 'surface-subtle', 'surface-selected'],
    4.5,
  ],
  [
    'instruction-row-output',
    ['surface-panel', 'surface-subtle', 'surface-selected'],
    4.5,
  ],
] as const
export function SurfaceSample({ locale }: { locale: Locale }) {
  return (
    <section className="surface-specimen">
      <h2>{locale === 'pl' ? 'Kolor i kontrast' : 'Color and contrast'}</h2>
      <dl>
        {pairs.flatMap(([role, backgrounds, minimum]) =>
          backgrounds.map((bg) => (
            <div
              key={role + bg + minimum}
              data-surface={bg}
              data-indicator={minimum === 3 ? 'edge' : 'text'}
            >
              <dt>{bg}</dt>
              <dd data-role={role}>{role}</dd>
            </div>
          )),
        )}
      </dl>
    </section>
  )
}
