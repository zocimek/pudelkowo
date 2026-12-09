import assert from 'node:assert/strict'
import { execFile, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  cp,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  realpath,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { promisify } from 'node:util'

const exec = promisify(execFile)
const temporary = await mkdtemp(join(tmpdir(), 'pudelkowo-dev-check-'))
const primary = join(temporary, 'primary')
const protectedCheckout = join(temporary, 'protected')
const baseline = (await readFile('backend/db/local-target', 'utf8')).trim()
const reviewedHistory = [
  '0',
  ...(await readdir('backend/db/migrations'))
    .map((file) => file.split('_')[0])
    .filter((revision) => revision <= baseline)
    .sort(),
]
const first = '20990101000000'
const second = '20990101000100'
const env = {
  ...process.env,
  GIT_AUTHOR_NAME: 'Pudelkowo test',
  GIT_AUTHOR_EMAIL: 'dev-check@example.invalid',
  GIT_COMMITTER_NAME: 'Pudelkowo test',
  GIT_COMMITTER_EMAIL: 'dev-check@example.invalid',
}

const run = (cwd, executable, ...args) => exec(executable, args, { cwd, env })
const dev = (root, ...args) =>
  run(root, process.execPath, '.ai/scripts/dev-env.mjs', ...args)
const git = (root, ...args) => run(root, 'git', ...args)
const docker = (...args) => run(temporary, 'docker', ...args)
const projectName = async (root) =>
  'pudelkowo-dev-' +
  createHash('sha256')
    .update(await realpath(root))
    .digest('hex')
    .slice(0, 12)

const query = async (root, sql, login = 'pudelkowo') => {
  const name = await projectName(root)
  const passwordFile = login === 'pudelkowo' ? 'postgres' : 'runtime'
  const password = await readFile(
    join(root, '.ai/qa/dev-' + passwordFile + '.password'),
    'utf8',
  )
  return (
    await exec(
      'docker',
      [
        'exec',
        '--env',
        'PGPASSWORD',
        name + '-postgres-1',
        'psql',
        '-XAt',
        '-v',
        'ON_ERROR_STOP=1',
        '-h',
        '127.0.0.1',
        '-U',
        login,
        '-d',
        'pudelkowo',
        '-c',
        sql,
      ],
      { env: { ...env, PGPASSWORD: password } },
    )
  ).stdout.trim()
}

const applyFixture = async (revision, name, up, down) => {
  await writeFile(
    join(primary, 'backend/db/migrations', revision + '_' + name + '.sql'),
    '-- +goose Up\n' + up + '\n-- +goose Down\n' + down + '\n',
  )
  await writeFile(join(primary, 'backend/db/local-target'), revision + '\n')
}
const applied = (root, login) =>
  query(
    root,
    'SELECT version_id FROM pudelkowo.goose_db_version ORDER BY id;',
    login,
  )
const sentinel = (root) =>
  query(root, 'SELECT value FROM public.developer_check_sentinel;')
const schema = () =>
  query(
    primary,
    `
  SELECT c.relname || ':' || coalesce(string_agg(a.attname, ',' ORDER BY a.attnum), '')
  FROM pg_catalog.pg_class AS c
  LEFT JOIN pg_catalog.pg_attribute AS a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
  WHERE c.relnamespace = 'pudelkowo'::regnamespace
  GROUP BY c.relname ORDER BY c.relname;`,
  )

async function fixtureCheckout(root) {
  await mkdir(join(root, '.ai/scripts'), { recursive: true })
  for (const file of [
    'local-postgres.mjs',
    'dev-env-config.mjs',
    'dev-env.mjs',
  ]) {
    await cp('.ai/scripts/' + file, join(root, '.ai/scripts', file))
  }
  await cp('backend', join(root, 'backend'), { recursive: true })
  await cp('compose.yaml', join(root, 'compose.yaml'))
  await writeFile(join(root, '.gitignore'), '.ai/qa/\nbackend/coverage/\n')
  await git(root, 'init', '-b', 'reviewed')
  await git(root, 'add', '.')
  await git(root, 'commit', '-m', 'Reviewed database bundle')
}

async function verifyRuntime(root) {
  const socket = createServer()
  await new Promise((resolve) => socket.listen(0, '127.0.0.1', resolve))
  const port = socket.address().port
  await new Promise((resolve, reject) =>
    socket.close((error) => (error ? reject(error) : resolve())),
  )
  const api = spawn(process.execPath, ['.ai/scripts/dev-env.mjs', 'up'], {
    cwd: root,
    env: {
      ...env,
      HTTP_ADDR: '127.0.0.1:' + port,
      MIGRATOR_DATABASE_URL: 'must-not-reach-service',
      PUDELKOWO_POSTGRES_PASSWORD: 'must-not-reach-service',
    },
    stdio: 'ignore',
  })
  const finished = new Promise((resolve, reject) => {
    api.once('exit', resolve)
    api.once('error', reject)
  })
  try {
    for (let attempt = 0; ; attempt++) {
      const response = await fetch('http://127.0.0.1:' + port + '/readyz', {
        signal: AbortSignal.timeout(1000),
      }).catch(() => null)
      if (response?.ok) break
      assert.equal(
        api.exitCode,
        null,
        'developer starter exited before readiness',
      )
      assert.ok(attempt < 80, 'developer API did not become ready')
      await sleep(250)
    }
    assert.equal(
      await query(
        root,
        "SELECT EXISTS (SELECT FROM pg_catalog.pg_stat_activity WHERE usename='pudelkowo_local_runtime');",
      ),
      't',
    )
    assert.equal(
      await query(root, 'SELECT current_user;', 'pudelkowo_local_runtime'),
      'pudelkowo_local_runtime',
    )
    await assert.rejects(
      query(root, 'SET ROLE pudelkowo_owner;', 'pudelkowo_local_runtime'),
    )
  } finally {
    api.kill('SIGTERM')
    await finished
  }
}

try {
  await fixtureCheckout(primary)
  await fixtureCheckout(protectedCheckout)
  const linkedCheckout = join(temporary, 'symlinked-primary')
  await symlink(primary, linkedCheckout)
  await exec(process.execPath, ['.ai/scripts/dev-env.mjs', 'migrate'], {
    cwd: linkedCheckout,
    env: { ...env, PWD: linkedCheckout },
  })
  console.log(
    'Developer Compose startup uses the physical checkout through a symlink.',
  )
  await dev(protectedCheckout, 'migrate')
  for (const [root, value] of [
    [primary, 'retained'],
    [protectedCheckout, 'protected'],
  ]) {
    await query(
      root,
      "CREATE TABLE public.developer_check_sentinel(value text); INSERT INTO public.developer_check_sentinel VALUES ('" +
        value +
        "');",
    )
  }
  await verifyRuntime(primary)
  assert.equal(
    await applied(primary, 'pudelkowo_local_runtime'),
    reviewedHistory.join('\n'),
  )
  const originalSchema = await schema()
  const originalVolume = await docker(
    'volume',
    'inspect',
    (await projectName(primary)) + '_postgres-data',
  )
  const protectedVolume = await docker(
    'volume',
    'inspect',
    (await projectName(protectedCheckout)) + '_postgres-data',
  )

  await git(primary, 'switch', '-c', 'unpublished')
  await applyFixture(
    first,
    'branch_table',
    'CREATE TABLE pudelkowo.branch_fixture(key integer);',
    'DROP TABLE pudelkowo.branch_fixture;',
  )
  await applyFixture(
    second,
    'branch_column',
    'ALTER TABLE pudelkowo.branch_fixture ADD COLUMN label text;',
    'ALTER TABLE pudelkowo.branch_fixture DROP COLUMN label;',
  )
  await git(primary, 'add', 'backend/db')
  await git(primary, 'commit', '-m', 'Two unpublished reversible revisions')
  await dev(primary, 'migrate')
  const expandedSchema = await schema()
  assert.match(expandedSchema, /branch_fixture:key,label/)
  assert.equal(
    await applied(primary),
    [...reviewedHistory, first, second].join('\n'),
  )

  // Stop and start under the stale branch, using the same developer volume.
  await dev(primary, 'stop')
  await git(primary, 'switch', 'reviewed')
  await assert.rejects(
    dev(primary, 'up'),
    new RegExp(
      'validate existing history for revision ' +
        baseline +
        ': unknown revisions \\[' +
        first +
        ' ' +
        second +
        '\\]',
    ),
  )
  assert.equal(await schema(), expandedSchema)
  assert.equal(
    await applied(primary),
    [...reviewedHistory, first, second].join('\n'),
  )
  assert.equal(await sentinel(primary), 'retained')
  assert.equal(
    (
      await docker(
        'volume',
        'inspect',
        (await projectName(primary)) + '_postgres-data',
      )
    ).stdout,
    originalVolume.stdout,
  )

  await git(primary, 'switch', 'unpublished')
  await dev(primary, 'down-to', baseline)
  assert.equal(await schema(), originalSchema)
  assert.equal(await applied(primary), reviewedHistory.join('\n'))
  await git(primary, 'switch', 'reviewed')
  await dev(primary, 'migrate')
  assert.equal(await sentinel(primary), 'retained')
  assert.equal(await sentinel(protectedCheckout), 'protected')
  console.log(
    'The stale developer startup lists both revisions before mutation. Originating-branch Down preserves local data and restores startup.',
  )

  await git(primary, 'switch', 'unpublished')
  await dev(primary, 'migrate')
  await git(primary, 'switch', 'reviewed')
  await assert.rejects(dev(primary, 'migrate'), /unknown revisions/)
  await assert.rejects(dev(primary, 'reset', '--volumes'), /Usage:/)
  await dev(primary, 'reset', '--discard-local-data')
  const primaryVolumeName = (await projectName(primary)) + '_postgres-data'
  await assert.rejects(docker('volume', 'inspect', primaryVolumeName))
  await docker(
    'volume',
    'create',
    '--label',
    'com.docker.compose.project=' + (await projectName(protectedCheckout)),
    primaryVolumeName,
  )
  try {
    await assert.rejects(
      dev(primary, 'reset', '--discard-local-data'),
      /volume ownership does not match/,
    )
    await assert.rejects(
      dev(primary, 'migrate'),
      /volume ownership does not match/,
    )
    await docker('volume', 'inspect', primaryVolumeName)
  } finally {
    await docker('volume', 'rm', primaryVolumeName)
  }
  await dev(primary, 'migrate')
  assert.equal(
    await query(
      primary,
      "SELECT to_regclass('public.developer_check_sentinel') IS NULL;",
    ),
    't',
  )
  assert.equal(await schema(), originalSchema)
  assert.equal(await applied(primary), reviewedHistory.join('\n'))
  assert.equal(await sentinel(protectedCheckout), 'protected')
  assert.equal(
    (
      await docker(
        'volume',
        'inspect',
        (await projectName(protectedCheckout)) + '_postgres-data',
      )
    ).stdout,
    protectedVolume.stdout,
  )
  console.log(
    'Explicit reset recreates only the owned developer volume, refuses foreign ownership, and leaves the other checkout and its sentinel intact.',
  )
} finally {
  try {
    await Promise.all(
      [primary, protectedCheckout].map((root) =>
        dev(root, 'reset', '--discard-local-data'),
      ),
    )
  } finally {
    await rm(temporary, { recursive: true, force: true })
  }
}
