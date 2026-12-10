// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { StepSummary } from './StepSummary'
import { Plus } from 'lucide-react'
import { InstructionPalette } from './InstructionPalette'
import { ExecutionControls } from './ExecutionControls'
import { InstructionFields } from './InstructionFields'
import { InstructionRow } from './InstructionRow'
import { ProgramOutput } from './ProgramOutput'
afterEach(cleanup)
it('publishes the observed step into the same status region', () => {
  const view = render(<StepSummary locale="en" observation={null} />)
  const status = screen.getByRole('status', { name: 'Step result' })
  expect(status.textContent).toBe('No step yet.')
  const before = {
    boxes: { A: 0, B: 0, C: 0, D: 0 },
    consumed: 0,
    output: '',
    branch: null,
    next: 1,
  }
  view.rerender(
    <StepSummary
      locale="en"
      observation={{
        previous: before,
        current: {
          ...before,
          boxes: { ...before.boxes, A: 3 },
          consumed: 1,
          next: null,
        },
        executed: { line: 1, name: 'Read into A' },
        program: ['Read into A'],
        input: '3',
      }}
    />,
  )
  expect(status.textContent).toContain('A 0 → 3 · read 3 from the input')
  expect(status.textContent).toContain('Program finished.')
})
it('distinguishes a same-line next step and forwards removal', () => {
  const remove = vi.fn()
  const view = render(
    <InstructionRow line={2} locale="pl" executed next onRemove={remove}>
      Jeżeli
    </InstructionRow>,
  )
  const group = screen.getByRole('group', {
    name: 'Linia 02 · Wykonano · Następna',
  })
  expect(group.getAttribute('aria-current')).toBe('step')
  fireEvent.click(screen.getByRole('button', { name: 'Usuń linię 02' }))
  expect(remove).toHaveBeenCalledOnce()
  view.rerender(
    <InstructionRow
      line={2}
      locale="pl"
      executed={false}
      next={false}
      onRemove={remove}
    >
      Jeżeli
    </InstructionRow>,
  )
  expect(
    screen
      .getByRole('group', { name: 'Linia 02' })
      .hasAttribute('aria-current'),
  ).toBe(false)
})
it('preserves every printed character, including a whitespace-only output', () => {
  const view = render(<ProgramOutput locale="en" value="" />)
  expect(screen.getByText('Printed characters will appear here.')).toBeDefined()
  for (const value of ['  1 \n\n3\n', ' \n']) {
    view.rerender(<ProgramOutput locale="en" value={value} />)
    expect(
      screen.getByRole('region', { name: 'Output' }).querySelector('pre')
        ?.textContent,
    ).toBe(value)
  }
})

it('reads trace rows without editing controls and names both edges of a self-jump', () => {
  const view = render(
    <ol>
      <InstructionRow line={1} locale="en" executed next>
        Jump to line 1
      </InstructionRow>
    </ol>,
  )
  const line = screen.getByRole('listitem')
  expect(line.textContent).toContain('Jump to line 1')
  expect(line.getAttribute('aria-current')).toBe('step')
  expect(screen.getByText('Executed')).toBeDefined()
  expect(screen.getByText('Next')).toBeDefined()
  expect(screen.queryByRole('button')).toBeNull()
  view.rerender(
    <ol>
      <InstructionRow line={1} locale="en" executed={false} next={false}>
        Jump to line 1
      </InstructionRow>
    </ol>,
  )
  expect(line.hasAttribute('aria-current')).toBe(false)
  expect(screen.queryByText('Executed')).toBeNull()
  expect(screen.queryByText('Next')).toBeNull()
})

