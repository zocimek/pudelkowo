import axe from 'axe-core'
import type { StoryContext } from '@storybook/react-vite'
import type { Checkpoint } from '../../.storybook/inventory'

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
  const theme = document.documentElement.dataset.theme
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
