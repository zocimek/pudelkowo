import {
  DragDropProvider,
  DragOverlay,
  useDraggable,
  useDroppable,
} from '@dnd-kit/react'
import {
  Accessibility,
  AutoScroller,
  Feedback,
  type DragDropManager,
  defaultPreset,
  PointerSensor,
  PointerActivationConstraints,
} from '@dnd-kit/dom'
import { Modifier, type DragOperation } from '@dnd-kit/abstract'
import { pointerIntersection } from '@dnd-kit/collision'
import { GripVertical, Plus } from 'lucide-react'
import {
  createContext,
  useContext,
  useLayoutEffect,
  useState,
  type ReactNode,
} from 'react'
import type { Locale } from '../../locales'
import { labCopy } from '../../locales/lab'
import { insertionTarget } from './programOrder'

const sensors = [
  PointerSensor.configure({
    activationConstraints: [
      new PointerActivationConstraints.Distance({ value: 6 }),
    ],
    preventActivation: (event, source) =>
      source.data.kind === 'palette' &&
      event.pointerType === 'touch' &&
      !(event.target as Element).closest('[data-palette-grip]'),
  }),
]
// Arrow buttons and palette activation provide the keyboard equivalent. The
// default plugin would add a second, pointer-only button to every tab sequence.
const plugins = [
  ...defaultPreset.plugins.filter(
    (plugin) => plugin !== Accessibility && plugin !== AutoScroller,
  ),
  AutoScroller.configure({ threshold: { x: 0, y: 0.06 } }),
]

// The label is narrower than its draggable row. Anchor it to the contact point,
// including when a finger picks up a full-width palette choice at its far edge.
class ContactPreview extends Modifier<DragDropManager> {
  apply({ position, shape, transform }: DragOperation) {
    const label =
      this.manager.registry.plugins.get(Feedback)!.overlay?.firstElementChild
    if (!shape || !label) return transform
    const origin = shape.initial.boundingRectangle
    const bounds = label.getBoundingClientRect()
    const viewport = label.ownerDocument.defaultView!
    const left = Math.max(
      0,
      Math.min(
        position.current.x - bounds.width / 2,
        viewport.innerWidth - bounds.width,
      ),
    )
    const top = Math.max(0, position.current.y - bounds.height)
    return { x: left - origin.left, y: top - origin.top }
  }
}
const modifiers = [ContactPreview]
const GapContext = createContext<{
  dragging: boolean
  index: number | null
  label: string
}>({ dragging: false, index: null, label: '' })

// After first entering the list, retain one slot until release so the
// final gap remains under the pointer during autoscroll.
function Gap({ index, tail = false }: { index: number; tail?: boolean }) {
  const hint = useContext(GapContext)
  const active = hint.index === index
  if (!hint.dragging || (!active && !(tail && hint.index === null))) return null
  return (
    <span
      data-drop-slot=""
      data-drop-index={active ? index : undefined}
      aria-hidden="true"
    >
      <Plus aria-hidden="true" />
      <span>{hint.label}</span>
    </span>
  )
}

export function ProgramDrag({
  children,
  onInsert,
  onMove,
  locale,
}: {
  children: ReactNode
  onInsert?: (op: string, gap: number) => void
  onMove: (id: string, gap: number) => boolean
  locale: Locale
}) {
  const copy = labCopy[locale]
  const [gap, setGap] = useState<number | null>(null)
  const [enteredProgram, setEnteredProgram] = useState(false)
  const [notice, setNotice] = useState<
    | { key: 'dragging'; label: string; locale: Locale }
    | {
        key: 'dragFinished' | 'dragUnchanged' | 'dragCancelled'
        locale: Locale
      }
    | null
  >(null)
  const dragging = notice?.key === 'dragging'
  return (
    <DragDropProvider
      sensors={sensors}
      plugins={plugins}
      modifiers={modifiers}
      onDragStart={({ operation }) =>
        setNotice({
          key: 'dragging',
          label: operation.source!.data.label,
          locale,
        })
      }
      onCollision={({ collisions }, manager) => {
        const area =
          collisions[0] &&
          manager.registry.droppables.get(collisions[0].id)!.element!
        const index = area
          ? insertionTarget(manager.dragOperation.position.current, area)
          : null
        setGap(index)
        if (index !== null) setEnteredProgram(true)
      }}
      onDragEnd={({ operation, canceled, nativeEvent }) => {
        setGap(null)
        setEnteredProgram(false)
        const target = operation.target?.element
        if (canceled || !target || gap === null) {
          setNotice({ key: 'dragCancelled', locale })
          return
        }
        // A non-pointer end uses the same tracked position as the preview.
        // A final pointerup can cross the outer edge between animation frames:
        // cancel an actual release outside, but never silently choose a new gap.
        const position =
          nativeEvent instanceof PointerEvent
            ? { x: nativeEvent.clientX, y: nativeEvent.clientY }
            : operation.position.current
        if (insertionTarget(position, target) === null) {
          setNotice({ key: 'dragCancelled', locale })
          return
        }
        const source = operation.source!.data
        if (source.kind === 'palette') {
          onInsert?.(source.value, gap)
          setNotice({ key: 'dragFinished', locale })
        } else {
          setNotice({
            locale,
            key: onMove(source.value, gap) ? 'dragFinished' : 'dragUnchanged',
          })
        }
      }}
    >
      <GapContext.Provider
        value={{
          dragging: dragging && enteredProgram,
          index: gap,
          label: copy.insertHere,
        }}
      >
        {children}
      </GapContext.Provider>
      <span
        className="sr-only"
        aria-live="polite"
        lang={notice?.locale ?? locale}
      >
        {notice && labCopy[notice.locale][notice.key]}
        {notice?.key === 'dragging' && (
          <>
            {' '}
            · <span>{notice.label}</span>
          </>
        )}
      </span>
      <DragOverlay dropAnimation={null}>
        {(source) => (
          <span data-program-drag-preview="" aria-hidden="true" lang={locale}>
            {source.data.label}
          </span>
        )}
      </DragOverlay>
    </DragDropProvider>
  )
}

export function ProgramList({
  children,
  count,
  empty,
}: {
  children: ReactNode
  count: number
  empty: string
}) {
  const { dragging } = useContext(GapContext)
  const { ref, droppable } = useDroppable({
    id: 'program',
    collisionDetector: pointerIntersection,
  })
  useLayoutEffect(() => {
    // First entry grows the program. Hit-test its new bottom in the same frame.
    if (dragging) droppable.refreshShape()
  }, [dragging, droppable])
  if (count === 0)
    return (
      <div ref={ref} data-labor-program="" data-program-empty="">
        <p>{empty}</p>
        <Gap index={0} tail />
      </div>
    )
  return (
    <ol ref={ref} data-assembly-editor="" data-labor-program="">
      {children}
    </ol>
  )
}

export function ProgramLine({
  id,
  index,
  last,
  label,
  gripLabel,
  selected,
  children,
}: {
  id: string
  index: number
  last: boolean
  label: string
  gripLabel: string
  selected: boolean
  children: (grip: ReactNode) => ReactNode
}) {
  const drag = useDraggable({
    id: 'row:' + id,
    data: { kind: 'row', value: id, label },
  })
  const grip = (
    <span
      ref={drag.handleRef}
      data-row-grip=""
      aria-hidden="true"
      title={gripLabel}
    >
      <GripVertical aria-hidden="true" />
    </span>
  )
  return (
    <li ref={drag.ref} data-selected={selected}>
      <Gap index={index} />
      <div data-drop-before="">{children(grip)}</div>
      {last && <Gap index={index + 1} tail />}
    </li>
  )
}
