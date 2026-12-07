// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Learning, NumericAnswerForm } from './Learning'
import { Lab } from './Lab'
import { Feedback } from '../product/Feedback'
afterEach(cleanup)
it('keeps the question, attempt and feedback together before the optional hint', () => {
  render(
    <Learning
      question="Predict A"
      context="Input 3"
      attempt={<button>Check</button>}
      result={
        <Feedback
          state="error"
          message="Read the first number."
          recovery={<button>Retry</button>}
        />
      }
      hint="Hint"
    />,
  )
  expect(screen.getByRole('main').textContent).toBe(
    'Predict AInput 3CheckRead the first number.RetryHint',
  )
  expect(screen.getByRole('status').textContent).toBe('Read the first number.')
})
it('checks a short numeric answer inside the learner shell', () => {
  const changed = vi.fn(),
    checked = vi.fn()
  render(
    <main>
      <Learning
        embedded
        question="How many?"
        context="Three trays"
        attempt={
          <NumericAnswerForm
            label="Answer"
            value="4"
            error="Count again"
            checkLabel="Check"
            onChange={changed}
            onCheck={checked}
          />
        }
        result={null}
      />
    </main>,
  )
  expect(screen.getAllByRole('main')).toHaveLength(1)
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(
    'How many?',
  )
  const answer = screen.getByRole('textbox', { name: 'Answer' })
  expect(answer.getAttribute('inputmode')).toBe('numeric')
  fireEvent.change(answer, { target: { value: '12' } })
  expect(changed).toHaveBeenCalledWith('12')
  fireEvent.click(screen.getByRole('button', { name: 'Check' }))
  expect(checked).toHaveBeenCalledOnce()
})
it('allows a sign on the keyboard when the exercise accepts signed integers', () => {
  render(
    <NumericAnswerForm
      signed
      label="Integer"
      checkLabel="Check"
      value="-4"
      onChange={vi.fn()}
      onCheck={vi.fn()}
    />,
  )
  const answer = screen.getByRole('textbox', { name: 'Integer' })
  expect(answer.getAttribute('inputmode')).toBe('text')
  expect(answer.getAttribute('value')).toBe('-4')
})
it('places the observed result before all editable fields and detailed trace', () => {
  render(
    <Lab
      prompt="Read one number"
      action={<button>Step</button>}
      summary="A changed"
      input="Input"
      memory="Boxes"
      editor="Editor"
      output="Output"
      trace="Trace"
    />,
  )
  expect(screen.getByRole('main').textContent).toBe(
    'Read one numberStepA changedInputBoxesEditorOutputTrace',
  )
})
