// Run from a dedicated checkout with its QA environment stopped.
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { randomBytes, randomUUID } from 'node:crypto'
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rename,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises'
import { createServer } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { tmpdir } from 'node:os'
import { delimiter, join, resolve } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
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
const down = (environment = {}) =>
  exec('sh', ['.ai/scripts/test-env-down.sh'], {
    env: { ...process.env, ...environment },
  })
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

const runtimePaths = [
  resolve('.ai/scripts/test-env.mjs'),
  resolve('.ai/qa/service'),
]

async function assertNoQaProcesses() {
  let matches
  for (let attempt = 0; attempt < 30; attempt++) {
    const { stdout } = await exec('ps', [
      '-axww',
      '-o',
      'stat=',
      '-o',
      'command=',
    ])
    matches = stdout.split('\n').filter((line) => {
      const match = /^\s*(\S+)\s+(.*)$/.exec(line)
      return (
        match &&
        !match[1].includes('Z') &&
        runtimePaths.some((path) => match[2].includes(path))
      )
    })
    if (matches.length === 0) return
    await sleep(100)
  }
  assert.equal(
    matches.length,
    0,
    'QA worker or service survived startup failure',
  )
}

async function assertStopped() {
  assert.equal(await exists(ownership), false)
  assert.equal(await exists('.ai/qa/test-env.env'), false)
  assert.equal(
    (await exists(descriptor)) && (await readDescriptor()).status === 'running',
    false,
  )
  await assertNoQaProcesses()
}

const status = () => exec('sh', ['.ai/scripts/test-env-status.sh'])

function qaRequest(
  env,
  ca,
  path,
  { method = 'GET', headers, body, family } = {},
) {
  return new Promise((resolve, reject) => {
    const request = httpsRequest(
      env.baseUrl +
        (family ? '/api/v1/family-access' : '/api/v1/access') +
        path,
      { ca, method, headers, signal: AbortSignal.timeout(10_000) },
      async (response) => {
        try {
          response.setEncoding('utf8')
          let text = ''
          for await (const chunk of response) text += chunk
          resolve({
            status: response.statusCode,
            headers: response.headers,
            text,
          })
        } catch (error) {
          reject(error)
        }
      },
    )
    request.on('error', reject)
    request.end(body)
  })
}

