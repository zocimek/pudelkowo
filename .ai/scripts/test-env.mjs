import { execFileSync, fork, spawn } from 'node:child_process'
import { createHash, randomBytes, X509Certificate } from 'node:crypto'
import { closeSync, createReadStream, openSync } from 'node:fs'
import {
  cp,
  mkdir,
  readFile,
  readdir,
  rename,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises'
import { createServer } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { DatabaseSync } from 'node:sqlite'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'

import {
  canReuseTestEnvironment,
  fingerprintFileList,
  isStaleCheckoutLock,
  matchesTestEnvironment,
  ownsTestEnvironment,
  readLockWaitSeconds,
  readTestAccountSettings,
  readTestEnvironmentAction,
  readUpOptions,
  readTestEnvironmentSettings,
} from './test-env-config.mjs'

import {
  initializeLocalPostgres,
  localDatabaseUrl,
  migrateLocalPostgres,
  runtimeLogin,
  serviceEnvironment,
} from './local-postgres.mjs'

const root = fileURLToPath(new URL('../..', import.meta.url))
const qa = '.ai/qa'
const descriptor = qa + '/test-env.json'
const credentials = qa + '/test-env.env'
const tlsDirectory = qa + '/test-env-tls'
const tlsCertificate = tlsDirectory + '/cert.pem'
const tlsKey = tlsDirectory + '/key.pem'
const mailDirectory = qa + '/test-mail'
const ownership = qa + '/test-env-owner.json'
const ownershipBackup = qa + '/test-env-owner.backup.json'
const cache = qa + '/test-env-build-cache.json'
const lock = qa + '/test-env.lock'
const lockOwner = lock + '/owner.json'
const appBinary = resolve(root, qa, 'service')
const migrateBinary = resolve(root, qa, 'migrate')
const previewDirectory = qa + '/dist'
const frontend = qa + '/frontend'
const frontendFiles = [
  'src',
  'tests',
  'stories',
  '.storybook',
  'public',
  'index.html',
  'tsconfig.json',
  'package.json',
  'package-lock.json',
  '.npmrc',
  '.nvmrc',
]
const composeOverride = qa + '/compose.qa.json'
const ownerLabel = 'local.pudelkowo.qa-run'
const host = '127.0.0.1'
const accessProxyPattern = '^/api/v1/(?:access|family-access)(?:[/?]|$)'
const accessPath = new RegExp(accessProxyPattern)
// Go settings cap the shutdown budget at one minute.
const serviceDrainLimit = 60_000
const processExitLimit = serviceDrainLimit + 1_000
const stopRequestLimit = processExitLimit + 4_000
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

async function readOwnership() {
  let foundRecord = false
  for (const path of [ownership, ownershipBackup]) {
    try {
      const owner = JSON.parse(await readFile(path, 'utf8'))
      foundRecord = true
      if (ownsTestEnvironment(owner, checkout)) return owner
    } catch (error) {
      if (error.code === 'ENOENT') continue
      if (!(error instanceof SyntaxError)) throw error
      foundRecord = true
    }
  }
  if (foundRecord) {
    throw new Error(
      'QA ownership records are unreadable or foreign. Inspect ' +
        ownership +
        ' and ' +
        ownershipBackup +
        ' alongside Docker resources labelled ' +
        ownerLabel +
        '=<run-id>. Restore a matching ownership record before retrying teardown.',
    )
  }
  return null
}

async function saveOwnership(owner) {
  await save(ownershipBackup, owner)
  await save(ownership, owner)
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
  const deadline = Date.now() + readLockWaitSeconds(process.env) * 1000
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
        const owner = await json(lockOwner).catch((error) => {
          if (error instanceof SyntaxError) return null
          throw error
        })
        const source =
          typeof owner?.source === 'string' ? resolve(owner.source) : null
        const localOwner = owner && { ...owner, source }
        const alive = processExists(owner?.pid)
        const started = owner?.started ? processStarted(owner.pid) : null
        if (isStaleCheckoutLock(localOwner, resolve(root), alive, started)) {
          // Other instances of this implementation cannot claim or reclaim
          // this directory while the SQLite lease is held. Independent
          // owners always manage their own locks.
          await rm(lock, { recursive: true })
          continue
        }
        if (Date.now() >= deadline) {
          if (!owner) {
            throw new Error(
              'QA lock has no usable owner record at ' +
                lockOwner +
                '. Confirm all QA startup and stop commands in this checkout have exited. Inspect any leftover files and remove them only after verifying no other caller owns the lock. Use rmdir ' +
                lock +
                ' to clear the empty directory and retry.',
            )
          }
          throw new Error(
            'Timed out waiting for the checkout QA lock owner. Verify the owner of .ai/qa/test-env.lock before clearing it.',
          )
        }
        await sleep(200)
      }
    }
    try {
      await save(lockOwner, {
        pid: process.pid,
        lease: 'pudelkowo-sqlite',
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
      signal: AbortSignal.timeout(method === 'POST' ? stopRequestLimit : 3_000),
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
  if (dockerId() !== owner.daemon)
    throw new Error(
      'Select the original Docker daemon to clean up this QA run.',
    )
  const prior = await publishedDescriptor()
  if (
    owner.controlPort &&
    (await control(owner, 'GET')) &&
    !(await control(owner, 'POST'))
  ) {
    throw new Error('Could not stop the owned QA web and API processes.')
  }
  const apiProcess = owner.apiProcess ?? owner.guardian
  if (apiProcess?.started) {
    const deadline = Date.now() + stopRequestLimit
    while (processStarted(apiProcess.pid) === apiProcess.started) {
      if (Date.now() >= deadline)
        throw new Error('The owned QA API is still shutting down.')
      await sleep(100)
    }
  }
  for (const [kind, flags] of [
    ['container', ['-f']],
    ['volume', []],
    ['network', []],
  ]) {
    const resources = ownedResources(owner, kind)
    if (resources.length) docker([kind, 'rm', ...flags, ...resources])
  }
  if (owner.accounts) await rm(tlsDirectory, { recursive: true, force: true })
  if (prior?.startedByThisRepo && prior.runId === owner.id) {
    await save(descriptor, { ...prior, status: 'stopped' })
  }
  await Promise.all(
    [
      ownership,
      ownershipBackup,
      credentials,
      composeOverride,
      ...(!prior ? [descriptor] : []),
    ].map((path) => rm(path, { force: true })),
  )
}

async function fingerprint(paths, parameters) {
  const files = fingerprintFileList(
    command('git', [
      'ls-files',
      '-z',
      '--cached',
      '--others',
      '--exclude-standard',
      '--',
      ...paths,
    ]),
  )
  const hash = createHash('sha256').update(JSON.stringify([root, parameters]))
  for (const path of files) {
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

async function prepare(config, force) {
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
  const rootEntries = await readdir('.')
  const localViteEnv = rootEntries.filter(
    (name) => name === '.env' || name.startsWith('.env.'),
  )
  const configFiles = rootEntries.filter((name) => name.endsWith('.config.ts'))
  const envFileHashes = await Promise.all(
    localViteEnv
      .sort()
      .map(async (path) => [path, digest(await readFile(path))]),
  )
  const buildEnvironment = Object.entries(process.env)
    .filter(
      ([name]) =>
        (name.startsWith('VITE_') &&
          name !== 'VITE_INDIVIDUAL_ACCESS' &&
          name !== 'VITE_FAMILY_ACCESS') ||
        name === 'NODE_ENV' ||
        name.startsWith('GO') ||
        name.startsWith('CGO_'),
    )
    .sort(([a], [b]) => a.localeCompare(b))
  const build = await fingerprint(
    [
      'backend',
      'compose.yaml',
      ...frontendFiles,
      ...configFiles,
      '.ai/scripts/test-env.mjs',
      '.ai/scripts/local-postgres.mjs',
      '.ai/scripts/test-env-config.mjs',
      '.ai/scripts/test-env-up.sh',
      '.ai/scripts/test-env-down.sh',
    ],
    [
      install,
      goVersion,
      buildEnvironment,
      envFileHashes,
      config.accounts,
      config.familyAccess,
    ],
  )
  const prior = await json(cache)
  const installNeeded =
    force ||
    prior?.install !== install ||
    !(await exists(frontend + '/node_modules/.package-lock.json')) ||
    !(await exists(frontend + '/node_modules/vite/package.json'))
  const buildNeeded =
    installNeeded ||
    prior?.build !== build ||
    !(await exists(previewDirectory + '/index.html')) ||
    !(await exists(appBinary)) ||
    !(await exists(migrateBinary)) ||
    !Array.isArray(prior?.artifactPaths) ||
    !(
      await Promise.all(prior.artifactPaths.map((path) => exists(path, 0)))
    ).every(Boolean)
  return {
    fingerprint: build,
    needed: buildNeeded,
    run: async () => {
      if (!buildNeeded) return
      // Keep a known-good install stamp through build failures. An install
      // attempt invalidates the stamp before npm can replace node_modules.
      if (installNeeded) await rm(cache, { force: true })
      else await save(cache, { install })
      await mkdir(frontend, { recursive: true })
      const checkoutSources = [
        ...frontendFiles,
        ...configFiles,
        ...localViteEnv,
      ]
      const oldEnvironmentFiles = (await readdir(frontend)).filter(
        (name) => name === '.env' || name.startsWith('.env.'),
      )
      // Refresh only the isolated source copy. A developer server can continue
      // using its checkout and node_modules throughout QA preparation.
      for (const path of new Set([
        ...checkoutSources,
        ...oldEnvironmentFiles,
      ])) {
        await rm(resolve(frontend, path), { recursive: true, force: true })
        if (rootEntries.includes(path))
          await cp(path, resolve(frontend, path), { recursive: true })
      }
      if (installNeeded) {
        // npm keeps its diagnostic logs locally. Keep registry output out of
        // the launcher log without buffering it in the parent process.
        command(
          'npm',
          ['ci', '--include=dev'],
          'npm ci failed. Check npm registry access and the locked dependencies. See _logs in the local npm cache shown by npm config get cache.',
          { cwd: frontend, stdio: 'ignore' },
        )
        await save(cache, { install })
      }
      command(
        'npm',
        [
          'run',
          'build',
          '--',
          '--outDir',
          resolve(previewDirectory),
          '--emptyOutDir',
        ],
        'The frontend build failed.',
        {
          cwd: frontend,
          env: {
            ...process.env,
            VITE_INDIVIDUAL_ACCESS: String(config.accounts),
            VITE_FAMILY_ACCESS: String(config.familyAccess),
          },
          stdio: 'inherit',
        },
      )
      command(
        'go',
        ['mod', 'download'],
        'Go module download failed. Check module proxy access and backend/go.mod.',
        { cwd: 'backend' },
      )
      command(
        'go',
        ['build', '-o', appBinary, './cmd/service'],
        'Go build failed. Check module access and service compilation.',
        { cwd: 'backend', stdio: 'inherit' },
      )
      command(
        'go',
        ['build', '-o', migrateBinary, './cmd/migrate'],
        'Go build failed. Check module access and migration operator compilation.',
        { cwd: 'backend', stdio: 'inherit' },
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

function startService(databaseUrl, config, accountsOrigin) {
  const environment = {
    ...serviceEnvironment(databaseUrl),
    HTTP_ADDR: host + ':' + config.api,
    PUDELKOWO_QA_LIFELINE: '1',
    PUDELKOWO_QA_ACCOUNTS: accountsOrigin ? '1' : '0',
    PUDELKOWO_QA_ORIGIN: accountsOrigin ?? '',
    PUDELKOWO_QA_FAMILY_ENROLLMENT: config.familyEnrollment,
    PUDELKOWO_QA_CHECKOUT: root,
  }
  // Never inherit an operator's shell value; only the launcher flag may set it.
  delete environment.PUDELKOWO_QA_SESSION_IDLE_SECONDS
  if (config.sessionIdle) {
    environment.PUDELKOWO_QA_SESSION_IDLE_SECONDS = String(config.sessionIdle)
  }
  const child = spawn(appBinary, [], {
    env: environment,
    stdio: ['pipe', 'ignore', 'pipe'],
  })
  // Closing this pipe also stops the API when the supervisor itself is killed.
  child.stdin.on('error', () => {})
  const exited = new Promise((resolve) => {
    child.once('exit', resolve)
    child.once('error', resolve)
  })
  const listening = new Promise((resolve) => {
    const lines = createInterface({ input: child.stderr })
    lines.on('line', (line) => {
      if (!line.includes('"msg":"service listener ready"')) return
      const address = JSON.parse(line).address
      resolve(Number(/^127\.0\.0\.1:(\d+)$/.exec(address)?.[1]))
    })
    void exited.then(() => resolve(null))
  })
  return { child, exited, listening }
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

async function createPreviewTLS() {
  // The key stays private to this run. Browsers can pin this cert's public key.
  await mkdir(tlsDirectory, { mode: 0o700 })
  const config = tlsDirectory + '/openssl.cnf'
  await writeFile(
    config,
    '[req]\ndistinguished_name = subject\nx509_extensions = extensions\n' +
      '[subject]\n[extensions]\nsubjectAltName = IP:127.0.0.1\n',
  )
  command(
    'openssl',
    [
      'req',
      '-x509',
      '-newkey',
      'ec',
      '-pkeyopt',
      'ec_paramgen_curve:prime256v1',
      '-nodes',
      '-days',
      '2',
      '-subj',
      '/CN=Pudelkowo local QA',
      '-config',
      config,
      '-keyout',
      tlsKey,
      '-out',
      tlsCertificate,
    ],
    'Could not generate the QA HTTPS certificate. Check OpenSSL availability.',
  )
  return { cert: await readFile(tlsCertificate), key: await readFile(tlsKey) }
}

async function probePreview(baseUrl, accounts, shell = true) {
  if (!accounts) return probe(baseUrl + '/')
  const ca = await readFile(tlsCertificate).catch(() => null)
  if (!ca) return false
  const probeHttps = (path, status, code, method = 'GET') =>
    new Promise((resolve) => {
      const request = httpsRequest(
        baseUrl + path,
        {
          ca,
          method,
          signal: AbortSignal.timeout(3_000),
          ...(method === 'POST' && {
            headers: {
              Origin: baseUrl,
              'X-Access-Request': 'same-origin',
              'Content-Type': 'application/json',
            },
          }),
        },
        async (response) => {
          try {
            if (!code) {
              response.resume()
              resolve(response.statusCode === status)
              return
            }
            const chunks = []
            for await (const chunk of response) chunks.push(chunk)
            const problem = JSON.parse(Buffer.concat(chunks).toString())
            resolve(
              response.statusCode === status &&
                response.headers['cache-control'] === 'private, no-store' &&
                Object.keys(problem).length === 1 &&
                problem.code === code,
            )
          } catch {
            resolve(false)
          }
        },
      )
      request.on('error', () => resolve(false))
      request.end(method === 'POST' ? '{}' : undefined)
    })
  const probes = [
    probeHttps('/api/v1/access/session', 401, 'session_required'),
    probeHttps('/api/v1/family-access/session', 401, 'session_required'),
    probeHttps('/api/v1/family-access/login', 400, 'invalid_request', 'POST'),
    probeHttps(
      '/api/v1/family-access/enrollment/activate',
      400,
      'invalid_request',
      'POST',
    ),
  ]
  if (shell) probes.push(probeHttps('/', 200))
  return (await Promise.all(probes)).every(Boolean)
}

function unavailableAccess(response, status) {
  response
    .writeHead(status, {
      'Cache-Control': 'private, no-store',
      'Content-Type': 'application/problem+json',
    })
    .end('{"code":"unavailable"}')
}

async function startPreview(config, https, apiTarget, shellReady) {
  const requireFrontend = createRequire(resolve(frontend, 'package.json'))
  const { preview } = await import(
    pathToFileURL(requireFrontend.resolve('vite')).href
  )
  try {
    return await preview({
      root: resolve(frontend),
      build: { outDir: resolve(previewDirectory) },
      ...(https && {
        logLevel: 'silent',
        plugins: [
          {
            name: 'checkout-account-route-readiness',
            configurePreviewServer(server) {
              server.middlewares.use((request, response, next) => {
                if (shellReady() || accessPath.test(request.url ?? '')) {
                  next()
                } else {
                  unavailableAccess(response, 503)
                }
              })
            },
          },
        ],
      }),
      preview: {
        host,
        port: config.web,
        strictPort: true,
        open: false,
        ...(https && {
          https,
          cors: false,
          proxy: {
            [accessProxyPattern]: {
              configure(proxy, proxyOptions) {
                proxy.on('error', (_, __, response) => {
                  if (!response.headersSent) unavailableAccess(response, 502)
                })
                // Bind the public port first. This getter feeds the proxy
                // only the listener that the supervised Go process reports.
                Object.defineProperty(proxyOptions, 'target', {
                  get: apiTarget,
                  enumerable: true,
                })
              },
              bypass(_, response) {
                response.setHeader('Cache-Control', 'private, no-store')
                if (!apiTarget()) {
                  unavailableAccess(response, 503)
                  return '/'
                }
              },
            },
          },
        }),
      },
    })
  } catch {
    throw new Error(
      'Could not start the QA web preview on port ' +
        config.web +
        '. Check its loopback port and Vite configuration.',
    )
  }
}

async function start(owner, config) {
  let api
  let web
  let closed
  let apiUrl
  let shellReady = false
  const childAlive = () =>
    api?.child.exitCode === null && api.child.signalCode === null
  const shutdown = () =>
    (closed ??= (async () => {
      if (api) {
        api.child.stdin.end()
        const exited = await Promise.race([
          api.exited.then(() => true),
          sleep(processExitLimit, false, { ref: false }),
        ])
        if (!exited && childAlive()) api.child.kill('SIGKILL')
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
    await saveOwnership(owner)
    const labels = { [ownerLabel]: owner.id }
    await save(composeOverride, {
      services: { postgres: { labels } },
      volumes: { 'postgres-data': { labels } },
      networks: { default: { labels } },
    })
    const passwords = {
      admin: randomId(),
      migrator: randomId(),
      runtime: randomId(),
    }
    const pgEnvironment = {
      ...process.env,
      PUDELKOWO_POSTGRES_PASSWORD: passwords.admin,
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
      [...compose, 'pull', '--policy', 'missing', 'postgres'],
      'QA PostgreSQL image pull failed. Check registry access and the pinned image.',
      { env: pgEnvironment },
    )
    command(
      'docker',
      [...compose, 'up', '--detach', '--pull', 'never'],
      'Could not start QA PostgreSQL on port ' +
        config.postgres +
        '. Check its loopback port and Compose configuration.',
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
    const composeCommand = (args, { environment, ...options }, message) =>
      command('docker', [...compose, ...args], message, {
        ...options,
        env: { ...pgEnvironment, ...environment },
      })
    await initializeLocalPostgres(composeCommand, passwords)
    await migrateLocalPostgres(
      migrateBinary,
      postgresAddress,
      passwords.migrator,
    )
    const databaseUrl = localDatabaseUrl(
      runtimeLogin,
      passwords.runtime,
      postgresAddress,
    )
    await writeFile(
      credentials,
      'TEST_POSTGRES_PASSWORD=' +
        passwords.runtime +
        '\nDATABASE_URL=' +
        databaseUrl +
        '\n',
    )

    const tls = config.accounts ? await createPreviewTLS() : undefined
    if (tls)
      web = await startPreview(
        config,
        tls,
        () => apiUrl,
        () => shellReady,
      )
    const accountsOrigin = tls
      ? 'https://' + host + ':' + web.httpServer.address().port
      : undefined

    api = startService(databaseUrl, config, accountsOrigin)
    owner.apiProcess = {
      pid: api.child.pid,
      started: processStarted(api.child.pid),
    }
    await saveOwnership(owner)
    const apiPort = await Promise.race([
      api.listening,
      sleep(10_000, null, { ref: false }),
    ])
    if (!apiPort) {
      throw new Error(
        'Could not start the QA API on port ' +
          config.api +
          '. Check its loopback port and backend settings.',
      )
    }
    apiUrl = 'http://' + host + ':' + apiPort
    await waitReady({ apiUrl, childAlive })

    web ??= await startPreview(config)
    const webPort = web.httpServer.address().port
    const baseUrl = accountsOrigin ?? 'http://' + host + ':' + webPort
    if (config.accounts && !(await probePreview(baseUrl, true, false)))
      throw new Error(
        'The QA API does not expose the required account routes over HTTPS.',
      )
    shellReady = true
    if (!(await probePreview(baseUrl, config.accounts)))
      throw new Error('The QA web preview did not become ready.')
    const browserCommand = frontend + '/node_modules/.bin/agent-browser'
    const browserVersion = command(
      browserCommand,
      ['--version'],
      'The agent-browser CLI is unavailable after npm ci.',
    )
    const postgresUrl = localDatabaseUrl(
      runtimeLogin,
      '${TEST_POSTGRES_PASSWORD}',
      postgresAddress,
    )
    return {
      version: 1,
      runId: owner.id,
      status: 'running',
      mode: 'discovered',
      accounts: config.accounts,
      // Effective untrusted idle window; the service default is 30 minutes.
      ...(config.accounts && {
        sessionIdleSeconds: config.sessionIdle ?? 1800,
      }),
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
          pid: api.child.pid,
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
      ...(tls && {
        mailbox: mailDirectory,
        tls: {
          certificate: tlsCertificate,
          spki: createHash('sha256')
            .update(
              new X509Certificate(tls.cert).publicKey.export({
                type: 'spki',
                format: 'der',
              }),
            )
            .digest('base64'),
        },
      }),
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
    ...(reused !== undefined && { TEST_ENV_REUSED: Number(reused) }),
    ...(env.accounts && { TEST_ENV_TLS_SPKI: env.tls.spki }),
    BROWSER_PROVIDER: env.browser.provider,
    BROWSER_INSTALLED: Number(env.browser.installed),
  }))
    console.log(key + '=' + value)
}

async function healthy(owner, env) {
  return (
    (await control(owner, 'GET', '/healthy')) &&
    (await probePreview(env.baseUrl, owner.accounts)) &&
    (await probe(env.services[0].url + '/readyz'))
  )
}

async function status() {
  const owner = await readOwnership()
  if (!owner) {
    console.log('TEST_ENV_STATUS=stopped')
    return
  }
  const env = await publishedDescriptor()
  if (
    matchesTestEnvironment(owner, env, checkout) &&
    (await healthy(owner, env))
  ) {
    report(env)
    return
  }
  console.log('TEST_ENV_STATUS=unavailable')
  process.exitCode = 1
}

async function up() {
  const options = readUpOptions(args.slice(1))
  const config = {
    ...readTestEnvironmentSettings(process.env),
    ...readTestAccountSettings(process.env, options.accounts),
    // Part of the serialized settings, so changing it replaces the environment.
    ...(options.sessionIdle !== null && { sessionIdle: options.sessionIdle }),
  }
  const daemon = dockerId()
  docker(['compose', 'version'], 'Docker Compose v2 is unavailable.')
  const build = await prepare(config, options.forceRebuild)
  const priorOwner = await readOwnership()
  const priorEnv = await publishedDescriptor()
  if (
    canReuseTestEnvironment(priorOwner, priorEnv, {
      force: build.needed || options.force,
      checkout,
      daemon,
      build: build.fingerprint,
      settings: JSON.stringify(config),
      now: Date.now(),
      ttl: config.ttl,
    }) &&
    (await healthy(priorOwner, priorEnv))
  ) {
    return { env: priorEnv, reused: true }
  }
  await dispose(priorOwner)
  await build.run()
  const id = randomId()
  const owner = {
    id,
    accounts: config.accounts,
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
    await saveOwnership(owner)
    await save(descriptor, env)
    const stopFromSignal = () => {
      void withLock(async () => {
        if ((await readOwnership())?.id === owner.id) await dispose(owner)
      }).catch((error) => console.error(error.message))
    }
    process.once('SIGINT', stopFromSignal)
    process.once('SIGTERM', stopFromSignal)
    return { env, reused: false }
  } catch (error) {
    try {
      await dispose(await readOwnership())
    } catch (cleanupError) {
      throw new AggregateError(
        [error, cleanupError],
        error.message + ' Cleanup also failed. ' + cleanupError.message,
      )
    }
    throw error
  }
}

async function familyGrant(action, rawEmail) {
  const email = rawEmail?.toLowerCase()
  const mailbox =
    /^[a-z0-9_+-]+(?:\.[a-z0-9_+-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+test$/
  if (
    args.length !== 2 ||
    !email ||
    rawEmail !== rawEmail.trim() ||
    !/^[\x20-\x7e]+$/.test(rawEmail) ||
    !mailbox.test(email) ||
    email.length > 254 ||
    email.indexOf('@') > 64
  )
    throw new Error(
      'Use family-grant or family-revoke with one synthetic .test mailbox.',
    )
  const owner = await readOwnership()
  const env = await publishedDescriptor()
  if (
    !owner?.accounts ||
    !matchesTestEnvironment(owner, env, checkout) ||
    dockerId() !== owner.daemon ||
    !(await healthy(owner, env))
  )
    throw new Error('Start the owned checkout QA environment with --accounts.')
  const container = docker([
    'container',
    'inspect',
    '--format',
    '{{.Id}}',
    env.services[1].container,
  ])
  if (!ownedResources(owner, 'container').includes(container))
    throw new Error(
      'The QA PostgreSQL container does not match this checkout run.',
    )
  command(
    'docker',
    [
      'exec',
      '-i',
      '--user',
      'postgres',
      container,
      'psql',
      '-Xq',
      '--single-transaction',
      '-v',
      'ON_ERROR_STOP=1',
      '-v',
      'grant=' + (action === 'family-grant' ? 'true' : 'false'),
      '-v',
      'email=' + email,
      '-U',
      'pudelkowo',
      '-d',
      'pudelkowo',
      '-f',
      '-',
    ],
    'Could not change the QA fixture grant. Provision only after enrollment and before activation. Revoke only a provisioned fixture.',
    {
      input: await readFile('.ai/scripts/qa-family-grant.sql', 'utf8'),
      timeout: 10_000,
    },
  )
  console.log(
    action === 'family-grant'
      ? 'QA family grant active'
      : 'QA family grant revoked',
  )
}

try {
  const [operatorAction, email] = args
  const operator = ['family-grant', 'family-revoke'].includes(operatorAction)
  const action = operator ? operatorAction : readTestEnvironmentAction(args)
  if (operator) {
    await withLock(() => familyGrant(action, email))
  } else if (action === 'down') {
    await withLock(async () => dispose(await readOwnership()))
    console.log('TEST_ENV_STATUS=stopped')
  } else if (action === 'status') {
    await withLock(status)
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
