import { execFileSync, fork, spawn } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { closeSync, createReadStream, openSync } from 'node:fs'
import {
  mkdir,
  readFile,
  readdir,
  rename,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises'
import { createServer } from 'node:http'
import { resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { DatabaseSync } from 'node:sqlite'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

import {
  canReuseTestEnvironment,
  ownsTestEnvironment,
  readTestEnvironmentSettings,
} from './test-env-config.mjs'

const root = fileURLToPath(new URL('../..', import.meta.url))
const qa = '.ai/qa'
const descriptor = qa + '/test-env.json'
const credentials = qa + '/test-env.env'
const ownership = qa + '/test-env-owner.json'
const cache = qa + '/test-env-build-cache.json'
const lock = qa + '/test-env.lock'
const lockOwner = lock + '/owner.json'
const appBinary = resolve(root, qa, 'service')
const previewDirectory = qa + '/dist'
const composeOverride = qa + '/compose.qa.json'
const ownerLabel = 'local.pudelkowo.qa-run'
const host = '127.0.0.1'
const randomId = () => randomBytes(16).toString('hex')
const digest = (value) => createHash('sha256').update(value).digest('hex')
const checkout = digest(root).slice(0, 12)
const args = process.argv.slice(2)
process.chdir(root)
process.umask(0o077)

const json = async (path) => {
  try {
    return JSON.parse(await readFile(path, 'utf8'))
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
}

async function publishedDescriptor() {
  try {
    return await json(descriptor)
  } catch (error) {
    if (error instanceof SyntaxError) return null
    throw error
  }
}

async function save(path, data) {
  const temp = path + '.tmp'
  await writeFile(temp, JSON.stringify(data, null, 2) + '\n')
  await rename(temp, path)
}

function command(
  executable,
  args,
  message = executable + ' failed',
  options = {},
) {
  try {
    return execFileSync(executable, args, {
      encoding: 'utf8',
      stdio: 'pipe',
      ...options,
    })?.trim()
  } catch {
    // Child output may contain credentials supplied through runtime configuration.
    throw new Error(message)
  }
}

const docker = (args, message) =>
  command('docker', args, message, { timeout: 15_000 })
const dockerId = () =>
  docker(
    ['info', '--format', '{{.ID}}'],
    'Docker is unavailable. Start the Docker daemon and check the active context.',
  )

function processExists(pid) {
  if (!Number.isSafeInteger(pid) || pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return error.code === 'EPERM'
  }
}

function processStarted(pid) {
  try {
    const status = execFileSync(
      'ps',
      ['-o', 'stat=', '-o', 'lstart=', '-p', String(pid)],
      { encoding: 'utf8' },
    ).trim()
    const [state, ...start] = status.split(/\s+/)
    return state.includes('Z') ? '' : start.join(' ')
  } catch {
    return null
  }
}

async function withLock(operation) {
  await mkdir(qa, { recursive: true })
  // The advisory lease serializes recovery of the interoperable directory
  // lock. The kernel releases it if the bootstrap process exits abruptly.
  const database = new DatabaseSync(lock + '.sqlite')
  const deadline = Date.now() + 300_000
  try {
    for (;;) {
      try {
        database.exec('BEGIN EXCLUSIVE')
        break
      } catch (error) {
        if (error.errcode !== 5) throw error
        if (Date.now() >= deadline)
          throw new Error('Timed out waiting for the checkout QA lock.')
        await sleep(200)
      }
    }
    for (;;) {
      try {
        await mkdir(lock)
        break
      } catch (error) {
        if (error.code !== 'EEXIST') throw error
        const owner = await json(lockOwner)
        const started = owner?.started && processStarted(owner.pid)
        if (
          owner
            ? !processExists(owner.pid) ||
              (owner.started && started !== null && owner.started !== started)
            : Date.now() - (await stat(lock)).mtimeMs > 5000
        ) {
          await rm(lock, { recursive: true })
          continue
        }
        if (Date.now() >= deadline)
          throw new Error('Timed out waiting for the checkout QA lock owner.')
        await sleep(200)
      }
    }
    try {
      await save(lockOwner, {
        pid: process.pid,
        source: root,
        acquiredAt: new Date().toISOString(),
        started: processStarted(process.pid),
      })
      return await operation()
    } finally {
      await rm(lock, { recursive: true })
    }
  } finally {
    database.close()
  }
}

async function probe(url, token, method = 'GET') {
  try {
    const result = await fetch(url, {
      method,
      signal: AbortSignal.timeout(method === 'POST' ? 65_000 : 3_000),
      redirect: 'error',
      headers: token ? { Authorization: 'Bearer ' + token } : {},
    })
    await result.body?.cancel()
    return result.ok
  } catch {
    return false
  }
}

function control(owner, method, path = '/') {
  if (
    !Number.isInteger(owner.controlPort) ||
    owner.controlPort < 1 ||
    owner.controlPort > 65535
  )
    return false
  return probe(
    'http://' + host + ':' + owner.controlPort + path,
    owner.token,
    method,
  )
}

function ownedResources(owner, kind) {
  const all = kind === 'container' ? ['--all'] : []
  return docker([
    kind,
    'ls',
    ...all,
    '-q',
    '--filter',
    'label=' + ownerLabel + '=' + owner.id,
    ...(kind === 'container' || kind === 'network' ? ['--no-trunc'] : []),
  ])
    .split('\n')
    .filter(Boolean)
}

async function dispose(owner) {
  if (!owner) return
  if (!ownsTestEnvironment(owner, checkout)) {
    throw new Error('QA ownership does not match this checkout.')
  }
  const prior = await publishedDescriptor()
  if (prior?.startedByThisRepo && prior.runId === owner.id) {
    await save(descriptor, { ...prior, status: 'stopped' })
  }
  if (
    owner.controlPort &&
    (await control(owner, 'GET')) &&
    !(await control(owner, 'POST'))
  ) {
    throw new Error('Could not stop the owned QA web and API processes.')
  }
  if (owner.guardian?.started) {
    const deadline = Date.now() + 62_000
    while (processStarted(owner.guardian.pid) === owner.guardian.started) {
      if (Date.now() >= deadline)
        throw new Error('The owned QA API supervisor is still shutting down.')
      await sleep(100)
    }
  }
  if (dockerId() !== owner.daemon)
    throw new Error(
      'Select the original Docker daemon to clean up this QA run.',
    )
  for (const [kind, flags] of [
    ['container', ['-f']],
    ['volume', []],
    ['network', []],
  ]) {
    const resources = ownedResources(owner, kind)
    if (resources.length) docker([kind, 'rm', ...flags, ...resources])
  }
  await Promise.all(
    [
      ownership,
      credentials,
      composeOverride,
      ...(!prior ? [descriptor] : []),
    ].map((path) => rm(path, { force: true })),
  )
}

async function fingerprint(paths, parameters) {
  const files = command('git', [
    'ls-files',
    '-z',
    '--cached',
    '--others',
    '--exclude-standard',
    '--',
    ...paths,
  ])
    .split('\0')
    .filter(Boolean)
  const hash = createHash('sha256').update(JSON.stringify([root, parameters]))
  for (const path of [...new Set(files)].sort()) {
    hash.update(JSON.stringify(path))
    try {
      for await (const chunk of createReadStream(path)) hash.update(chunk)
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
      hash.update(' (deleted)')
    }
    hash.update('\0')
  }
  return hash.digest('hex')
}

function exists(path, minimumSize = 1) {
  return stat(path).then(
    (entry) => entry.isFile() && entry.size >= minimumSize,
    (error) => {
      if (error.code === 'ENOENT') return false
      throw error
    },
  )
}

async function prepare(force) {
  const npmVersion = command('npm', ['--version'], 'npm is unavailable.')
  const goVersion = command(
    'go',
    ['version'],
    'Go toolchain is unavailable. Check backend/go.mod and toolchain access.',
    {
      cwd: 'backend',
    },
  )
  const install = await fingerprint(
    ['package.json', 'package-lock.json', '.npmrc', '.nvmrc'],
    [process.version, npmVersion],
  )
  const localViteEnv = (await readdir('.')).filter(
    (name) => name === '.env' || name.startsWith('.env.'),
  )
  const envFileHashes = await Promise.all(
    localViteEnv
      .sort()
      .map(async (path) => [path, digest(await readFile(path))]),
  )
  const buildEnvironment = Object.entries(process.env)
    .filter(
      ([name]) =>
        name.startsWith('VITE_') ||
        name === 'NODE_ENV' ||
        name.startsWith('GO') ||
        name.startsWith('CGO_'),
    )
    .sort(([a], [b]) => a.localeCompare(b))
  const build = await fingerprint(
    [
      'backend',
      'compose.yaml',
      'src',
      'public',
      'index.html',
      'tsconfig.json',
      'vite.config.ts',
      '.ai/scripts/test-env.mjs',
      '.ai/scripts/test-env-config.mjs',
      '.ai/scripts/test-env-up.sh',
      '.ai/scripts/test-env-down.sh',
    ],
    [install, goVersion, buildEnvironment, envFileHashes],
  )
  const prior = await json(cache)
  const installNeeded =
    force ||
    prior?.install !== install ||
    !(await exists('node_modules/.package-lock.json')) ||
    !(await exists('node_modules/vite/package.json'))
  const buildNeeded =
    installNeeded ||
    prior?.build !== build ||
    !(await exists(previewDirectory + '/index.html')) ||
    !(await exists(appBinary)) ||
    !Array.isArray(prior?.artifactPaths) ||
    !(
      await Promise.all(prior.artifactPaths.map((path) => exists(path, 0)))
    ).every(Boolean)
  return {
    fingerprint: build,
    needed: buildNeeded,
    run: async () => {
      if (installNeeded)
        command(
          'npm',
          ['ci', '--include=dev'],
          'npm ci failed. Check npm registry access and the locked dependencies.',
          { stdio: 'inherit' },
        )
      if (buildNeeded) {
        await rm(cache, { force: true })
        command(
          'npm',
          ['run', 'build', '--', '--outDir', previewDirectory],
          'The frontend build failed.',
          { stdio: 'inherit' },
        )
        command(
          'go',
          ['build', '-o', appBinary, './cmd/service'],
          'Go build failed. Check module access and service compilation.',
          {
            cwd: 'backend',
            stdio: 'inherit',
          },
        )
        const output = await readdir(previewDirectory, {
          recursive: true,
          withFileTypes: true,
        })
        const artifactPaths = output
          .filter((entry) => entry.isFile())
          .map((entry) => resolve(entry.parentPath, entry.name))
          .sort()
        await save(cache, {
          projectRoot: root,
          install,
          build,
          artifactPaths,
          builtAt: new Date().toISOString(),
        })
      }
    },
  }
}

async function listen(server, port) {
  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, host, () => {
      server.removeListener('error', reject)
      resolve(server.address().port)
    })
  })
}

