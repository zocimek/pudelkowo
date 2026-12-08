// Run from a dedicated checkout with its QA environment stopped.
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { promisify } from 'node:util'

const exec = promisify(execFile)
const descriptor = '.ai/qa/test-env.json'
const ownership = '.ai/qa/test-env-owner.json'
const readDescriptor = async () =>
  JSON.parse(await readFile(descriptor, 'utf8'))
const exists = (path) =>
  stat(path).then(
    () => true,
    (error) => {
      if (error.code === 'ENOENT') return false
      throw error
    },
  )
const up = (environment = {}, flags = []) =>
  exec('sh', ['.ai/scripts/test-env-up.sh', ...flags], {
    env: { ...process.env, ...environment },
  })
const down = () => exec('sh', ['.ai/scripts/test-env-down.sh'])
const docker = (...args) => exec('docker', args)
const ownerLabel = 'local.pudelkowo.qa-run'
const assertReleased = async (id) => {
  for (const kind of ['container', 'volume', 'network']) {
    const all = kind === 'container' ? ['--all'] : []
    const { stdout } = await docker(
      kind,
      'ls',
      ...all,
      '--quiet',
      '--filter',
      'label=' + ownerLabel + '=' + id,
    )
    assert.equal(stdout.trim(), '', kind + ' remains for ' + id)
  }
}
const checkoutResources = async (container) => {
  const checkout = container.split('-').slice(0, 3).join('-') + '-'
  const resources = await Promise.all(
    ['container', 'volume', 'network'].map(async (kind) => {
      const all = kind === 'container' ? ['--all'] : []
      const { stdout } = await docker(
        kind,
        'ls',
        ...all,
        '--filter',
        'label=' + ownerLabel,
        '--format',
        'json',
      )
      return stdout
        .split('\n')
        .filter((line) => line.includes(checkout))
        .sort()
    }),
  )
  return resources.flat()
}

assert.equal(
  await exists(ownership),
  false,
  'Run in a dedicated checkout with QA stopped.',
)
let externalRequests = 0
const external = createServer((_, response) => {
  externalRequests++
  response.end('external listener')
})
await new Promise((resolve) => external.listen(0, '127.0.0.1', resolve))
const externalUrl = 'http://127.0.0.1:' + external.address().port
const id = randomBytes(10).toString('hex')
const developerProject = 'pudelkowo-dev-check-' + id
const developerPassword = randomBytes(20).toString('hex')
const dev = (...args) =>
  exec('docker', ['compose', '--project-name', developerProject, ...args], {
    env: {
      ...process.env,
      PUDELKOWO_POSTGRES_PASSWORD: developerPassword,
      PUDELKOWO_POSTGRES_PORT: '0',
    },
  })
const query = (sql) =>
  dev(
    'exec',
    '-T',
    'postgres',
    'psql',
    '-XAt',
    '-v',
    'ON_ERROR_STOP=1',
    '-U',
    'pudelkowo',
    '-d',
    'pudelkowo',
    '-c',
    sql,
  )
const environment = {
  TEST_ENV_CACHE_TTL_SECONDS: '600',
  PUDELKOWO_QA_WEB_PORT: '0',
  PUDELKOWO_QA_API_PORT: '0',
  PUDELKOWO_QA_POSTGRES_PORT: '0',
}

