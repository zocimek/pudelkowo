import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import type { Reporter, TestCase } from 'vitest/node'
import { inventory } from './inventory'

type Scan = { story: string; theme: string; state: string; findings: unknown[] }
type Final = { violations: unknown[]; incomplete: unknown[] }
type Report =
  | { type: 'checkpoint'; status: string; result: Scan }
  | { type: 'a11y'; status: string; result: Final }
export default class AccessibilityReporter implements Reporter {
  private executed: string[] = []
  private failures: string[] = []
  onTestCaseResult(test: TestCase) {
    const { storyId, reports = [] } = test.meta() as {
      storyId?: keyof typeof inventory
      reports?: Report[]
    }
    const theme = process.env.VITE_STORY_THEME
    try {
      assert.ok(
        storyId && Object.hasOwn(inventory, storyId),
        'Missing story metadata',
      )
      assert.equal(test.result().state, 'passed')
      this.executed.push(storyId)
      const states: string[] = []
      let finals = 0
      for (const report of reports) {
        if (report.type === 'checkpoint') {
          const { story, theme: actual, state, findings } = report.result
          console.log(story, actual, state, JSON.stringify(findings))
          assert.equal(actual, theme)
          assert.equal(story, storyId)
          assert.deepEqual(findings, [])
          assert.equal(report.status, 'passed')
          states.push(state)
        } else if (report.type === 'a11y') {
          assert.equal(report.status, 'passed')
          assert.deepEqual(report.result.violations, [])
          assert.deepEqual(report.result.incomplete, [])
          finals++
        }
      }
      assert.equal(finals, 1, 'Missing or duplicate final axe scan')
      assert.deepEqual(
        states,
        inventory[storyId],
        'Checkpoint sequence: ' +
          states.join(', ') +
          '; expected ' +
          inventory[storyId].join(', '),
      )
    } catch (error) {
      this.failures.push(
        String(storyId || test.fullName) + ' ' + theme + ' ' + String(error),
      )
    }
  }
  onTestRunEnd() {
    const { entries } = JSON.parse(
      readFileSync('storybook-static/index.json', 'utf8'),
    ) as { entries: Record<string, { id: string; type: string }> }
    const ids = Object.values(entries)
      .filter((entry) => entry.type === 'story')
      .map((entry) => entry.id)
      .sort()
    assert.ok(ids.length, 'Empty built story inventory')
    assert.deepEqual(
      Object.keys(inventory).sort(),
      ids,
      'Declared inventory differs from built index',
    )
    assert.equal(
      this.failures.length,
      0,
      'Storybook accessibility gate FAILED\n' + this.failures.join('\n'),
    )
    assert.deepEqual(
      this.executed.sort(),
      ids,
      'Executed inventory differs from built index',
    )
    const receipt = process.env.STORYBOOK_REPORT_DIR
    assert.ok(receipt, 'Missing aggregate report directory')
    writeFileSync(
      join(receipt, process.env.VITE_STORY_THEME + '.json'),
      JSON.stringify(this.executed),
    )
  }
}
