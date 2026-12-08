export async function assertWireTests(lines, { write, error }) {
  const required = new Set(['TestRawWireMatrix', 'TestFixtureTransport'])
  let skipped = false
  let failed = false

  for await (const line of lines) {
    const { Action, Output, Test } = JSON.parse(line)
    if (Output) write(Output)
    if (Action === 'pass') required.delete(Test)
    if (Action === 'skip') skipped = true
    if (Action === 'fail') failed = true
  }

  if (required.size) {
    error(
      `Required HTTP interoperability tests did not pass: ${[...required].join(', ')}`,
    )
  }
  if (skipped) error('The HTTP interoperability suite reported a skipped test')
  if (failed) error('The HTTP interoperability suite reported a failure')
  return required.size || skipped || failed ? 1 : 0
}