try {
  const unavailable = {
    DOCKER_CONTEXT: '',
    DOCKER_HOST: 'unix:///nonexistent-pudelkowo-qa-' + id + '.sock',
  }
  await assert.rejects(
    up({ ...environment, ...unavailable }),
    /Docker is unavailable/,
  )
  assert.equal(await exists(ownership), false)
  assert.equal(
    (await exists(descriptor)) && (await readDescriptor()).status === 'running',
    false,
  )
  console.log('Missing Docker leaves no running descriptor or owner.')

  await dev('up', '--detach')
  for (let attempt = 0; ; attempt++) {
    try {
      await query(
        "CREATE TABLE qa_sentinel (value text); INSERT INTO qa_sentinel VALUES ('" +
          id +
          "');",
      )
      break
    } catch (error) {
      if (attempt === 30) throw error
      await new Promise((resolve) => setTimeout(resolve, 200))
    }
  }

  // An independent implementation can hold the native directory lock.
  const lockOwner = '.ai/qa/test-env.lock/owner.json'
  await mkdir('.ai/qa/test-env.lock')
  await writeFile(
    lockOwner,
    JSON.stringify({
      pid: process.pid,
      acquiredAt: new Date().toISOString(),
      source: process.cwd(),
    }),
  )
  const waiting = up(environment)
  const pending = Symbol('pending')
  assert.equal(
    await Promise.race([
      waiting,
      new Promise((resolve) => setTimeout(resolve, 750, pending)),
    ]),
    pending,
  )
  await rm('.ai/qa/test-env.lock', { recursive: true })
  await waiting
  await down()
  console.log('Startup waits for an independent live native lock owner.')

  // A stale lock record points at this live process with a mismatched process
  // birth time. Startup can recover it without treating the PID as its owner.
  await mkdir('.ai/qa/test-env.lock')
  await writeFile(
    '.ai/qa/test-env.lock/owner.json',
    JSON.stringify({
      pid: process.pid,
      acquiredAt: '2021-01-01T00:00:00Z',
      source: process.cwd(),
      started: 'different process',
    }),
  )

  const boots = await Promise.all([up(environment), up(environment)])
  assert.deepEqual(
    boots.map(({ stdout }) => stdout.match(/TEST_ENV_REUSED=(\d)/)[1]).sort(),
    ['0', '1'],
  )
  const running = await readDescriptor()
  const [api, postgres] = running.services
  for (const url of [running.baseUrl, api.url, postgres.url]) {
    assert.equal(
      new URL(url.replace('${TEST_POSTGRES_PASSWORD}', 'reference')).hostname,
      '127.0.0.1',
    )
  }
  for (const url of [
    running.baseUrl,
    api.url + '/livez',
    api.url + '/readyz',
  ]) {
    assert.equal((await fetch(url)).status, 200)
  }
  assert.equal((await stat(running.credentialsFile)).mode & 0o777, 0o600)
  assert.equal((await stat(ownership)).mode & 0o777, 0o600)
  const password = /^TEST_POSTGRES_PASSWORD=(.+)$/m.exec(
    await readFile(running.credentialsFile, 'utf8'),
  )[1]
  assert.equal(postgres.passwordEnv, 'TEST_POSTGRES_PASSWORD')
  assert.equal(JSON.stringify(running).includes(password), false)
  assert.equal(running.credentials.length, 0)
  assert.match((await up(environment)).stdout, /TEST_ENV_REUSED=1/)
  assert.equal((await readDescriptor()).runId, running.runId)
  console.log(
    'Concurrent and repeated startup share one healthy, password-free descriptor.',
  )

  const firstBuild = JSON.parse(
    await readFile('.ai/qa/test-env-build-cache.json', 'utf8'),
  )
  await up(environment, ['--force'])
  const rebuilt = await readDescriptor()
  assert.notEqual(rebuilt.runId, running.runId)
  assert.equal(
    JSON.parse(await readFile('.ai/qa/test-env-build-cache.json', 'utf8'))
      .builtAt,
    firstBuild.builtAt,
  )
  await assertReleased(running.runId)
  console.log('Force restart replaces its runtime and reuses a current build.')
  const updatedEnvironment = { ...environment, VITE_QA_FRESHNESS_CHECK: id }
  assert.match((await up(updatedEnvironment)).stdout, /TEST_ENV_REUSED=0/)
  const fresh = await readDescriptor()
  assert.notEqual(fresh.runId, rebuilt.runId)
  assert.notEqual(
    JSON.parse(await readFile('.ai/qa/test-env-build-cache.json', 'utf8'))
      .build,
    firstBuild.build,
  )
  await assertReleased(rebuilt.runId)
  console.log(
    'Changed application build inputs invalidate the cached build and prior runtime.',
  )

  // Process IDs in the presentation descriptor are informational. A forged
  // record pointing at a live foreign process is never used for signaling.
  fresh.app.pid = process.pid
  fresh.services[0].pid = process.pid
  await writeFile(descriptor, JSON.stringify(fresh))
  await down()
  await down()
  assert.equal((await readDescriptor()).status, 'stopped')
  await assertReleased(fresh.runId)
  assert.equal(await exists(fresh.credentialsFile), false)
  await assert.rejects(fetch(fresh.baseUrl))
  await assert.rejects(fetch(fresh.services[0].url + '/livez'))
  assert.equal(
    (await query('SELECT value FROM qa_sentinel;')).stdout.trim(),
    id,
  )
  console.log(
    'Owned teardown stops loopback services and preserves the developer sentinel and foreign PID.',
  )

  assert.match((await up(environment)).stdout, /TEST_ENV_REUSED=0/)
  const missingAsset = await readDescriptor()
  const cached = JSON.parse(
    await readFile('.ai/qa/test-env-build-cache.json', 'utf8'),
  )
  const asset = cached.artifactPaths.find(
    (path) => path.includes('/assets/') && path.endsWith('.js'),
  )
  assert.ok(asset)
  await rm(asset)
  assert.match((await up(environment)).stdout, /TEST_ENV_REUSED=0/)
  assert.equal(await exists(asset), true)
  await assertReleased(missingAsset.runId)
  console.log(
    'A missing preview asset invalidates the build cache and replaces the affected runtime.',
  )

  const crashed = await readDescriptor()
  process.kill(crashed.app.pid, 'SIGKILL')
  await down()
  await assert.rejects(fetch(crashed.services[0].url + '/livez'))
  await assert.rejects(fetch(crashed.baseUrl))
  await assertReleased(crashed.runId)
  assert.equal((await readDescriptor()).status, 'stopped')
  assert.match((await up(environment)).stdout, /TEST_ENV_REUSED=0/)
  await down()
  console.log(
    'The API exits after SIGKILL of its QA preview supervisor, and the checkout restarts safely.',
  )

  await up(environment)
  const invalid = await readDescriptor()
  invalid.baseUrl = externalUrl
  invalid.services[0].url = externalUrl
  await writeFile(descriptor, JSON.stringify(invalid))
  assert.match((await up(environment)).stdout, /TEST_ENV_REUSED=0/)
  assert.equal(externalRequests, 0)
  await assertReleased(invalid.runId)
  const damaged = await readDescriptor()
  await writeFile(descriptor, '{')
  assert.match((await up(environment)).stdout, /TEST_ENV_REUSED=0/)
  assert.equal(externalRequests, 0)
  await assertReleased(damaged.runId)
  await down()
  console.log(
    'Malformed and mismatched descriptors recover without probing the foreign listener.',
  )

  const before = await checkoutResources(postgres.container)
  assert.deepEqual(before, [])
  const collisions = [
    ['PUDELKOWO_QA_API_PORT', /QA API on port/],
    ['PUDELKOWO_QA_WEB_PORT', /QA web preview on port/],
    ['PUDELKOWO_QA_POSTGRES_PORT', /QA PostgreSQL/],
  ]
  for (const [setting, diagnostic] of collisions) {
    await assert.rejects(
      up({ ...environment, [setting]: String(external.address().port) }),
      diagnostic,
    )
    assert.equal(await exists(ownership), false)
    assert.equal((await readDescriptor()).status, 'stopped')
    assert.deepEqual(await checkoutResources(postgres.container), before)
    assert.equal(await (await fetch(externalUrl)).text(), 'external listener')
  }
  assert.equal(
    (await query('SELECT value FROM qa_sentinel;')).stdout.trim(),
    id,
  )
  console.log(
    'API, web and PostgreSQL port collisions release partial resources and preserve the foreign listener and developer sentinel.',
  )
} finally {
  try {
    await down()
  } finally {
    try {
      await dev('down', '--volumes')
    } finally {
      external.close()
    }
  }
}
