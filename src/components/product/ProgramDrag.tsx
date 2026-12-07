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
import { GripVertical } from 'lucide-react'
import { createContext, useContext, useState, type ReactNode } from 'react'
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
const GapContext = createContext({ index: null as number | null, label: '' })
function Gap({ index }: { index: number }) {
  const hint = useContext(GapContext)
  return hint.index === index ? (
    <span data-drop-index={index} aria-hidden="true">
      + {hint.label}
    </span>
  ) : null
}

export function ProgramDrag({
  children,
  onInsert,
  onMove,
  locale,
}: {
  children: ReactNode
  onInsert?: (op: string, gap: number) => void
  onMove: (id: string, gap: number) => void
  locale: Locale
}) {
  const copy = labCopy[locale]
  const [gap, setGap] = useState<number | null>(null)
  const [announcement, setAnnouncement] = useState('')
  return (
    <DragDropProvider
      sensors={sensors}
      plugins={plugins}
      modifiers={modifiers}
      onDragStart={({ operation }) =>
        setAnnouncement(copy.dragging + ' · ' + operation.source!.data.label)
      }
      onCollision={({ collisions }, manager) => {
        const area =
          collisions[0] &&
          manager.registry.droppables.get(collisions[0].id)!.element!
        setGap(
          area
            ? insertionTarget(manager.dragOperation.position.current, area)
            : null,
        )
      }}
      onDragEnd={({ operation, canceled, nativeEvent }) => {
        setGap(null)
        if (canceled || !operation.target) {
          setAnnouncement(copy.dragCancelled)
          return
        }
        const release = nativeEvent as PointerEvent
        const at = insertionTarget(
          { x: release.clientX, y: release.clientY },
          operation.target.element!,
        )
        if (gap === null || at === null) {
          setAnnouncement(copy.dragCancelled)
          return
        }
        setAnnouncement(copy.dragFinished)
        const source = operation.source!.data
        if (source.kind === 'palette') onInsert?.(source.value, gap)
        else onMove(source.value, gap)
      }}
    >
      <GapContext.Provider value={{ index: gap, label: copy.insertHere }}>
        {children}
      </GapContext.Provider>
      <span className="sr-only" aria-live="polite">
        {announcement}
      </span>
      <DragOverlay dropAnimation={null}>
        {(source) => (
          <span data-program-drag-preview="" aria-hidden="true" lang="pl">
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
  const { ref } = useDroppable({
    id: 'program',
    collisionDetector: pointerIntersection,
  })
  if (count === 0)
    return (
      <div ref={ref} data-labor-program="" data-program-empty="">
        <p>{empty}</p>
        <Gap index={0} />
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
      {last && <Gap index={index + 1} />}
    </li>
  )
}
