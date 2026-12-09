import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { Button } from '../../src/components/base/Button'
import { RowFields } from './lab'
import {
  TextField,
  type TextFieldProps,
} from '../../src/components/base/TextField'
import { Select, type SelectProps } from '../../src/components/base/Select'
import { Header, type HeaderProps } from '../../src/components/Header'
import { designCopy } from '../../src/locales/design'
import type { Locale } from '../../src/locales'

export function FieldExample({
  args,
  locale,
}: {
  args: TextFieldProps
  locale: Locale
}) {
  const [value, setValue] = useState(args.value)
  const [edited, setEdited] = useState(false)
  const copy = designCopy[locale]
  return (
    <TextField
      type={args.type}
      density={args.density}
      sizing={args.sizing}
      required={args.required}
      inputMode={args.inputMode}
      autoComplete={args.autoComplete}
      label={args.label}
      value={value}
      hint={args.hint}
      error={
        edited && (!args.type || args.type === 'text')
          ? /^-?\d+$/.test(value)
            ? undefined
            : copy.invalid
          : args.error
      }
      onChange={(next) => {
        setValue(next)
        setEdited(true)
        args.onChange(next)
      }}
    />
  )
}
export function SelectExample({ args }: { args: SelectProps }) {
  const [value, setValue] = useState(args.value)
  return (
    <Select
      label={args.label}
      focusAfterSelect={args.focusAfterSelect}
      options={args.options}
      density={args.density}
      hideLabel={args.hideLabel}
      disabled={args.disabled}
      invalid={args.invalid}
      aria-describedby={args['aria-describedby']}
      lang={args.lang}
      value={value}
      onChange={(next) => {
        setValue(next)
        args.onChange(next)
      }}
    />
  )
}
export function HeaderExample({ args }: { args: HeaderProps }) {
  const [locale, setLocale] = useState(args.locale)
  return (
    <Header
      page={args.page}
      publicNavigation={args.publicNavigation}
      links={args.links}
      profileLabel={args.profileLabel}
      appearanceControl={args.appearanceControl}
      locale={locale}
      languagePending={args.languagePending}
      onLanguageChange={(next, interactive) => {
        if (!args.languagePending) setLocale(next)
        args.onLanguageChange(next, interactive)
      }}
    />
  )
}

export function ControlAnatomy({ locale }: { locale: Locale }) {
  const copy = designCopy[locale]
  return (
    <div data-control-anatomy="">
      {(['standard', 'compact'] as const).map((density) => (
        <DensityExample key={density} locale={locale} density={density} />
      ))}
      <fieldset data-assembly-editor="">
        <legend>{copy.instruction}</legend>
        <div data-row-sentence="">
          <RowFields locale={locale} initial="add" />
        </div>
      </fieldset>
    </div>
  )
}

function DensityExample({
  locale,
  density,
}: {
  locale: Locale
  density: 'standard' | 'compact'
}) {
  const copy = designCopy[locale]
  const [box, setBox] = useState('B')
  const [input, setInput] = useState('-12')
  return (
    <fieldset data-assembly-editor={density === 'compact' ? '' : undefined}>
      <legend>{copy[density]}</legend>
      <div>
        <Select
          label={copy.box}
          value={box}
          onChange={setBox}
          density={density}
          options={['A', 'B', 'C', 'D'].map((value) => ({
            value,
            label: copy.box + ' ' + value,
            displayLabel: value,
            searchText: value,
          }))}
        />
        <TextField
          label={copy.input}
          value={input}
          onChange={setInput}
          sizing="content"
          density={density}
        />
        <Button
          label={copy.reset}
          variant="outline"
          icon={<RotateCcw />}
          density={density}
          onClick={() => {
            setInput('-12')
            setBox('B')
          }}
        />
      </div>
    </fieldset>
  )
}
