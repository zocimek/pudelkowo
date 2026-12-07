import { useState } from 'react'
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
      required={args.required}
      inputMode={args.inputMode}
      autoComplete={args.autoComplete}
      label={args.label}
      value={value}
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
      onLanguageChange={(next) => {
        setLocale(next)
        args.onLanguageChange(next)
      }}
    />
  )
}
