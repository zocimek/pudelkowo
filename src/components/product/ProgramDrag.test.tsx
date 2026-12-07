// @vitest-environment happy-dom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useDragDropManager } from '@dnd-kit/react'
import { Plus } from 'lucide-react'
import { ProgramDrag, ProgramLine, ProgramList } from './ProgramDrag'
import { InstructionPalette } from './InstructionPalette'
import { insertionTarget, reorderAtGap } from './programOrder'

afterEach(cleanup)

it('projects original gaps without changing row identity or issuing no-op edits', () => {
  const rows = [
    { id: 'a', target: 'b' },
    { id: 'b', target: 'a' },
    { id: 'c', target: 'b' },
  ]
  for (const [id, gap] of [
    ['b', 1],
    ['b', 2],
    ['none', 1],
    ['a', -1],
    ['a', 4],
  ] as const) {
    expect(reorderAtGap(rows, id, gap)).toBe(rows)
  }
  expect(reorderAtGap(rows, 'a', 3)).toEqual([rows[1], rows[2], rows[0]])
  expect(reorderAtGap(rows, 'c', 0)).toEqual([rows[2], rows[0], rows[1]])
  expect(reorderAtGap(rows, 'b', 0)[0]).toBe(rows[1])
})

it('only maps points inside the program to insertion boundaries, including empty and trailing space', () => {
  const list = document.createElement('ol')
  const box = (
    el: HTMLElement,
    x: number,
    y: number,
    width: number,
    height: number,
  ) => {
    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(x, y, width, height),
    )
  }
  box(list, 10, 20, 80, 40)
  expect(insertionTarget(null, list)).toBeNull()
  expect(insertionTarget({ x: 20, y: 30 }, null)).toBeNull()
  for (const [x, y] of [
    [9, 40],
    [91, 40],
    [50, 19],
    [50, 61],
  ]) {
    expect(insertionTarget({ x: x!, y: y! }, list)).toBeNull()
  }
  expect(insertionTarget({ x: 30, y: 31 }, list)).toBe(0)
  for (const [id, y] of [
    ['a', 20],
    ['b', 40],
  ] as const) {
    const row = document.createElement('li')
    row.dataset.dropBefore = id
    list.append(row)
    box(row, 10, y, 80, 20)
  }
  expect(insertionTarget({ x: 11, y: 21 }, list)).toBe(0)
  expect(insertionTarget({ x: 11, y: 31 }, list)).toBe(1)
  expect(insertionTarget({ x: 90, y: 60 }, list)).toBe(2)
})

