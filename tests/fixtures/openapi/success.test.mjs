import assert from 'node:assert/strict'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { test } from 'node:test'
import { postProbe } from './client.ts'

test(
  'typed HTTP returns count states and a safe validation error',
  { timeout: 15_000 },
  async (t) => {
    const binary = process.env.PUDELKOWO_FIXTURE_BINARY
    assert.ok(
      binary,
      'Set PUDELKOWO_FIXTURE_BINARY to the compiled Go fixture test binary',
    )
    const server = spawn(binary, ['-test.v', '-test.run=^TestServeFixture$'], {
      env: {
        ...process.env,
        PUDELKOWO_FIXTURE_ADDR: '127.0.0.1:0',
        PUDELKOWO_FIXTURE_SPEC: resolve(
          'contracts/fixtures/interop/openapi.yaml',
        ),
      },
      stdio: ['pipe', 'pipe', 'inherit'],
      signal: t.signal,
    })
    const finished = once(server, 'close')
    t.after(async () => {
      server.stdin.end()
      await finished
    })
    const lines = createInterface({ input: server.stdout })
    const address = await new Promise((resolveAddress, reject) => {
      let output = ''
      lines.on('line', (line) => {
        output += line + '\n'
        const match = /Fixture listening at (127\.0\.0\.1:\d+)$/.exec(line)
        if (match) resolveAddress(match[1])
      })
      lines.once('close', () =>
        reject(
          new Error(`Fixture exited before announcing its address:\n${output}`),
        ),
      )
      server.once('error', reject)
    })

    const baseUrl = `http://${address}`
    const base = { mode: 'sample', labels: ['x'] }
    const echoed = { probe: 1, mode: 'sample', labels: ['x'] }
    for (const [body, expected] of [
      [base, { ...echoed, countState: 'absent' }],
      [
        { ...base, count: null },
        { ...echoed, countState: 'explicit-null' },
      ],
      [
        { ...base, count: 0 },
        { ...echoed, countState: 'value', countValue: 0 },
      ],
      [
        { ...base, count: 7 },
        { ...echoed, countState: 'value', countValue: 7 },
      ],
    ]) {
      const { response, data, error } = await postProbe(baseUrl, 1, body)
      assert.equal(response.status, 200, JSON.stringify(error))
      assert.equal(response.headers.get('content-type'), 'application/json')
      assert.deepEqual(data, expected)
      assert.equal(error, undefined)
    }

    const { response, data, error } = await postProbe(baseUrl, 1, {
      mode: 'sample',
      labels: [],
    })
    assert.equal(response.status, 400)
    assert.equal(
      response.headers.get('content-type'),
      'application/problem+json',
    )
    assert.equal(data, undefined)
    assert.deepEqual(error, {
      type: 'urn:pudelkowo:fixture:invalid-request',
      title: 'Invalid request',
      status: 400,
      code: 'invalid_request',
    })
  },
)
