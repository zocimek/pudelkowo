import { createInterface } from 'node:readline'
import { assertWireTests } from './assert-wire.mjs'

process.exitCode = await assertWireTests(
  createInterface({ input: process.stdin }),
  {
    write: (output) => process.stdout.write(output),
    error: (message) => console.error(message),
  },
)
