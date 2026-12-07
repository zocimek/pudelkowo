import axe from 'axe-core'
import { expectedTestTheme } from './testTheme'
import type { StoryContext } from '@storybook/react-vite'
import type { Checkpoint, Theme } from '../../.storybook/inventory'

const canvasColors: Record<Theme, string> = {
  light: 'rgb(244, 246, 251)',
  dark: 'rgb(23, 27, 40)',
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
  const theme = getComputedStyle(doc.documentElement).colorScheme
  const expectedTheme: unknown = expectedTestTheme() ?? theme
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