// The preview supervisor owns the IPC connection, and this guardian owns
// the actual Go child. Even SIGKILL of the preview closes IPC in the kernel.
async function guardService() {
  const child = spawn(appBinary, [], { stdio: ['ignore', 'ignore', 'pipe'] })
  const alive = () =>
    child.pid && child.exitCode === null && child.signalCode === null
  const exited = new Promise((resolve) => child.once('close', resolve))
  const stop = async () => {
    if (!alive()) return
    child.kill('SIGTERM')
    const graceful = await Promise.race([
      exited.then(() => true),
      sleep(61_000, false, { ref: false }),
    ])
    if (!graceful && alive()) child.kill('SIGKILL')
  }
  process.once('disconnect', stop)
  child.once('error', () => {})
  const lines = createInterface({ input: child.stderr })
  lines.on('line', (line) => {
    if (process.connected && line.includes('"msg":"service listener ready"')) {
      process.send({ pid: child.pid }, () => {})
    }
  })
  if (!process.connected) await stop()
  await exited
  if (process.connected) process.disconnect()
}

function startService(databaseUrl, port) {
  const guardian = fork(fileURLToPath(import.meta.url), ['api'], {
    env: {
      ...process.env,
      DATABASE_URL: databaseUrl,
      HTTP_ADDR: host + ':' + port,
    },
    stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
  })
  const exited = new Promise((resolve) => {
    guardian.once('exit', resolve)
    guardian.once('error', resolve)
  })
  const listening = new Promise((resolve) => {
    guardian.once('message', ({ pid }) => resolve(pid))
    guardian.once('error', () => resolve(null))
    void exited.then(() => resolve(null))
  })
  return { guardian, exited, listening }
}

