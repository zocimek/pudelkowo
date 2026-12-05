import { expect } from 'storybook/test'

const colors = {
  light: {
    canvas: [250, 247, 239],
    panel: [255, 254, 250],
    text: [35, 55, 80],
    border: [97, 112, 132],
    error: [152, 47, 56],
    focus: [150, 69, 9],
  },
  dark: {
    canvas: [20, 27, 42],
    panel: [32, 42, 58],
    text: [243, 242, 235],
    border: [168, 181, 199],
    error: [255, 161, 166],
    focus: [255, 193, 125],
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
  const theme = document.documentElement.dataset.theme
  if (theme !== 'light' && theme !== 'dark')
    throw new Error('Missing effective theme')
  const palette = colors[theme]
  const panel = getComputedStyle(input.parentElement!)
  const field = getComputedStyle(input)
  const rgb = (value: number[]) => 'rgb(' + value.join(', ') + ')'
  await expect(getComputedStyle(document.body).backgroundColor).toBe(
    rgb(palette.canvas),
  )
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
