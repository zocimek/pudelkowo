import { StepForward } from 'lucide-react'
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
          <code>Wczytaj do A</code>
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
      <p>{t.example}</p>
      <h2 data-type="title">{t.title}</h2>
      <h3 data-type="section">{t.section}</h3>
      <p data-type="body">ĄĆĘŁŃÓŚŹŻ ąćęłńóśźż · 0/O 1/l/I 5/S 8/B</p>
      <p data-type="label">{t.label}</p>
      <code data-type="code">
        Wczytaj do A · Ł · 0/O 1/l/I 5/S 8/B · + − × ÷ ≤ ≥ ≠ √ →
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

const pairs = [
  [
    'text-primary',
    ['surface-canvas', 'surface-panel', 'box-a', 'box-b', 'box-c', 'box-d'],
  ],
  ['text-secondary', ['surface-canvas', 'surface-panel']],
  ['action-primary', ['surface-canvas', 'surface-panel']],
  ['text-on-action', ['action-primary']],
  [
    'border-control',
    ['surface-canvas', 'surface-panel', 'box-a', 'box-b', 'box-c', 'box-d'],
  ],
  ['focus-ring', ['surface-canvas', 'surface-panel']],
  ['feedback-success', ['surface-panel']],
  ['feedback-warning', ['surface-panel']],
  ['feedback-error', ['surface-panel']],
  ['execution-executed', ['surface-panel']],
  ['execution-next', ['surface-panel']],
] as const
export function SurfaceSample({ locale }: { locale: Locale }) {
  return (
    <section className="surface-specimen">
      <p>{copy[locale].example}</p>
      <h2>{copy[locale].prompt}</h2>
      <dl>
        {pairs.flatMap(([role, backgrounds]) =>
          backgrounds.map((bg) => (
            <div key={role + bg} data-surface={bg}>
              <dt>{bg}</dt>
              <dd data-role={role}>{role}</dd>
            </div>
          )),
        )}
      </dl>
    </section>
  )
}
