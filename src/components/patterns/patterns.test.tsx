// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { Learning } from './Learning'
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
