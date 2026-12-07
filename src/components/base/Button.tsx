import type { Locale } from '../../locales'

export type ButtonProps = {
  label: string
  type?: 'button' | 'submit'
  disabled?: boolean
  pressed?: boolean
  lang?: Locale
  onClick: () => void
}

export function Button({
  label,
  type = 'button',
  disabled = false,
  pressed,
  lang,
  onClick,
}: ButtonProps) {
  return (
    <button
      data-control="button"
      type={type}
      disabled={disabled}
      aria-pressed={pressed}
      lang={lang}
      onClick={() => onClick()}
    >
      {label}
    </button>
  )
}
