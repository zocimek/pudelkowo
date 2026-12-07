import { Fragment, useId } from 'react'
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
  lang?: Locale
  group?: string
}

export type SelectProps = {
  label: string
  options: readonly SelectOption[]
  value: string
  onChange: (value: string) => void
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
  density = 'standard',
  hideLabel,
  disabled,
  invalid,
  'aria-describedby': describedBy,
  lang,
}: SelectProps) {
  const id = useId()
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
      {!hideLabel && (
        <label id={id + '-label'} htmlFor={id}>
          {label}
        </label>
      )}
      <SelectPrimitive.Root
        value={optionPrefix + value}
        onValueChange={(selected) =>
          onChange(selected.slice(optionPrefix.length))
        }
        disabled={disabled}
      >
        <SelectPrimitive.Trigger
          ref={triggerRef}
          id={id}
          data-select-trigger=""
          data-density={density}
          aria-label={hideLabel ? label : undefined}
          aria-labelledby={hideLabel ? undefined : id + '-label'}
          aria-invalid={invalid}
          aria-describedby={describedBy}
        >
          <SelectPrimitive.Value lang={lang} />
          <SelectPrimitive.Icon asChild>
            <ChevronDown aria-hidden="true" />
          </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>
        <SelectPrimitive.Portal container={container}>
          <SelectPrimitive.Content
            ref={isolateModalContent}
            data-select-content=""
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
                    key={option.value}
                    value={optionPrefix + option.value}
                    textValue={option.label}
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
