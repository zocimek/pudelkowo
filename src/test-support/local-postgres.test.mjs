import { afterEach, expect, it, vi } from 'vitest'
import { execFileSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { setTimeout as sleep } from 'node:timers/promises'

import {
  initializeLocalPostgres,
  localDatabaseUrl,
  migrateLocalPostgres,
  runtimeLogin,
  serviceEnvironment,
} from '../../.ai/scripts/local-postgres.mjs'

vi.mock('node:child_process', () => ({ execFileSync: vi.fn() }))
vi.mock('node:fs/promises', () => ({ readFile: vi.fn() }))
vi.mock('node:timers/promises', () => ({ setTimeout: vi.fn() }))
afterEach(() => {
  vi.clearAllMocks()
  vi.unstubAllEnvs()
})

const passwords = {
  admin: 'admin-fixture',
  migrator: 'migration-fixture',
  runtime: 'runtime-fixture',
}
const address = '127.0.0.1:32768'

it('waits for TCP, installs in a transaction, and probes the separate runtime login', async () => {
  const compose = vi.fn().mockImplementationOnce(() => {
    throw new Error('starting')
  })
  readFile.mockResolvedValue('CREATE SCHEMA example;')
  const now = vi.spyOn(Date, 'now').mockReturnValue(0)
  await initializeLocalPostgres(compose, passwords)
  now.mockRestore()
  expect(sleep).toHaveBeenCalledOnce()
  expect(compose).toHaveBeenCalledTimes(4)
  expect(compose.mock.calls[0][0]).toContain('pg_isready')
  const [bootstrapArgs, bootstrapOptions] = compose.mock.calls[2]
  expect(bootstrapArgs).toContain('--single-transaction')
  expect(bootstrapArgs).not.toContain(passwords.admin)
  expect(bootstrapOptions.environment.PGPASSWORD).toBe(passwords.admin)
  expect(bootstrapOptions.environment.LOCAL_MIGRATOR_PASSWORD).toBe(
    passwords.migrator,
  )
  expect(bootstrapOptions.input).toContain('CREATE SCHEMA example;')
  expect(bootstrapOptions.input).not.toContain(passwords.migrator)
  expect(compose.mock.calls[3][0]).toContain(runtimeLogin)
  expect(compose.mock.calls[3][1].environment.PGPASSWORD).toBe(
    passwords.runtime,
  )
})

it('reports the TCP startup deadline without attempting role setup', async () => {
  const compose = vi.fn(() => {
    throw new Error('not ready')
  })
  const now = vi
    .spyOn(Date, 'now')
    .mockReturnValueOnce(0)
    .mockReturnValue(15_000)
  await expect(initializeLocalPostgres(compose, passwords)).rejects.toThrow(
    'startup deadline',
  )
  now.mockRestore()
  expect(compose).toHaveBeenCalledOnce()
  expect(readFile).not.toHaveBeenCalled()
})

it('runs the pinned target with the migration login and honors an explicit Down target', async () => {
  readFile.mockResolvedValue('20261208000000\n')
  await migrateLocalPostgres('/work/migrate', address, passwords.migrator)
  expect(readFile).toHaveBeenCalledWith('backend/db/local-target', 'utf8')
  expect(execFileSync).toHaveBeenLastCalledWith(
    '/work/migrate',
    ['--target', '20261208000000'],
    expect.objectContaining({
      env: expect.objectContaining({
        MIGRATOR_DATABASE_URL:
          'postgresql://pudelkowo_local_migrator:migration-fixture@127.0.0.1:32768/pudelkowo?sslmode=disable',
      }),
    }),
  )
  readFile.mockClear()
  await migrateLocalPostgres('/work/down', address, passwords.migrator, '123')
  expect(execFileSync.mock.lastCall.slice(0, 2)).toEqual([
    '/work/down',
    ['--target', '123'],
  ])
  expect(readFile).not.toHaveBeenCalled()
})

it('refuses malformed targets before invoking the operator', async () => {
  readFile.mockResolvedValue('release-1\n')
  await expect(
    migrateLocalPostgres('/work/migrate', address, passwords.migrator),
  ).rejects.toThrow('must be a numeric revision')
  expect(execFileSync).not.toHaveBeenCalled()
})

it.each([
  [
    {
      stderr:
        '  validate existing history for revision 1: unknown revisions [2]  ',
    },
    'validate existing history for revision 1: unknown revisions [2]',
  ],
  [
    { stderr: '' },
    'The local migration operator did not complete for revision 1.',
  ],
  [{}, 'The local migration operator did not complete for revision 1.'],
])(
  'reports safe operator diagnostics or a generic failure',
  async (failure, message) => {
    execFileSync.mockImplementationOnce(() => {
      throw failure
    })
    await expect(
      migrateLocalPostgres('/work/migrate', address, passwords.migrator, '1'),
    ).rejects.toThrow(message)
  },
)

it('starts the API with the runtime URL and strips inherited privileged credentials', () => {
  vi.stubEnv('DATABASE_URL', 'stale')
  vi.stubEnv('MIGRATOR_DATABASE_URL', 'privileged')
  vi.stubEnv('PUDELKOWO_POSTGRES_PASSWORD', 'bootstrap')
  vi.stubEnv('PGPASSWORD', 'admin')
  vi.stubEnv('DB_MAX_CONNS', '12')
  const url = localDatabaseUrl(runtimeLogin, passwords.runtime, address)
  const service = serviceEnvironment(url)
  expect(service.DATABASE_URL).toBe(
    'postgresql://pudelkowo_local_runtime:runtime-fixture@127.0.0.1:32768/pudelkowo?sslmode=disable',
  )
  expect(service.DB_MAX_CONNS).toBe('12')
  for (const key of [
    'MIGRATOR_DATABASE_URL',
    'PUDELKOWO_POSTGRES_PASSWORD',
    'PGPASSWORD',
  ])
    expect(service).not.toHaveProperty(key)
})