async function waitReady(run) {
  for (let attempt = 0; attempt < 30; attempt++) {
    if (!run.childAlive()) break
    if (await probe(run.apiUrl + '/readyz')) return
    await sleep(500)
  }
  throw new Error(
    'The QA API did not become ready with the QA PostgreSQL database.',
  )
}

async function start(owner, config) {
  let api
  let web
  let closed
  const childAlive = () => api?.guardian.connected === true
  const shutdown = () =>
    (closed ??= (async () => {
      if (api) {
        if (childAlive()) api.guardian.disconnect()
        await api.exited
      }
      if (web) await web.close()
    })())
  const server = createServer(async (request, response) => {
    if (request.headers.authorization !== 'Bearer ' + owner.token) {
      response.writeHead(404).end()
      return
    }
    if (request.method === 'POST') {
      await shutdown()
      response.writeHead(200).end()
      server.close()
      return
    }
    const healthy = childAlive() && web?.httpServer.listening
    response.writeHead(request.url === '/healthy' && !healthy ? 503 : 200).end()
  })
  try {
    owner.controlPort = await listen(server, 0)
    await save(ownership, owner)
    const labels = { [ownerLabel]: owner.id }
    await save(composeOverride, {
      services: { postgres: { labels } },
      volumes: { 'postgres-data': { labels } },
      networks: { default: { labels } },
    })
    const password = randomId()
    const pgEnvironment = {
      ...process.env,
      PUDELKOWO_POSTGRES_PASSWORD: password,
      PUDELKOWO_POSTGRES_PORT: String(config.postgres),
    }
    const compose = [
      'compose',
      '-f',
      'compose.yaml',
      '-f',
      composeOverride,
      '--project-name',
      owner.project,
    ]
    command(
      'docker',
      [...compose, 'up', '--detach'],
      'Could not start QA PostgreSQL. Check Docker image access and its loopback port.',
      {
        env: pgEnvironment,
      },
    )
    const postgresAddress = command(
      'docker',
      [...compose, 'port', 'postgres', '5432'],
      'Could not resolve the QA PostgreSQL address.',
      {
        env: pgEnvironment,
      },
    )
    const postgresPort = Number(
      /^127\.0\.0\.1:(\d+)$/.exec(postgresAddress)?.[1],
    )
    if (!postgresPort)
      throw new Error('QA PostgreSQL is missing an IPv4 loopback port.')
    const databaseUrl =
      'postgresql://pudelkowo:' +
      password +
      '@' +
      postgresAddress +
      '/pudelkowo?sslmode=disable'
    await writeFile(
      credentials,
      'TEST_POSTGRES_PASSWORD=' +
        password +
        '\nDATABASE_URL=' +
        databaseUrl +
        '\n',
    )

    const reservation = createServer()
    const apiPort = config.api || (await listen(reservation, 0))
    if (reservation.listening)
      await new Promise((resolve) => reservation.close(resolve))
    api = startService(databaseUrl, apiPort)
    owner.guardian = {
      pid: api.guardian.pid,
      started: processStarted(api.guardian.pid),
    }
    await save(ownership, owner)
    const apiPid = await Promise.race([
      api.listening,
      sleep(10_000, null, { ref: false }),
    ])
    if (!apiPid) {
      throw new Error(
        'Could not start the QA API on port ' +
          apiPort +
          '. Check its loopback port and backend settings.',
      )
    }
    const apiUrl = 'http://' + host + ':' + apiPort
    await waitReady({ apiUrl, childAlive })

    const { preview } = await import('vite')
    try {
      web = await preview({
        build: { outDir: previewDirectory },
        preview: { host, port: config.web, strictPort: true, open: false },
      })
    } catch {
      throw new Error(
        'Could not start the QA web preview on port ' +
          config.web +
          '. Check its loopback port and Vite configuration.',
      )
    }
    const webPort = web.httpServer.address().port
    const baseUrl = 'http://' + host + ':' + webPort
    if (!(await probe(baseUrl + '/')))
      throw new Error('The QA web preview did not become ready.')
    const browserCommand = './node_modules/.bin/agent-browser'
    const browserVersion = command(
      browserCommand,
      ['--version'],
      'The agent-browser CLI is unavailable after npm ci.',
    )
    const postgresUrl =
      'postgresql://pudelkowo:${TEST_POSTGRES_PASSWORD}@' +
      postgresAddress +
      '/pudelkowo?sslmode=disable'
    return {
      version: 1,
      runId: owner.id,
      status: 'running',
      mode: 'discovered',
      startedByThisRepo: true,
      baseUrl,
      startScript: '.ai/scripts/test-env-up.sh',
      stopScript: '.ai/scripts/test-env-down.sh',
      app: {
        startCommand: 'vite preview',
        port: webPort,
        healthPath: '/',
        pid: process.pid,
      },
      services: [
        {
          type: 'api',
          url: apiUrl,
          healthPath: '/readyz',
          pid: apiPid,
          host,
          port: apiPort,
        },
        {
          type: 'postgres',
          host,
          port: postgresPort,
          container: owner.project + '-postgres-1',
          url: postgresUrl,
          env: { DATABASE_URL: postgresUrl },
          passwordEnv: 'TEST_POSTGRES_PASSWORD',
        },
      ],
      credentials: [],
      credentialsFile: credentials,
      browser: {
        provider: 'agent-browser',
        installed: true,
        command: browserCommand,
        version: browserVersion,
        descriptor: '.ai/browsers/agent-browser.md',
        notes:
          'CLI verified. Browser launch follows the browser provider and platform approval.',
      },
      testRunner: { name: 'playwright', config: 'playwright.config.ts' },
      platform: process.platform,
      startedAt: new Date().toISOString(),
      notes:
        'Loopback Vite production preview and Go API. PostgreSQL credentials are disposable. Use test-env-down.sh to stop.',
    }
  } catch (error) {
    await shutdown()
    server.close()
    throw error
  }
}

