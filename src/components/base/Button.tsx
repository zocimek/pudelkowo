import type { Locale } from '../../locales'

export type ButtonProps = {
  label: string
  'aria-describedby'?: string
  type?: 'button' | 'submit'
  disabled?: boolean
  pressed?: boolean
  lang?: Locale
  variant?: 'primary' | 'secondary'
  onClick?: () => void
}

export function Button({
  label,
  'aria-describedby': describedBy,
  type = 'button',
  disabled = false,
  variant = 'primary',
  pressed,
  lang,
  onClick,
}: ButtonProps) {
  return (
    <button
      data-control="button"
      data-variant={variant}
      type={type}
      disabled={disabled}
      aria-describedby={describedBy}
      aria-pressed={pressed}
      lang={lang}
      onClick={onClick && (() => onClick())}
    >
      {label}
    </button>
  )
}
