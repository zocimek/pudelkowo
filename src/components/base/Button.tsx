import type { ReactNode } from 'react'
import type { Locale } from '../../locales'

export type ButtonProps = {
  label: string
  'aria-describedby'?: string
  type?: 'button' | 'submit'
  disabled?: boolean
  pressed?: boolean
  lang?: Locale
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive'
  density?: 'standard' | 'compact'
  icon?: ReactNode
  iconOnly?: boolean
  onClick?: () => void
}

export function Button({
  label,
  'aria-describedby': describedBy,
  type = 'button',
  disabled = false,
  variant = 'primary',
  density,
  pressed,
  icon,
  iconOnly,
  lang,
  onClick,
}: ButtonProps) {
  return (
    <button
      data-control="button"
      data-variant={variant}
      data-density={density}
      type={type}
      disabled={disabled}
      aria-describedby={describedBy}
      aria-pressed={pressed}
      aria-label={iconOnly ? label : undefined}
      title={iconOnly ? label : undefined}
      data-icon-only={iconOnly || undefined}
      lang={lang}
      onClick={onClick && (() => onClick())}
    >
      {icon && (
        <span data-button-icon="" aria-hidden="true">
          {icon}
        </span>
      )}
      {!iconOnly && label}
    </button>
  )
}