function report(env, reused) {
  for (const [key, value] of Object.entries({
    TEST_ENV_STATUS: env.status,
    TEST_ENV_BASE_URL: env.baseUrl,
    TEST_ENV_DESCRIPTOR: descriptor,
    TEST_ENV_REUSED: Number(reused),
    BROWSER_PROVIDER: env.browser.provider,
    BROWSER_INSTALLED: Number(env.browser.installed),
  }))
    console.log(key + '=' + value)
}

async function up() {
  const config = readTestEnvironmentSettings(process.env)
  const daemon = dockerId()
  docker(['compose', 'version'], 'Docker Compose v2 is unavailable.')
  const build = await prepare(args.includes('--force-rebuild'))
  const priorOwner = await json(ownership)
  const priorEnv = await publishedDescriptor()
  if (
    canReuseTestEnvironment(priorOwner, priorEnv, {
      force: build.needed || args.includes('--force'),
      checkout,
      daemon,
      build: build.fingerprint,
      settings: JSON.stringify(config),
      now: Date.now(),
      ttl: config.ttl,
    }) &&
    (await control(priorOwner, 'GET', '/healthy')) &&
    (await probe(priorEnv.baseUrl + '/')) &&
    (await probe(priorEnv.services[0].url + '/readyz'))
  ) {
    return { env: priorEnv, reused: true }
  }
  await dispose(priorOwner)
  await build.run()
  const id = randomId()
  const owner = {
    id,
    daemon,
    checkout,
    token: randomId(),
    build: build.fingerprint,
    settings: JSON.stringify(config),
    project: 'pudelkowo-qa-' + checkout + '-' + id,
  }
  try {
    const env = await start(owner, config)
    owner.endpoints = {
      web: env.app.port,
      api: env.services[0].port,
      postgres: env.services[1].port,
    }
    await save(ownership, owner)
    await save(descriptor, env)
    const stopFromSignal = () => {
      void withLock(async () => {
        if ((await json(ownership))?.id === owner.id) await dispose(owner)
      }).catch((error) => console.error(error.message))
    }
    process.once('SIGINT', stopFromSignal)
    process.once('SIGTERM', stopFromSignal)
    return { env, reused: false }
  } catch (error) {
    await dispose(await json(ownership))
    throw error
  }
}

