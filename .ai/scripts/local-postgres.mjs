import { execFileSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { setTimeout as sleep } from 'node:timers/promises'

export const runtimeLogin = 'pudelkowo_local_runtime'
const migratorLogin = 'pudelkowo_local_migrator'

export function localDatabaseUrl(login, password, address) {
  return `postgresql://${login}:${password}@${address}/pudelkowo?sslmode=disable`
}

export async function initializeLocalPostgres(compose, passwords) {
  const deadline = Date.now() + 15_000
  for (;;) {
    try {
      compose(
        [
          'exec',
          '-T',
          'postgres',
          'pg_isready',
          '-q',
          '-t',
          '1',
          '-h',
          '127.0.0.1',
          '-U',
          'pudelkowo',
          '-d',
          'pudelkowo',
        ],
        { timeout: 2_000 },
      )
      break
    } catch {
      if (Date.now() >= deadline)
        throw new Error(
          'Local PostgreSQL did not accept TCP connections before the startup deadline.',
        )
      await sleep(250)
    }
  }

  const schema = await readFile('backend/db/bootstrap/schema.sql', 'utf8')
  // Only install into a database without any of the managed roles or schema.
  // An existing installation does not write anything, including after a
  // branch switch. Partial installs fail without changing roles or passwords.
  compose(
    [
      'exec',
      '-T',
      '-e',
      'PGPASSWORD',
      '-e',
      'PGCONNECT_TIMEOUT',
      '-e',
      'LOCAL_MIGRATOR_PASSWORD',
      '-e',
      'LOCAL_RUNTIME_PASSWORD',
      'postgres',
      'psql',
      '-Xq',
      '--single-transaction',
      '-v',
      'ON_ERROR_STOP=1',
      '-h',
      '127.0.0.1',
      '-U',
      'pudelkowo',
      '-d',
      'pudelkowo',
      '-f',
      '-',
    ],
    {
      timeout: 10_000,
      environment: {
        PGPASSWORD: passwords.admin,
        PGCONNECT_TIMEOUT: '3',
        LOCAL_MIGRATOR_PASSWORD: passwords.migrator,
        LOCAL_RUNTIME_PASSWORD: passwords.runtime,
      },
      input: `
SELECT pg_catalog.pg_advisory_xact_lock(4097083626);
SELECT pg_catalog.to_regnamespace('pudelkowo') IS NULL
  AND NOT EXISTS (
    SELECT FROM pg_catalog.pg_roles
    WHERE rolname IN ('pudelkowo_owner', 'pudelkowo_runtime', '${migratorLogin}', '${runtimeLogin}')
  ) AS install \\gset
\\if :install
${schema}
\\getenv migrator_password LOCAL_MIGRATOR_PASSWORD
\\getenv runtime_password LOCAL_RUNTIME_PASSWORD
CREATE ROLE ${migratorLogin} LOGIN PASSWORD :'migrator_password';
GRANT pudelkowo_owner TO ${migratorLogin} WITH INHERIT FALSE;
CREATE ROLE ${runtimeLogin} LOGIN PASSWORD :'runtime_password' IN ROLE pudelkowo_runtime;
\\else
DO $$
BEGIN
  IF pg_catalog.to_regnamespace('pudelkowo') IS NULL OR (
    SELECT count(*) FROM pg_catalog.pg_roles
    WHERE (rolname IN ('pudelkowo_owner', 'pudelkowo_runtime') AND NOT rolcanlogin)
       OR (rolname IN ('${migratorLogin}', '${runtimeLogin}') AND rolcanlogin)
  ) <> 4 THEN
    RAISE EXCEPTION 'incomplete local PostgreSQL role bootstrap';
  END IF;
END $$;
\\endif
`,
    },
    'Could not bootstrap local PostgreSQL. Verify the checkout password files and Docker database.',
  )
  compose(
    [
      'exec',
      '-T',
      '-e',
      'PGPASSWORD',
      '-e',
      'PGCONNECT_TIMEOUT',
      'postgres',
      'psql',
      '-XAt',
      '-v',
      'ON_ERROR_STOP=1',
      '-h',
      '127.0.0.1',
      '-U',
      runtimeLogin,
      '-d',
      'pudelkowo',
      '-c',
      'SELECT 1',
    ],
    {
      timeout: 5_000,
      environment: { PGPASSWORD: passwords.runtime, PGCONNECT_TIMEOUT: '3' },
    },
    'The local runtime login could not connect. Restore the original checkout credentials.',
  )
}

export async function migrateLocalPostgres(
  executable,
  address,
  password,
  downTarget,
) {
  const target =
    downTarget ?? (await readFile('backend/db/local-target', 'utf8')).trim()
  if (!/^\d+$/.test(target))
    throw new Error('The local database target must be a numeric revision.')
  const url = localDatabaseUrl(migratorLogin, password, address)
  try {
    execFileSync(executable, ['--target', target], {
      env: { ...process.env, MIGRATOR_DATABASE_URL: url },
      encoding: 'utf8',
      stdio: 'pipe',
      timeout: 125_000,
    })
  } catch (error) {
    // Migrate emits one secret-free diagnostic. Use its message for branch
    // history and keep infrastructure failures generic.
    const diagnostic = error.stderr?.trim()
    throw new Error(
      diagnostic ||
        'The local migration operator did not complete for revision ' +
          target +
          '.',
    )
  }
}

export function serviceEnvironment(databaseUrl) {
  const environment = { ...process.env, DATABASE_URL: databaseUrl }
  delete environment.MIGRATOR_DATABASE_URL
  delete environment.PUDELKOWO_POSTGRES_PASSWORD
  delete environment.PGPASSWORD
  return environment
}
