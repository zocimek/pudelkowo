import type { OperandDraft } from '../../src/components/product/OperandField'
import type { Locale } from '../../src/locales'
import { labText } from './copy'

import { assemblyCopy, type Op } from '../../src/locales/assembly'

export type { Op } from '../../src/locales/assembly'
export type Row = {
  id: string
  op: Op
  box: string
  source: OperandDraft
  text: string
  compare: string
  yes: string
  no: string
}
export type View = 'build' | 'execution' | 'check'
export type Result = 'passed' | 'failed' | 'interrupted' | 'unrun'
export type Case = {
  input: string
  expected: string
  actual: string | null
  result: Result
}
export function row(op: Op, id: string): Row {
  return {
    id,
    op,
    box: op === 'read' ? 'A' : 'B',
    source: { kind: 'box', value: 'A' },
    text: '',
    compare: '=',
    yes: 'end',
    no: 'end',
  }
}
export function destination(value: string, rows: Row[], locale: Locale) {
  const copy = assemblyCopy[locale]
  if (value === 'end') return copy.end
  const index = rows.findIndex((r) => r.id === value)
  if (index === -1) return '[' + copy.missing + ']'
  return locale === 'en' ? copy.line + ' ' + (index + 1) : String(index + 1)
}

export function sentence(row: Row, rows: Row[], locale: Locale) {
  const copy = assemblyCopy[locale]
  const op = copy.operations[row.op]
  switch (row.op) {
    case 'read':
    case 'print':
      return [op, row.box].join(' ')
    case 'add':
    case 'subtract':
    case 'set':
      return [
        op,
        row.box,
        row.op === 'set' ? copy.to : copy.by,
        row.source.value,
      ].join(' ')
    case 'text':
      return op + ' ' + JSON.stringify(row.text)
    case 'newline':
      return op
    case 'jump':
      return op + ' ' + destination(row.yes, rows, locale)
    case 'condition':
      return [
        op,
        row.box,
        row.compare,
        row.source.value,
        copy.thenJump,
        destination(row.yes, rows, locale),
        copy.otherwiseJump,
        destination(row.no, rows, locale),
      ].join(' ')
  }
}
export function validOperand(operand: OperandDraft) {
  return (
    operand.kind === 'box' ||
    (/^[+-]?\d+$/.test(operand.value) &&
      Number.isSafeInteger(Number(operand.value)))
  )
}

export function operandProblem(operand: OperandDraft, locale: Locale) {
  return validOperand(operand) ? '' : labText[locale].fix
}
export function rowProblem(r: Row, rows: Row[], locale: Locale) {
  if (['add', 'subtract', 'set', 'condition'].includes(r.op)) {
    const issue = operandProblem(r.source, locale)
    if (issue) return issue
  }
  if (
    (r.op === 'jump' || r.op === 'condition') &&
    [r.yes, ...(r.op === 'condition' ? [r.no] : [])].some(
      (id) => id !== 'end' && !rows.some((target) => target.id === id),
    )
  )
    return labText[locale].fixTarget
  return ''
}