async function assertAccountWiring(environment, email) {
  const started = await up(environment, ['--accounts'])
  assert.match(started.stdout, /TEST_ENV_TLS_SPKI=.+/)
  const env = await readDescriptor()
  assert.match(env.baseUrl, /^https:\/\/127\.0\.0\.1:\d+$/)
  assert.equal(env.accounts, true)
  assert.match((await status()).stdout, /TEST_ENV_STATUS=running/)
  assert.match(
    (await up(environment, ['--accounts'])).stdout,
    /TEST_ENV_REUSED=1/,
  )
  assert.equal((await readDescriptor()).runId, env.runId)
  await assert.rejects(
    up({ ...environment, VITE_INDIVIDUAL_ACCESS: 'false' }, ['--accounts']),
    /VITE_INDIVIDUAL_ACCESS must match --accounts/,
  )
  await assert.rejects(
    up({ ...environment, PUDELKOWO_QA_FAMILY_ENROLLMENT: 'closed' }, [
      '--accounts',
    ]),
    /PUDELKOWO_QA_FAMILY_ENROLLMENT must be 0 or 1/,
  )
  assert.equal((await readDescriptor()).runId, env.runId)
  const ca = await readFile(env.tls.certificate)
  const requester = (path, options) => qaRequest(env, ca, path, options)
  const checkoutMailbox = resolve('.ai/qa/test-mail')
  assert.equal(resolve(env.mailbox), checkoutMailbox)
  const delivered = new Set()

  function check(response, status, code) {
    assert.equal(response.status, status)
    assert.equal(response.headers['cache-control'], 'private, no-store')
    assert.equal(response.headers['access-control-allow-origin'], undefined)
    if (code) {
      assert.equal(response.headers['content-type'], 'application/problem+json')
      assert.deepEqual(JSON.parse(response.text), { code })
    }
    return response
  }

  function post(path, body, headers = {}, family = false) {
    return requester(path, {
      family,
      method: 'POST',
      headers: {
        Origin: env.baseUrl,
        'X-Access-Request': 'same-origin',
        'Content-Type': 'application/json',
        ...headers,
      },
      body: JSON.stringify(body),
    })
  }

  async function mailProof(route, recipient = email) {
    const files = await readdir(checkoutMailbox)
    for (const file of files) {
      if (!file.endsWith('.json') || delivered.has(file)) continue
      const path = resolve(checkoutMailbox, file)
      const message = JSON.parse(await readFile(path, 'utf8'))
      if (message.to !== recipient) continue
      delivered.add(file)
      assert.equal((await stat(path)).mode & 0o777, 0o600)
      const link = message.body.match(/https:\/\/\S+/)?.[0]
      assert.ok(link, 'the synthetic message must contain the QA link')
      const url = new URL(link)
      assert.equal(url.origin, env.baseUrl)
      assert.equal(url.pathname, '/')
      assert.equal(url.search, '')
      const [pathHash, query] = url.hash.split('?')
      assert.equal(pathHash, '#/access/' + route)
      const proof = new URLSearchParams(query).get('token')
      assert.ok(
        /^[A-Za-z0-9_-]{43}$/.test(proof ?? ''),
        'invalid QA proof encoding',
      )
      return proof
    }
    throw new Error('No matching synthetic QA mail for ' + route)
  }

  const originalPassword = 'Synthetic QA password before reset 1!'
  const replacementPassword = 'Synthetic QA password after reset 2!'
  const enroll = '/enrollment'
  const sessionPath = '/session'

  function signedIn(response, trusted) {
    check(response, 200)
    const cookie = response.headers['set-cookie']?.[0]
    assert.ok(
      cookie?.startsWith('__Host-session='),
      'missing host session cookie',
    )
    const [credential, ...attributes] = cookie
      .split(';')
      .map((part) => part.trim())
    const normalized = attributes.map((part) => part.toLowerCase())
    for (const required of ['path=/', 'secure', 'httponly', 'samesite=lax']) {
      assert.ok(
        normalized.includes(required),
        'missing cookie attribute ' + required,
      )
    }
    assert.ok(!normalized.some((attribute) => attribute.startsWith('domain=')))
    assert.equal(
      normalized.find((attribute) => attribute.startsWith('max-age=')),
      trusted ? 'max-age=86400' : undefined,
    )
    const { session, managementProof } = JSON.parse(response.text)
    assert.equal(session.trustedDevice, trusted)
    return { cookie: credential, session, managementProof }
  }

  try {
    check(await requester(sessionPath), 401, 'session_required')
    const direct = await fetch(env.services[0].url + '/api/v1/access/session')
    assert.equal(direct.status, 403)
    await direct.body.cancel()

    check(await requester(enroll, { method: 'POST' }), 403, 'csrf_rejected')
    check(
      await post(enroll, {}, { Origin: 'https://foreign.test' }),
      403,
      'csrf_rejected',
    )
    check(
      await requester(enroll, {
        method: 'POST',
        headers: { Origin: env.baseUrl },
      }),
      400,
      'invalid_request',
    )
    check(
      await requester(enroll, {
        method: 'POST',
        headers: {
          Origin: env.baseUrl,
          'X-Access-Request': 'same-origin',
          'Content-Type': 'application/json',
        },
        body: '{"email":',
      }),
      400,
      'invalid_request',
    )
    for (const bodyHeaders of [
      { 'Content-Length': 16 * 1024 + 1 },
      { 'Transfer-Encoding': 'chunked' },
    ]) {
      check(
        await requester(enroll, {
          method: 'POST',
          headers: {
            Origin: env.baseUrl,
            'X-Access-Request': 'same-origin',
            'Content-Type': 'application/json',
            ...bodyHeaders,
          },
          body: 'x'.repeat(16 * 1024 + 1),
        }),
        413,
        'invalid_request',
      )
    }

    check(await post(enroll, { email }), 202)
    const challengeProof = await mailProof('activate')
    check(
      await post(enroll + '/activate', {
        challengeProof,
        newPassword: originalPassword,
      }),
      204,
    )

    const login = (password, options = {}) =>
      post('/login', {
        email: ' ' + email.toUpperCase() + ' ',
        password,
        ...options,
      })
    const current = signedIn(
      await login(originalPassword, { requestManagementProof: true }),
      false,
    )
    const other = signedIn(
      await login(originalPassword, { trustDevice: true }),
      true,
    )
    const cookie = { Cookie: current.cookie }
    const before = check(await requester(sessionPath, { headers: cookie }), 200)
    assert.equal(
      JSON.parse(before.text).sessionInstanceId,
      current.session.sessionInstanceId,
    )
    assert.ok(
      current.managementProof?.proof,
      'login did not issue requested management proof',
    )

    const action = {
      ...cookie,
      'X-Session-Instance': current.session.sessionInstanceId,
      'X-Context-Version': current.session.contextVersion,
      'X-Management-Proof': current.managementProof.proof,
      'X-CSRF-Token': current.session.csrfToken,
    }
    const revoke = sessionPath + '/revoke-others'
    const confirmation = { currentPassword: originalPassword }
    check(
      await post(revoke, confirmation, { ...action, 'X-CSRF-Token': 'wrong' }),
      403,
      'csrf_rejected',
    )
    check(await post(revoke, confirmation, action), 204)
    check(
      await requester(sessionPath, { headers: { Cookie: other.cookie } }),
      401,
      'session_required',
    )

    check(await post('/password-reset', { email }), 202)
    const resetProof = await mailProof('reset')
    check(
      await post('/password-reset/complete', {
        challengeProof: resetProof,
        newPassword: replacementPassword,
      }),
      204,
    )
    check(
      await requester(sessionPath, { headers: cookie }),
      401,
      'session_required',
    )
    check(await login(originalPassword), 401, 'invalid_credentials')
    const recovered = signedIn(await login(replacementPassword), false)
    const loggedOut = check(
      await post(sessionPath + '/logout', undefined, {
        Cookie: recovered.cookie,
        'X-Session-Instance': recovered.session.sessionInstanceId,
      }),
      204,
    )
    assert.equal(loggedOut.headers['set-cookie'], undefined)
    check(
      await requester(sessionPath, { headers: { Cookie: recovered.cookie } }),
      401,
      'session_required',
    )

    const familyEmail = 'family-' + email
    const operator = (action, address = familyEmail) =>
      exec(process.execPath, ['.ai/scripts/test-env.mjs', action, address], {
        env: { ...process.env, ...environment },
      })
    await assert.rejects(
      operator('family-grant', 'manager@example.invalid'),
      /synthetic .test mailbox/,
    )
    await assert.rejects(
      operator('family-grant'),
      /after enrollment and before activation/,
    )
    const sharedIndividualReply = await post(
      '/login',
      { email, password: replacementPassword },
      {},
      true,
    )
    const sharedIndividual = signedIn(sharedIndividualReply, false)
    const sharedIndividualBody = JSON.parse(sharedIndividualReply.text)
    assert.equal(sharedIndividualBody.accountKind, 'individual')
    assert.ok(sharedIndividual.session.profileId)
    assert.equal(sharedIndividual.managementProof, undefined)
    const individualCookie = { Cookie: sharedIndividual.cookie }
    check(await requester('/session', { headers: individualCookie }), 200)
    check(
      await requester('/session', { family: true, headers: individualCookie }),
      401,
      'session_required',
    )
    check(await post(enroll, { email: familyEmail }), 202)
    const familyActivation = {
      accountKind: 'family',
      challengeProof: await mailProof('activate', familyEmail),
      newPassword: originalPassword,
    }
    const activateFamily = () =>
      post(enroll + '/activate', familyActivation, {}, true)
    check(await activateFamily(), 403, 'family_not_authorized')
    assert.match(
      (await operator('family-grant')).stdout,
      /QA family grant active/,
    )
    check(await activateFamily(), 204)
    await assert.rejects(
      operator('family-grant'),
      /after enrollment and before activation/,
    )

    const familyLoginReply = await post(
      '/login',
      { email: familyEmail, password: originalPassword },
      {},
      true,
    )
    const familyLogin = signedIn(familyLoginReply, false)
    assert.equal(JSON.parse(familyLoginReply.text).accountKind, 'family')
    assert.equal(familyLogin.managementProof.scope, 'profile-picker')
    const familyContext = {
      Cookie: familyLogin.cookie,
      'X-Session-Instance': familyLogin.session.sessionInstanceId,
      'X-Context-Version': familyLogin.session.contextVersion,
      'X-CSRF-Token': familyLogin.session.csrfToken,
    }
    check(
      await requester('/session', { headers: familyContext }),
      401,
      'session_required',
    )
    const discovery = check(
      await requester('/session', { family: true, headers: familyContext }),
      200,
    )
    assert.equal(JSON.parse(discovery.text).activeProfile, undefined)
    assert.equal(JSON.parse(discovery.text).managementProof, undefined)
    check(
      await requester('/profiles', { family: true, headers: familyContext }),
      403,
      'proof_required',
    )
    check(
      await requester('/profiles', {
        family: true,
        headers: { ...familyContext, 'X-Context-Version': '2' },
      }),
      409,
      'context_changed',
    )

    const pickerContext = {
      ...familyContext,
      'X-Management-Proof': familyLogin.managementProof.proof,
    }
    const roster = check(
      await requester('/profiles', { family: true, headers: pickerContext }),
      200,
    )
    assert.deepEqual(JSON.parse(roster.text), { profiles: [] })
    const key = randomUUID()
    const created = check(
      await post(
        '/profiles',
        { alias: 'Pudełko' },
        { ...pickerContext, 'Idempotency-Key': key },
        true,
      ),
      200,
    )
    const profile = JSON.parse(created.text)
    check(
      await post(
        '/session/profile',
        { profileId: profile.profileId },
        pickerContext,
        true,
      ),
      200,
    )
    const selected = check(
      await requester('/session', { family: true, headers: familyContext }),
      200,
    )
    assert.deepEqual(JSON.parse(selected.text).activeProfile, profile)
    assert.match(
      (await operator('family-revoke')).stdout,
      /QA family grant revoked/,
    )
    check(
      await requester('/session', { family: true, headers: familyContext }),
      401,
      'session_required',
    )
    check(
      await post(
        '/login',
        { email: familyEmail, password: originalPassword },
        {},
        true,
      ),
      401,
      'invalid_credentials',
    )
  } finally {
    await down()
    await Promise.all(
      [...delivered].map((file) =>
        rm(resolve(checkoutMailbox, file), { force: true }),
      ),
    )
  }
  assert.match((await status()).stdout, /TEST_ENV_STATUS=stopped/)
  assert.equal(await exists(env.tls.certificate), false)
  await assertReleased(env.runId)
  await assertStopped()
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
  PUDELKOWO_QA_FAMILY_ENROLLMENT: '1',
}

