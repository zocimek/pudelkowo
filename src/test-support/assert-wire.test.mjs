import { expect, test } from 'vitest'
import { assertWireTests } from '../../tools/openapi/assert-wire.mjs'

const rawPass = { Action: 'pass', Test: 'TestRawWireMatrix' }
const transportPass = { Action: 'pass', Test: 'TestFixtureTransport' }

test.each([
  {
    name: 'streams output and accepts both required passes',
    events: [
      { Action: 'output', Output: 'wire trace\n' },
      rawPass,
      transportPass,
      { Action: 'pass' },
    ],
    expectedOutput: ['wire trace\n'],
    expectedErrors: [],
    expectedStatus: 0,
  },
  {
    name: 'rejects a missing required test',
    events: [transportPass, { Action: 'pass', Test: 'TestOther' }],
    expectedOutput: [],
    expectedErrors: [
      'Required HTTP interoperability tests did not pass: TestRawWireMatrix',
    ],
    expectedStatus: 1,
  },
  {
    name: 'rejects a required skip',
    events: [rawPass, { Action: 'skip', Test: 'TestFixtureTransport' }],
    expectedOutput: [],
    expectedErrors: [
      'Required HTTP interoperability tests did not pass: TestFixtureTransport',
      'The HTTP interoperability suite reported a skipped test',
    ],
    expectedStatus: 1,
  },
  {
    name: 'rejects a nested skip even if both required tests pass',
    events: [
      { Action: 'skip', Test: 'TestRawWireMatrix/subtest' },
      rawPass,
      transportPass,
    ],
    expectedOutput: [],
    expectedErrors: ['The HTTP interoperability suite reported a skipped test'],
    expectedStatus: 1,
  },
  {
    name: 'rejects a failure even after both required tests pass',
    events: [rawPass, transportPass, { Action: 'fail' }],
    expectedOutput: [],
    expectedErrors: ['The HTTP interoperability suite reported a failure'],
    expectedStatus: 1,
  },
  {
    name: 'rejects a required test failure',
    events: [rawPass, { Action: 'fail', Test: 'TestFixtureTransport' }],
    expectedOutput: [],
    expectedErrors: [
      'Required HTTP interoperability tests did not pass: TestFixtureTransport',
      'The HTTP interoperability suite reported a failure',
    ],
    expectedStatus: 1,
  },
])(
  '$name',
  async ({ events, expectedOutput, expectedErrors, expectedStatus }) => {
    const output = []
    const errors = []
    const status = await assertWireTests(
      events.map((event) => JSON.stringify(event)),
      {
        write: (line) => output.push(line),
        error: (line) => errors.push(line),
      },
    )
    expect(output).toEqual(expectedOutput)
    expect(errors).toEqual(expectedErrors)
    expect(status).toBe(expectedStatus)
  },
)