try {
  const [action, ...flags] = args
  if (action === 'api' && process.send) {
    await guardService()
  } else if (
    action === 'down' ||
    (action === 'up' &&
      flags.length === 1 &&
      ['--down', '--stop'].includes(flags[0]))
  ) {
    await withLock(async () => dispose(await json(ownership)))
    console.log('TEST_ENV_STATUS=stopped')
  } else if (
    action !== 'up' ||
    flags.some((flag) => !['--force', '--force-rebuild'].includes(flag))
  ) {
    throw new Error(
      'Usage: test-env-up.sh [--force] [--force-rebuild] or test-env-down.sh',
    )
  } else if (process.send) {
    const result = await withLock(up)
    if (process.connected) process.send(result, () => process.disconnect())
  } else {
    await mkdir(qa, { recursive: true })
    const logPath = qa + '/test-env.log'
    const log = openSync(logPath, 'a', 0o600)
    let worker
    try {
      worker = fork(fileURLToPath(import.meta.url), args, {
        detached: true,
        stdio: ['ignore', log, log, 'ipc'],
      })
    } finally {
      closeSync(log)
    }
    const result = await new Promise((resolve, reject) => {
      worker.once('message', resolve)
      worker.once('error', reject)
      worker.once('exit', () =>
        reject(
          new Error('The QA startup worker exited before reporting a result.'),
        ),
      )
    })
    worker.unref()
    worker.channel?.unref()
    if (result.error)
      throw new Error(result.error + ' See ' + logPath + ' for build output.')
    report(result.env, result.reused)
  }
} catch (error) {
  if (process.connected)
    process.send({ error: error.message }, () => process.disconnect())
  else console.error(error.message)
  process.exitCode = 1
}