const faultDirectory = await mkdtemp(join(tmpdir(), 'pudelkowo-qa-faults-'))
const dependencySentinel = join('node_modules', '.qa-dependency-sentinel-' + id)

try {
  await mkdir('node_modules', { recursive: true })
  await writeFile(dependencySentinel, id, { flag: 'wx' })
  const unavailable = {
    DOCKER_CONTEXT: '',
    DOCKER_HOST: 'unix:///nonexistent-pudelkowo-qa-' + id + '.sock',
  }
  await assert.rejects(
    up({ ...environment, ...unavailable }),
    /Docker is unavailable/,
  )
  await assertStopped()
  console.log('Missing Docker leaves no running descriptor or owned process.')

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

  const initial = await readDescriptor()
  const ownedContainer = initial.services[1].container
  assert.deepEqual(await checkoutResources(ownedContainer), [])
  assert.equal(await readFile(dependencySentinel, 'utf8'), id)
  await mkdir('.ai/qa/test-env.lock')
  await assert.rejects(
    up({ ...environment, TEST_ENV_LOCK_WAIT_SECONDS: '0' }),
    /QA lock has no usable owner record.*rmdir \.ai\/qa\/test-env\.lock/,
  )
  assert.equal(await exists('.ai/qa/test-env.lock'), true)
  await rm('.ai/qa/test-env.lock', { recursive: true })
  await assertStopped()
  console.log(
    'An empty native lock remains untouched and reports manual recovery.',
  )

  await assert.rejects(
    up(
      {
        ...environment,
        npm_config_cache: join(faultDirectory, 'empty-npm-cache'),
        npm_config_offline: 'true',
      },
      ['--force-rebuild'],
    ),
    /npm ci failed.*npm registry access.*_logs.*npm config get cache/,
  )
  await assertStopped()
  assert.deepEqual(await checkoutResources(ownedContainer), [])
  assert.equal(await readFile(dependencySentinel, 'utf8'), id)
  console.log(
    'An empty offline npm cache reports registry guidance and leaves the checkout stopped.',
  )

  const toolDirectory = join(faultDirectory, 'toolchain')
  await mkdir(toolDirectory)
  await writeFile(
    join(toolDirectory, 'go'),
    '#!/bin/sh\nprintf "toolchain download failed\\n" >&2\nexit 1\n',
    { mode: 0o700 },
  )
  await assert.rejects(
    up({
      ...environment,
      PATH: [toolDirectory, process.env.PATH].join(delimiter),
    }),
    /Go toolchain is unavailable.*toolchain access/,
  )
  await assertStopped()
  assert.deepEqual(await checkoutResources(ownedContainer), [])
  console.log('An unavailable Go toolchain leaves no owned runtime.')

  const { stdout: goRoot } = await exec('go', ['env', 'GOROOT'], {
    cwd: 'backend',
  })
  await assert.rejects(
    up({
      ...environment,
      PATH: [join(goRoot.trim(), 'bin'), process.env.PATH].join(delimiter),
      GOTOOLCHAIN: 'local',
      GOMODCACHE: join(faultDirectory, 'empty-go-mod-cache'),
      GOPROXY: 'off',
    }),
    /Go module download failed.*Check.*module/i,
  )
  await assertStopped()
  assert.deepEqual(await checkoutResources(ownedContainer), [])
  assert.equal(await readFile(dependencySentinel, 'utf8'), id)
  console.log(
    'Uncached Go modules with GOPROXY disabled fail with guidance and leave the checkout stopped.',
  )

  const { stdout: realDocker } = await exec('sh', ['-c', 'command -v docker'])
  const hiddenOutput = 'qa-private-output-' + id
  await writeFile(
    join(faultDirectory, 'docker'),
    `#!/bin/sh
if [ "$1" = compose ]; then
  for argument do
    if [ "$argument" = pull ]; then
      printf '%s\\n' "$QA_TEST_PRIVATE_OUTPUT" >&2
      exit 1
    fi
  done
fi
exec "$QA_TEST_DOCKER" "$@"
`,
    { mode: 0o700 },
  )
  await assert.rejects(
    up({
      ...environment,
      PATH: [faultDirectory, process.env.PATH].join(delimiter),
      // A frontend install already succeeded before the failed Go build.
      // Reusing its stamp lets this script reach Docker even with npm offline.
      npm_config_cache: join(faultDirectory, 'empty-npm-cache'),
      npm_config_offline: 'true',
      QA_TEST_DOCKER: realDocker.trim(),
      QA_TEST_PRIVATE_OUTPUT: hiddenOutput,
    }),
    (error) => {
      assert.match(error.stderr, /QA PostgreSQL image pull failed.*registry/)
      assert.equal((error.stdout + error.stderr).includes(hiddenOutput), false)
      return true
    },
  )
  assert.equal(
    (await readFile('.ai/qa/test-env.log', 'utf8')).includes(hiddenOutput),
    false,
  )
  await assertStopped()
  assert.deepEqual(await checkoutResources(ownedContainer), [])
  assert.equal(await readFile(dependencySentinel, 'utf8'), id)
  console.log(
    'A failed image pull identifies the registry prerequisite and leaves no QA resources or private child output.',
  )

  // A stopped repository lease can be recovered. The independent live lock
  // above is deliberately left alone until that implementation releases it.
  await mkdir('.ai/qa/test-env.lock')
  await writeFile(
    '.ai/qa/test-env.lock/owner.json',
    JSON.stringify({
      pid: 2147483647,
      acquiredAt: '2021-01-01T00:00:00Z',
      source: fileURLToPath(new URL('../..', import.meta.url)),
      lease: 'pudelkowo-sqlite',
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
  await assert.rejects(
    up({ ...environment, VITE_FAMILY_ACCESS: 'true' }),
    /VITE_FAMILY_ACCESS=true requires --accounts/,
  )
  assert.equal((await readDescriptor()).runId, running.runId)
  const closedFamily = await fetch(api.url + '/api/v1/family-access/session')
  assert.equal(closedFamily.status, 404)
  assert.deepEqual(await closedFamily.json(), { code: 'enrollment_closed' })
  await assert.rejects(
    exec(process.execPath, [
      '.ai/scripts/test-env.mjs',
      'family-grant',
      'manager@no-accounts.test',
    ]),
    /Start the owned checkout QA environment with --accounts/,
  )
  assert.equal((await stat(running.credentialsFile)).mode & 0o777, 0o600)
  assert.equal((await stat(ownership)).mode & 0o777, 0o600)
  const password = /^TEST_POSTGRES_PASSWORD=(.+)$/m.exec(
    await readFile(running.credentialsFile, 'utf8'),
  )[1]
  const runtimeQuery = (sql) =>
    exec(
      'docker',
      [
        'exec',
        '-e',
        'PGPASSWORD',
        postgres.container,
        'psql',
        '-XAt',
        '-v',
        'ON_ERROR_STOP=1',
        '-h',
        '127.0.0.1',
        '-U',
        'pudelkowo_local_runtime',
        '-d',
        'pudelkowo',
        '-c',
        sql,
      ],
      { env: { ...process.env, PGPASSWORD: password } },
    )
  assert.equal(new URL(postgres.url).username, 'pudelkowo_local_runtime')
  const target = (await readFile('backend/db/local-target', 'utf8')).trim()
  const reviewedHistory = [
    '0',
    ...(await readdir('backend/db/migrations'))
      .map((file) => file.split('_')[0])
      .filter((revision) => revision <= target)
      .sort(),
  ].join('\n')
  assert.equal(
    (
      await runtimeQuery(
        'SELECT version_id FROM pudelkowo.goose_db_version ORDER BY id;',
      )
    ).stdout.trim(),
    reviewedHistory,
  )
  assert.equal(
    (
      await runtimeQuery(
        "SELECT EXISTS (SELECT FROM pg_catalog.pg_stat_activity WHERE usename='pudelkowo_local_runtime' AND pid <> pg_backend_pid());",
      )
    ).stdout.trim(),
    't',
  )
  await assert.rejects(
    runtimeQuery('SET ROLE pudelkowo_owner;'),
    /permission denied/,
  )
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

  await assert.rejects(down(unavailable), /Docker is unavailable/)
  assert.equal((await readDescriptor()).status, 'running')
  assert.equal(await exists(ownership), true)
  assert.equal((await fetch(fresh.services[0].url + '/readyz')).status, 200)
  console.log(
    'Teardown preserves the live descriptor when Docker is unavailable.',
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
  await assertNoQaProcesses()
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

  await up(environment)
  const damagedOwner = await readDescriptor()
  const ownershipBackup = '.ai/qa/test-env-owner.backup.json'
  assert.equal((await stat(ownershipBackup)).mode & 0o777, 0o600)
  const backupRecord = await readFile(ownershipBackup)
  await writeFile(ownership, '{')
  await writeFile(ownershipBackup, '{')
  try {
    await assert.rejects(down(), (error) => {
      assert.ok(error.stderr.includes(ownership))
      assert.ok(error.stderr.includes(ownershipBackup))
      assert.ok(error.stderr.includes(ownerLabel + '=<run-id>'))
      return true
    })
    assert.equal((await readDescriptor()).status, 'running')
  } finally {
    await writeFile(ownershipBackup, backupRecord)
  }
  await down()
  await assertStopped()
  assert.equal((await readDescriptor()).status, 'stopped')
  await assertReleased(damagedOwner.runId)
  assert.equal(await exists(ownershipBackup), false)
  console.log(
    'Teardown recovers its private ownership record after primary corruption.',
  )

  const before = await checkoutResources(postgres.container)
  assert.deepEqual(before, [])
  const collisions = [
    ['PUDELKOWO_QA_API_PORT', /QA API on port/],
    ['PUDELKOWO_QA_WEB_PORT', /QA web preview on port/],
    ['PUDELKOWO_QA_POSTGRES_PORT', /Could not start QA PostgreSQL on port/],
  ]
  for (const [setting, diagnostic] of collisions) {
    await assert.rejects(
      up({ ...environment, [setting]: String(external.address().port) }),
      diagnostic,
    )
    await assertStopped()
    assert.equal((await readDescriptor()).status, 'stopped')
    assert.deepEqual(await checkoutResources(postgres.container), before)
    assert.equal(await (await fetch(externalUrl)).text(), 'external listener')
  }
  assert.equal(
    (await query('SELECT value FROM qa_sentinel;')).stdout.trim(),
    id,
  )
  assert.equal(await readFile(dependencySentinel, 'utf8'), id)
  console.log(
    'API, web and PostgreSQL port collisions release partial resources and preserve the foreign listener and developer sentinel.',
  )

  // Simulate a verified operator rejecting its target after Compose is up.
  // Restoring the cached executable leaves the real checkout build intact.
  const migrate = '.ai/qa/migrate'
  const originalMigrate = migrate + '.check-original'
  await rename(migrate, originalMigrate)
  try {
    await writeFile(
      migrate,
      '#!/bin/sh\nprintf "%s\\n" "validate existing history for revision 20261208000000: injected failure" >&2\nexit 1\n',
      { mode: 0o700 },
    )
    await assert.rejects(
      up(environment),
      /validate existing history for revision 20261208000000: injected failure/,
    )
    await assertStopped()
    assert.deepEqual(await checkoutResources(postgres.container), before)
    assert.equal(
      (await query('SELECT value FROM qa_sentinel;')).stdout.trim(),
      id,
    )
  } finally {
    await rename(originalMigrate, migrate)
  }
  console.log(
    'A migration refusal stops QA before readiness and releases its partial Docker resources.',
  )

  await assertAccountWiring(environment, 'qa-' + id + '@classroom.test')
  console.log(
    'HTTPS account QA verified shared sign-in, reciprocal discovery, fixture grant and revocation, picker selection, reset and teardown.',
  )

  const service = '.ai/qa/service'
  const originalService = service + '.check-original'
  await rename(service, originalService)
  try {
    // A listener can pass schema readiness and still lack the family routes.
    // Reuse the account build so the launcher reaches this controlled binary.
    await writeFile(
      service,
      `#!/usr/bin/env node
import { createServer } from 'node:http'
const server = createServer((request, response) => {
  if (request.url === '/readyz') response.writeHead(200).end()
  else if (request.url === '/api/v1/access/session')
    response.writeHead(401, {'Cache-Control':'private, no-store'}).end('{"code":"session_required"}')
  else response.writeHead(404).end()
})
server.listen(Number(process.env.HTTP_ADDR.split(':').at(-1)), '127.0.0.1', () =>
  console.error(JSON.stringify({
    msg: 'service listener ready', address: '127.0.0.1:' + server.address().port,
  })),
)
process.stdin.resume()
process.stdin.on('end', () => server.close())
`,
      { mode: 0o700 },
    )
    await assert.rejects(
      up(environment, ['--accounts']),
      /QA API does not expose the required account routes over HTTPS/,
    )
    await assertStopped()
    assert.deepEqual(await checkoutResources(postgres.container), before)
  } finally {
    await rename(originalService, service)
  }
  console.log(
    'The family-aware QA preview refuses an otherwise ready API missing the family routes.',
  )

  await up({ ...environment, PUDELKOWO_QA_FAMILY_ENROLLMENT: '0' }, [
    '--accounts',
  ])
  assert.match((await status()).stdout, /TEST_ENV_STATUS=running/)
  const closedEnrollment = await readDescriptor()
  const closedCA = await readFile(closedEnrollment.tls.certificate)
  for (const family of [false, true]) {
    const reply = await qaRequest(closedEnrollment, closedCA, '/session', {
      family,
    })
    assert.equal(reply.status, 401)
    assert.deepEqual(JSON.parse(reply.text), { code: 'session_required' })
  }
  await down()
  await assertReleased(closedEnrollment.runId)
  console.log(
    'Closing family enrollment preserves both discovery routes on the HTTPS preview.',
  )
} finally {
  try {
    await down()
  } finally {
    try {
      await dev('down', '--volumes')
    } finally {
      external.close()
      await rm(dependencySentinel, { force: true })
      await rm(faultDirectory, { recursive: true, force: true })
    }
  }
}
