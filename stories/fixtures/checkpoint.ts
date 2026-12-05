import axe from 'axe-core'
import type { StoryContext } from '@storybook/react-vite'
import type { Checkpoint, Theme } from '../../.storybook/inventory'

declare const __EXPECTED_STORY_THEME__: Theme

const canvasColors: Record<Theme, string> = {
  light: 'rgb(250, 247, 239)',
  dark: 'rgb(20, 27, 42)',
}

export async function scan(
  {
    canvasElement,
    reporting,
    id,
  }: Pick<StoryContext, 'canvasElement' | 'reporting' | 'id'>,
  state: Checkpoint,
) {
  await document.fonts.ready
  await new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  )
  const doc = canvasElement.ownerDocument
  const theme = doc.documentElement.dataset.theme
  if (
    import.meta.env.VITEST &&
    typeof __EXPECTED_STORY_THEME__ === 'undefined'
  ) {
    throw new Error(`${id} ${state}: missing required Vitest theme`)
  }
  const expectedTheme: unknown = import.meta.env.VITEST
    ? __EXPECTED_STORY_THEME__
    : theme
  if (
    (expectedTheme !== 'light' && expectedTheme !== 'dark') ||
    theme !== expectedTheme
  ) {
    throw new Error(
      `${id} ${state}: expected theme ${expectedTheme}, received ${theme}`,
    )
  }
  const expectedColor = canvasColors[expectedTheme]
  const actualColor = getComputedStyle(doc.body).backgroundColor
  if (actualColor !== expectedColor) {
    throw new Error(
      `${id} ${theme} ${state}: expected canvas ${expectedColor}, rendered ${actualColor}`,
    )
  }
  const result = await axe.run(canvasElement, {
    rules: { 'color-contrast': { enabled: true } },
  })
  const findings = [...result.violations, ...result.incomplete].map((rule) => ({
    rule: rule.id,
    nodes: rule.nodes.map((node) => node.target),
  }))
  reporting.addReport({
    type: 'checkpoint',
    version: 1,
    status: findings.length ? 'failed' : 'passed',
    result: { story: id, theme, state, findings },
  })
  if (findings.length)
    throw new Error(JSON.stringify({ story: id, theme, state, findings }))
}
