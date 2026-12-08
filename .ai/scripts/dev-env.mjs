import { execFileSync, spawn } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  initializeLocalPostgres,
  localDatabaseUrl,
  migrateLocalPostgres,
  runtimeLogin,
  serviceEnvironment,
} from './local-postgres.mjs'

process.chdir(fileURLToPath(new URL('../..', import.meta.url)))
process.umask(0o077)

const project =
  'pudelkowo-dev-' +
  createHash('sha256').update(process.cwd()).digest('hex').slice(0, 12)
const volume = project + '_postgres-data'
const container = project + '-postgres-1'

async function localPassword(name) {
  const path = '.ai/qa/dev-' + name + '.password'
  try {
    await writeFile(path, randomBytes(24).toString('hex'), { flag: 'wx' })
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
  }
  const password = (await readFile(path, 'utf8')).trim()
  if (!/^[a-f0-9]{48}$/.test(password))
    throw new Error(
      'Invalid local password in ' +
        path +
        '. Restore the original checkout credentials.',
    )
  return password
}

function command(executable, args, options, message) {
  try {
    return execFileSync(executable, args, {
      encoding: 'utf8',
      timeout: 15_000,
      ...options,
    })?.trim()
  } catch {
    throw new Error(message)
  }
}

const docker = (args, message) => command('docker', args, {}, message)

function verifyOwnership() {
  const dockerError =
    'Could not verify developer Docker ownership. Check the Docker daemon and context.'
  const volumeNames = docker(
    ['volume', 'ls', '-q', '--filter', 'name=' + volume],
    dockerError,
  )
  const volumeExists = volumeNames.split('\n').includes(volume)
  if (volumeExists) {
    const labels = JSON.parse(
      docker(
        ['volume', 'inspect', '--format', '{{json .Labels}}', volume],
        dockerError,
      ),
    )
    if (
      labels?.['com.docker.compose.project'] !== project ||
      labels['com.docker.compose.volume'] !== 'postgres-data'
    )
      throw new Error(
        'Developer volume ownership does not match this checkout: ' + volume,
      )
  }

  const containers = docker(
    ['ps', '-a', '--filter', 'name=' + container, '--format', '{{.Names}}'],
    dockerError,
  )
  if (containers.split('\n').includes(container)) {
    const [instance] = JSON.parse(
      docker(['container', 'inspect', container], dockerError),
    )
    const labels = instance.Config.Labels
    if (
      labels?.['com.docker.compose.project'] !== project ||
      labels['com.docker.compose.service'] !== 'postgres' ||
      labels['com.docker.compose.project.working_dir'] !== process.cwd() ||
      !instance.Mounts.some(
        (mount) =>
          mount.Name === volume && mount.Destination === '/var/lib/postgresql',
      )
    )
      throw new Error(
        'Developer container ownership does not match this checkout: ' +
          container,
      )
  }
  return volumeExists
}

function build(path) {
  const executable = resolve('.ai/qa', 'dev-' + path)
  const tags = path === 'dev-migrate-down' ? ['-tags=dev_migration_down'] : []
  command(
    'go',
    ['build', ...tags, '-o', executable, './cmd/' + path],
    {
      cwd: 'backend',
      timeout: 300_000,
      stdio: 'inherit',
    },
    'Could not build the developer ' + path + '.',
  )
  return executable
}

async function startService(executable, address, password) {
  const child = spawn(executable, [], {
    stdio: 'inherit',
    env: serviceEnvironment(localDatabaseUrl(runtimeLogin, password, address)),
  })
  const stop = (signal) => child.kill(signal)
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)
  try {
    process.exitCode = await new Promise((resolve, reject) => {
      child.once('error', reject)
      child.once('exit', (code) => resolve(code ?? 1))
    })
  } finally {
    process.off('SIGINT', stop)
    process.off('SIGTERM', stop)
  }
}

async function main([action, target, ...extra]) {
  if (
    extra.length ||
    (action === 'down-to' && !/^[1-9][0-9]*$/.test(target ?? '')) ||
    (action === 'reset' && target !== '--discard-local-data') ||
    (!['down-to', 'reset'].includes(action) &&
      (target || !['up', 'migrate', 'stop'].includes(action)))
  )
    throw new Error(
      'Usage: dev-env.mjs up | migrate | down-to REVISION | stop | reset --discard-local-data',
    )

  verifyOwnership()
  const stopping = action === 'stop' || action === 'reset'
  if (!stopping) await mkdir('.ai/qa', { recursive: true })
  const admin = stopping
    ? 'compose-interpolation-only'
    : await localPassword('postgres')
  const compose = (
    args,
    { environment, ...options } = {},
    message = 'Developer Docker Compose command failed.',
  ) =>
    command(
      'docker',
      ['compose', '-f', 'compose.yaml', '--project-name', project, ...args],
      {
        ...options,
        env: {
          ...process.env,
          PUDELKOWO_POSTGRES_PASSWORD: admin,
          PUDELKOWO_POSTGRES_PORT: '0',
          ...environment,
        },
      },
      message,
    )

  if (stopping) {
    compose(['down'], { timeout: 30_000 })
    if (action === 'reset' && verifyOwnership()) {
      docker(
        ['volume', 'rm', volume],
        'Could not remove the checkout-owned developer volume ' + volume + '.',
      )
    }
    return
  }

  const passwords = {
    admin,
    migrator: await localPassword('migrator'),
    runtime: await localPassword('runtime'),
  }
  const operator = build(action === 'down-to' ? 'dev-migrate-down' : 'migrate')
  const service = action === 'up' ? build('service') : null
  compose(
    ['up', '--detach', 'postgres'],
    { timeout: 90_000 },
    'Could not start developer PostgreSQL. Verify Docker image access and the checkout Compose project.',
  )
  verifyOwnership()
  const address = compose(['port', 'postgres', '5432'])
  if (!/^127\.0\.0\.1:[1-9]\d{0,4}$/.test(address))
    throw new Error('Developer PostgreSQL is missing an IPv4 loopback port.')
  await initializeLocalPostgres(compose, passwords)
  await migrateLocalPostgres(
    operator,
    address,
    passwords.migrator,
    action === 'down-to' ? target : undefined,
  )
  if (service) await startService(service, address, passwords.runtime)
}

try {
  await main(process.argv.slice(2))
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