it('uses the editor line selector, movement controls, diagnostic and contextual removal label', () => {
  render(
    <InstructionRow
      line={3}
      locale="en"
      executed={false}
      next
      lineControl={<button>Choose line 3</button>}
      moveControls={<button>Move up</button>}
      removeLabel="Remove · Line 03"
      onRemove={() => {}}
      notice={<span>Missing destination</span>}
    >
      Jump to
    </InstructionRow>,
  )
  expect(screen.getByRole('group', { name: 'Line 03 · Next' })).toBeDefined()
  expect(screen.getByRole('button', { name: 'Move up' })).toBeDefined()
  expect(screen.getByRole('button', { name: 'Remove · Line 03' })).toBeDefined()
  expect(screen.getByText('Missing destination')).toBeDefined()
})

it('adds an operation from its named palette group', () => {
  const add = vi.fn()
  render(
    <InstructionPalette
      locale="en"
      title="Add instruction"
      onAdd={add}
      groups={[
        { label: 'Flow', choices: [] },
        {
          label: 'Arithmetic',
          choices: [
            {
              value: 'add',
              label: 'Increase',
              family: 'arithmetic',
              icon: Plus,
            },
          ],
        },
      ]}
    />,
  )
  expect(screen.getByRole('heading', { name: 'Arithmetic' })).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Increase' }))
  expect(add).toHaveBeenCalledWith('add')
})

it('keeps playback, run and return together and supports historical playback alone', () => {
  const view = render(
    <ExecutionControls
      label="Execution controls"
      playback="Step"
      run="Run"
      navigation="Edit"
    />,
  )
  const controls = screen.getByRole('group', { name: 'Execution controls' })
  expect(controls.textContent).toBe('StepRunEdit')
  view.rerender(
    <ExecutionControls label="Execution controls" playback="Restart" />,
  )
  expect(controls.textContent).toBe('Restart')
})

it('keeps operands and both branch targets inside one readable instruction', () => {
  const change = vi.fn()
  const choice = (label: string) => ({
    label,
    value: 'A',
    options: [{ label: 'A', value: 'A' }],
    onChange: change,
  })
  const instruction = choice('Instruction')
  const view = render(
    <InstructionFields
      locale="en"
      family="flow"
      instruction={instruction}
      box={choice('Box')}
      comparison={choice('Comparison')}
      operand={{
        sourceLabel: 'Operand source',
        numberLabel: 'Operand',
        prefix: 'by',
        value: { kind: 'number', value: '?' },
        invalid: true,
        describedBy: 'operand-issue',
        onChange: change,
      }}
      jumps={[
        { prefix: 'then jump to', target: choice('If true') },
        { target: choice('Otherwise') },
      ]}
    />,
  )
  expect(screen.getAllByRole('combobox')).toHaveLength(6)
  const input = screen.getByRole('textbox', { name: 'Operand' })
  expect(input.getAttribute('aria-describedby')).toBe('operand-issue')
  expect(screen.getByText('by').getAttribute('lang')).toBe('en')
  expect(screen.getByText('then jump to').getAttribute('lang')).toBe('en')
  fireEvent.change(input, { target: { value: '4' } })
  expect(change).toHaveBeenCalledWith({ kind: 'number', value: '4' })
  view.rerender(
    <InstructionFields
      locale="en"
      family="output"
      instruction={instruction}
      text={{ label: 'Text', value: 'Hello', onChange: change }}
    />,
  )
  fireEvent.change(screen.getByRole('textbox', { name: 'Text' }), {
    target: { value: '  A -3  ' },
  })
  expect(change).toHaveBeenLastCalledWith('  A -3  ')
  view.rerender(
    <InstructionFields
      locale="en"
      family="flow"
      instruction={instruction}
      operand={{
        sourceLabel: 'Operand source',
        numberLabel: 'Operand',
        value: { kind: 'box', value: 'D' },
        onChange: change,
      }}
    />,
  )
  expect(
    screen.getByRole('combobox', { name: 'Operand source' }).textContent,
  ).toBe('D')
  expect(screen.queryByText('by')).toBeNull()
  view.rerender(
    <InstructionFields locale="en" instruction={instruction} family="output" />,
  )
  expect(screen.queryByRole('textbox')).toBeNull()
  expect(screen.getAllByRole('combobox')).toHaveLength(1)
})
