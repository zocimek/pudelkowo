import { execFileSync, spawn } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  ownsDeveloperContainer,
  ownsDeveloperVolume,
  readCheckoutPassword,
  readDeveloperAction,
  readDeveloperPostgresAddress,
} from './dev-env-config.mjs'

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
  return readCheckoutPassword(await readFile(path, 'utf8'), path)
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
    if (!ownsDeveloperVolume(labels, project))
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
    if (!ownsDeveloperContainer(instance, project, process.cwd(), volume))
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

async function main(args) {
  const { action, value } = readDeveloperAction(args)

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
      [
        'compose',
        '--project-directory',
        process.cwd(),
        '-f',
        'compose.yaml',
        '--project-name',
        project,
        ...args,
      ],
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
  const address = readDeveloperPostgresAddress(
    compose(['port', 'postgres', '5432']),
  )
  await initializeLocalPostgres(compose, passwords)
  await migrateLocalPostgres(
    operator,
    address,
    passwords.migrator,
    action === 'down-to' ? value : undefined,
  )
  if (service) await startService(service, address, passwords.runtime)
}

try {
  await main(process.argv.slice(2))
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
