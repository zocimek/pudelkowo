import { Fragment, useId, useLayoutEffect, useRef, useState } from 'react'
import * as SelectPrimitive from '@radix-ui/react-select'
import { Check, ChevronDown, ChevronUp } from 'lucide-react'
import type { Locale } from '../../locales'
import { isolateModalContent, useOverlayContainer } from './useOverlayContainer'

// Radix reserves the empty string for clearing a field. Give every caller
// value its own internal key so an explicitly empty option remains selectable.
const optionPrefix = 'option:'

export type SelectOption = {
  value: string
  label: string
  displayLabel?: string
  searchText?: string
  lang?: Locale
  group?: string
}

export type SelectProps = {
  label: string
  options: readonly SelectOption[]
  value: string
  onChange: (value: string) => void
  focusAfterSelect?: (value: string) => HTMLElement | null
  density?: 'standard' | 'compact'
  hideLabel?: boolean
  disabled?: boolean
  invalid?: boolean
  'aria-describedby'?: string
  lang?: Locale
}

export function Select({
  label,
  options,
  value,
  onChange,
  focusAfterSelect,
  density = 'standard',
  hideLabel,
  disabled,
  invalid,
  'aria-describedby': describedBy,
  lang,
}: SelectProps) {
  const id = useId()
  const open = useRef(false)
  const changedInList = useRef<string | null>(null)
  const changedByTypeahead = useRef<string | null>(null)
  useLayoutEffect(() => {
    if (changedByTypeahead.current === value) {
      changedByTypeahead.current = null
      focusAfterSelect?.(value)?.focus()
    }
  }, [value, focusAfterSelect])
  const [pointerHighlight, setPointerHighlight] = useState(false)
  const selected = options.find((option) => option.value === value)
  const { triggerRef, container } = useOverlayContainer()
  const groups = new Map<string | undefined, SelectOption[]>()
  for (const option of options) {
    const name = option.group || undefined
    const group = groups.get(name)
    if (group) group.push(option)
    else groups.set(name, [option])
  }
  return (
    <span data-select-field="" data-density={density}>
      {!hideLabel && <label htmlFor={id}>{label}</label>}
      <SelectPrimitive.Root
        value={optionPrefix + value}
        onOpenChange={(next) => {
          open.current = next
        }}
        onValueChange={(key) => {
          const next = key.slice(optionPrefix.length)
          if (open.current) changedInList.current = next
          else changedByTypeahead.current = next
          onChange(next)
        }}
        disabled={disabled}
      >
        <SelectPrimitive.Trigger
          ref={triggerRef}
          id={id}
          data-select-trigger=""
          onKeyDown={() => setPointerHighlight(false)}
          onPointerDown={() => setPointerHighlight(true)}
          data-density={density}
          aria-label={hideLabel ? label : undefined}
          aria-invalid={invalid}
          aria-describedby={describedBy}
        >
          <SelectPrimitive.Value lang={selected?.lang ?? lang}>
            {selected?.displayLabel ?? selected?.label}
          </SelectPrimitive.Value>
          <SelectPrimitive.Icon asChild>
            <ChevronDown aria-hidden="true" />
          </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>
        <SelectPrimitive.Portal container={container}>
          <SelectPrimitive.Content
            ref={isolateModalContent}
            data-select-content=""
            data-pointer-highlight={pointerHighlight || undefined}
            onPointerMove={() => setPointerHighlight(true)}
            onKeyDownCapture={() => setPointerHighlight(false)}
            onCloseAutoFocus={(event) => {
              const next = changedInList.current
              changedInList.current = null
              const destination = next !== null && focusAfterSelect?.(next)
              if (destination && destination.isConnected) {
                event.preventDefault()
                destination.focus()
              }
            }}
            position="popper"
            align="start"
            aria-label={label}
          >
            <SelectPrimitive.ScrollUpButton data-select-scroll="">
              <ChevronUp aria-hidden="true" />
            </SelectPrimitive.ScrollUpButton>
            <SelectPrimitive.Viewport data-select-viewport="">
              {Array.from(groups, ([name, options]) => {
                const items = options.map((option) => (
                  <SelectPrimitive.Item
                    data-select-item=""
                    // ItemText already supplies the full accessible name from content.
                    aria-labelledby={undefined}
                    key={option.value}
                    value={optionPrefix + option.value}
                    textValue={option.searchText ?? option.label}
                  >
                    <SelectPrimitive.ItemText>
                      <span lang={option.lang ?? lang}>{option.label}</span>
                    </SelectPrimitive.ItemText>
                    <SelectPrimitive.ItemIndicator data-select-indicator="">
                      <Check aria-hidden="true" />
                    </SelectPrimitive.ItemIndicator>
                  </SelectPrimitive.Item>
                ))
                return name ? (
                  <SelectPrimitive.Group key={name}>
                    <SelectPrimitive.Label data-select-group="">
                      {name}
                    </SelectPrimitive.Label>
                    {items}
                  </SelectPrimitive.Group>
                ) : (
                  <Fragment key="">{items}</Fragment>
                )
              })}
            </SelectPrimitive.Viewport>
            <SelectPrimitive.ScrollDownButton data-select-scroll="">
              <ChevronDown aria-hidden="true" />
            </SelectPrimitive.ScrollDownButton>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>
    </span>
  )
}