it('registers live row and palette sources, announces their placement and commits only releases inside the list', async () => {
  // The headless DOM has no layout. The rectangle stub defines two disjoint
  // surfaces; the real pointer sensor, collision detector and React updates run.
  Object.defineProperty(document, 'getAnimations', {
    configurable: true,
    value: () => [],
  })
  Object.defineProperty(HTMLElement.prototype, 'getAnimations', {
    configurable: true,
    value: () => [],
  })
  let listLeft = 100
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    function (this: HTMLElement) {
      if (this.hasAttribute('data-labor-program'))
        return new DOMRect(listLeft, 50, 100, 100)
      if (
        this.hasAttribute('data-drop-before') ||
        this.hasAttribute('data-selected')
      )
        return new DOMRect(100, 60, 100, 60)
      if (this.closest('[data-instruction-palette]'))
        return new DOMRect(10, 50, 50, 40)
      return new DOMRect(0, 0, 500, 500)
    },
  )
  let manager: ReturnType<typeof useDragDropManager>
  function GeometryDriver() {
    manager = useDragDropManager()
    return null
  }
  const insert = vi.fn(),
    move = vi.fn().mockReturnValue(false),
    click = vi.fn()
  const canvas = (
    count: number,
    allowInsert: boolean,
    locale: 'pl' | 'en' = 'en',
  ) => (
    <ProgramDrag
      locale={locale}
      onInsert={allowInsert ? insert : undefined}
      onMove={move}
    >
      <GeometryDriver />
      <InstructionPalette
        locale="en"
        title="Add"
        onAdd={click}
        groups={[
          {
            label: 'Math',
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
      />
      <ProgramList count={count} empty="Empty">
        {count > 0 && (
          <ProgramLine
            id="r1"
            last
            index={0}
            label="Set A to 0"
            gripLabel="Move line"
            selected
          >
            {(grip) => (
              <>
                {grip}
                <span>Set A to 0</span>
              </>
            )}
          </ProgramLine>
        )}
      </ProgramList>
    </ProgramDrag>
  )
  const view = render(canvas(1, true))
  const slots = () => document.querySelectorAll('[data-drop-slot]')
  expect(slots()).toHaveLength(0)
  const button = screen.getByRole('button', { name: 'Increase' })
  function pointer(
    target: HTMLElement | Document,
    type: string,
    x: number,
    y: number,
    pointerType = 'mouse',
  ) {
    fireEvent(
      target,
      new PointerEvent(type, {
        bubbles: true,
        button: 0,
        buttons: type === 'pointerup' ? 0 : 1,
        isPrimary: true,
        pointerType,
        clientX: x,
        clientY: y,
      }),
    )
  }
  const start = (node: HTMLElement, x = 20, y = 60, pointerType = 'mouse') => {
    pointer(node, 'pointerdown', x, y, pointerType)
    pointer(document.body, 'pointermove', x + 8, y, pointerType)
  }
  // A swipe on the palette label is reserved for touch scrolling.
  start(button, 20, 60, 'touch')
  expect(document.querySelector('[data-program-drag-preview]')).toBeNull()
  pointer(document.body, 'pointerup', 28, 60, 'touch')
  fireEvent.click(button)
  expect(click).toHaveBeenCalledOnce()
  const handle = button.querySelector<HTMLElement>('[data-palette-grip]')!
  start(handle, 20, 60, 'touch')
  await waitFor(() =>
    expect(
      document.querySelector('[data-program-drag-preview]')?.textContent,
    ).toBe('Increase'),
  )
  expect(slots()).toHaveLength(0)
  async function moveContact(x: number, y: number, pointerType = 'mouse') {
    pointer(document.body, 'pointermove', x, y, pointerType)
    await waitFor(() => {
      expect(manager!.dragOperation.position.current.x).toBe(x)
      expect(manager!.dragOperation.position.current.y).toBe(y)
    })
    // Browser layout observers report the translated overlay. The headless DOM
    // uses fixed rectangles, so explicitly request that geometry notification.
    act(() => manager!.collisionObserver.forceUpdate())
  }
  async function release(x: number, y: number, pointerType = 'mouse') {
    pointer(document.body, 'pointerup', x, y, pointerType)
    await waitFor(() => expect(manager!.dragOperation.status.idle).toBe(true))
  }
  await moveContact(130, 65, 'touch')
  await waitFor(() =>
    expect(document.querySelector('[data-drop-index="0"]')?.textContent).toBe(
      'Insert here',
    ),
  )
  expect(slots()).toHaveLength(1)
  // The pointerup has crossed a row midpoint. Commit the gap the learner saw.
  expect(
    screen
      .getByText('Increase', { selector: '[aria-live] span' })
      .closest('[lang]')
      ?.getAttribute('lang'),
  ).toBe('en')
  await release(130, 140, 'touch')
  expect(slots()).toHaveLength(0)
  expect(insert).toHaveBeenLastCalledWith('add', 0)
  const announcement = screen.getByText('Drag finished.')
  view.rerender(canvas(1, true, 'pl'))
  expect(announcement.textContent).toBe('Drag finished.')
  expect(announcement.getAttribute('lang')).toBe('en')
  view.rerender(canvas(1, true))
  const grip = screen.getByTitle('Move line')
  expect(grip.hasAttribute('tabindex')).toBe(false)
  expect(grip.getAttribute('aria-hidden')).toBe('true')
  start(grip, 120, 65)
  await moveContact(135, 140)
  await waitFor(() =>
    expect(document.querySelector('[data-drop-index="1"]')).toBeTruthy(),
  )
  await release(135, 140)
  expect(move).toHaveBeenLastCalledWith('r1', 1)
  expect(screen.getByText('The line stayed in place.')).toBeDefined()
  start(grip, 120, 65)
  await moveContact(130, 65)
  await waitFor(() =>
    expect(document.querySelector('[data-drop-index="0"]')).toBeTruthy(),
  )
  await release(99, 65)
  expect(move).toHaveBeenCalledTimes(1)
  expect(screen.getByText('Drag cancelled.')).toBeDefined()
  start(grip, 120, 65)
  await moveContact(10, 20)
  await release(10, 20)
  expect(move).toHaveBeenCalledTimes(1)
  start(grip, 120, 65)
  await moveContact(135, 140)
  fireEvent.keyDown(grip, { code: 'Escape', key: 'Escape' })
  await waitFor(() => expect(manager!.dragOperation.status.idle).toBe(true))
  expect(move).toHaveBeenCalledTimes(1)
  // The provider may end without a native pointer event. The visible gap
  // and its tracked position are still available in the operation snapshot.
  move.mockReturnValue(true)
  start(grip, 120, 65)
  await moveContact(135, 140)
  await waitFor(() =>
    expect(document.querySelector('[data-drop-index="1"]')).toBeTruthy(),
  )
  act(() => manager!.actions.stop())
  await waitFor(() => expect(manager!.dragOperation.status.idle).toBe(true))
  expect(move).toHaveBeenCalledTimes(2)
  expect(screen.getByText('Drag finished.')).toBeDefined()
  // If a layout change moves the program away before a provider-driven end,
  // the old displayed gap alone is insufficient to commit the tracked pointer.
  start(grip, 120, 65)
  await moveContact(135, 140)
  await waitFor(() =>
    expect(document.querySelector('[data-drop-index="1"]')).toBeTruthy(),
  )
  listLeft = 200
  act(() => manager!.actions.stop())
  await waitFor(() => expect(manager!.dragOperation.status.idle).toBe(true))
  expect(move).toHaveBeenCalledTimes(2)
  expect(screen.getByText('Drag cancelled.')).toBeDefined()
  listLeft = 100
  view.rerender(canvas(0, false))
  expect(screen.getByText('Empty')).toBeDefined()
  expect(slots()).toHaveLength(0)
  start(button)
  await moveContact(135, 100)
  await waitFor(() =>
    expect(document.querySelector('[data-drop-index="0"]')).toBeTruthy(),
  )
  await release(135, 100)
  expect(insert).toHaveBeenCalledTimes(1)
})
