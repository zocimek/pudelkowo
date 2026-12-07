import { expect } from 'storybook/test'

const colors = {
  light: {
    panel: [255, 255, 255],
    text: [29, 35, 58],
    border: [97, 112, 132],
    error: [152, 47, 56],
    focus: [81, 68, 185],
  },
  dark: {
    panel: [33, 39, 56],
    text: [239, 242, 252],
    border: [168, 181, 199],
    error: [255, 161, 166],
    focus: [184, 173, 255],
  },
}
function luminance(rgb: number[]) {
  const [r, g, b] = rgb.map((channel) => {
    const s = channel / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return r! * 0.2126 + g! * 0.7152 + b! * 0.0722
}
export async function verifyAppearance(input: HTMLElement, error: HTMLElement) {
  const theme = getComputedStyle(document.documentElement).colorScheme
  if (theme !== 'light' && theme !== 'dark')
    throw new Error('Missing effective theme')
  const palette = colors[theme]
  const panel = getComputedStyle(input.parentElement!)
  const field = getComputedStyle(input)
  const rgb = (value: number[]) => 'rgb(' + value.join(', ') + ')'
  await expect(panel.backgroundColor).toBe(rgb(palette.panel))
  await expect(field.backgroundColor).toBe(rgb(palette.panel))
  await expect(field.color).toBe(rgb(palette.text))
  await expect(field.borderTopColor).toBe(rgb(palette.border))
  await expect(field.outlineColor).toBe(rgb(palette.focus))
  await expect(field.outlineWidth).toBe('3px')
  await expect(field.outlineOffset).toBe('3px')
  await expect(getComputedStyle(error).color).toBe(rgb(palette.error))
  for (const [role, min] of [
    ['text', 4.5],
    ['error', 4.5],
    ['border', 3],
    ['focus', 3],
  ] as const) {
    const a = luminance(palette[role]),
      b = luminance(palette.panel)
    await expect(
      (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
    ).toBeGreaterThanOrEqual(min)
  }
  const rect = input.getBoundingClientRect()
  await expect(Math.min(rect.width, rect.height)).toBeGreaterThanOrEqual(48)
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (import.meta.env.VITE_STORY_THEME) await expect(reduceMotion).toBe(true)
  if (reduceMotion) {
    await expect(field.transitionDuration).toBe('0s')
    await expect(field.animationDuration).toBe('0s')
  }
}
