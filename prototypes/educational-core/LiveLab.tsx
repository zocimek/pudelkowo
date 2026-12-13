import { LayerFigure } from './LayerFigure'
import type { Locale } from '../../src/locales'
import { Workspace } from '../../stories/laboratory/Workspace'
import { labText } from '../../stories/laboratory/copy'
import type { Row, Case } from '../../stories/laboratory/rowModel'
import { caseResults, simulate } from './program'
import { learnerProgram, editorRows } from './workspaceProgram'
import type { Draft } from './Workbench'
import { copy } from './journey-copy'
const inputs = () => ['0', '2', '4']
function grade(rows: Row[]): Case[] {
  return caseResults(learnerProgram(rows)).map((c) => ({
    input: c.input,
    actual: c.output,
    expected: c.expected,
    result: c.passed ? 'passed' : 'failed',
  }))
}
export function LiveLab({
  locale,
  draft,
  scratch,
  active,
  onDraft,
  onStart,
  onCheck,
}: {
  locale: Locale
  draft: Draft
  scratch?: boolean
  active: boolean
  onDraft: (d: Draft, change: 'program' | 'input') => void
  onStart: () => void
  onCheck: (passed: number, total: number) => void
}) {
  const t = copy(locale),
    l = labText[locale]
  return (
    <Workspace
      locale={locale}
      live
      active={active}
      initialView="build"
      initialRows={editorRows(draft.rows)}
      manualInput={draft.input}
      saveState="memory"
      title={scratch ? l.playground : t('program')}
      task={
        scratch
          ? null
          : {
              summary: t('taskExample'),
              illustration: <LayerFigure locale={locale} showBox />,
              body: (
                <>
                  <p>{t('fullTask')}</p>
                  <div data-labor-example="">
                    <strong>{l.example}</strong>
                    <dl>
                      <div>
                        <dt>{l.input}</dt>
                        <dd>4</dd>
                      </div>
                      <div>
                        <dt>{l.output}</dt>
                        <dd>12</dd>
                      </div>
                    </dl>
                  </div>
                </>
              ),
            }
      }
      footer={t('sim')}
      restoreRows={() => editorRows(draft.rows)}
      examples={inputs}
      verdict={grade}
      observe={(rows, input) => {
        const hasRead = rows.some((r) => r.op === 'read')
        if (
          hasRead &&
          (!/^[+-]?\d+$/.test(input.trim()) ||
            !Number.isSafeInteger(Number(input)))
        )
          return { frames: null, error: false, limit: false }
        const { frames, fault } = simulate(learnerProgram(rows), Number(input))
        return {
          frames,
          error: !!fault && fault !== 'limit',
          limit: fault === 'limit',
          reason: fault ? t(fault) : undefined,
        }
      }}
      onDraft={(rows, input, change) =>
        onDraft({ rows: learnerProgram(rows), input }, change)
      }
      onStart={onStart}
      onChecked={(cases) =>
        onCheck(cases.filter((c) => c.result === 'passed').length, cases.length)
      }
    />
  )
}
