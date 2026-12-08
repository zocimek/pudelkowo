import { createInterface } from 'node:readline'

const required = new Set(['TestRawWireMatrix', 'TestFixtureTransport'])
let failed = false

for await (const line of createInterface({ input: process.stdin })) {
  const { Action, Output, Test } = JSON.parse(line)
  if (Output) process.stdout.write(Output)
  if (Action === 'pass') required.delete(Test)
  if (Action === 'skip') failed = true
}

if (required.size) {
  console.error(
    `Required HTTP interoperability tests did not pass: ${[...required].join(', ')}`,
  )
}
if (failed)
  console.error('The HTTP interoperability suite reported a skipped test')
if (required.size || failed) process.exitCode = 1
