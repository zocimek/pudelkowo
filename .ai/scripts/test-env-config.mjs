function integer(environment, name, fallback, max) {
  const raw = environment[name] ?? String(fallback)
  const value = Number(raw)
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(value) || value > max) {
    throw new Error(name + ' must be an integer from 0 to ' + max + '.')
  }
  return value
}

export function readTestEnvironmentSettings(environment) {
  return {
    web: integer(environment, 'PUDELKOWO_QA_WEB_PORT', 0, 65535),
    api: integer(environment, 'PUDELKOWO_QA_API_PORT', 0, 65535),
    postgres: integer(environment, 'PUDELKOWO_QA_POSTGRES_PORT', 0, 65535),
    ttl: integer(
      environment,
      'TEST_ENV_CACHE_TTL_SECONDS',
      600,
      Number.MAX_SAFE_INTEGER,
    ),
    backend: ['DB_MAX_CONNS', 'DB_PING_TIMEOUT', 'SHUTDOWN_TIMEOUT'].map(
      (name) => [name, environment[name] ?? null],
    ),
  }
}

function booleanSetting(environment, name, fallback) {
  const value = environment[name] ?? String(fallback)
  if (value !== 'false' && value !== 'true') {
    throw new Error(name + ' must be true or false.')
  }
  return value === 'true'
}

export function readTestAccountSettings(environment, accounts) {
  const individual = booleanSetting(
    environment,
    'VITE_INDIVIDUAL_ACCESS',
    accounts,
  )
  const familyAccess = booleanSetting(
    environment,
    'VITE_FAMILY_ACCESS',
    accounts,
  )
  if (individual !== accounts) {
    throw new Error('VITE_INDIVIDUAL_ACCESS must match --accounts.')
  }
  if (familyAccess && !accounts) {
    throw new Error('VITE_FAMILY_ACCESS=true requires --accounts.')
  }
  const familyEnrollment = environment.PUDELKOWO_QA_FAMILY_ENROLLMENT ?? '1'
  if (familyEnrollment !== '0' && familyEnrollment !== '1') {
    throw new Error('PUDELKOWO_QA_FAMILY_ENROLLMENT must be 0 or 1.')
  }
  return { accounts, familyAccess, familyEnrollment }
}

const runId = (value) =>
  typeof value === 'string' && /^[a-f0-9]{32}$/.test(value)

export function ownsTestEnvironment(owner, checkout) {
  return Boolean(
    owner &&
    owner.checkout === checkout &&
    runId(owner.id) &&
    runId(owner.token) &&
    owner.project === 'pudelkowo-qa-' + checkout + '-' + owner.id,
  )
}

function healthyPort(port) {
  return Number.isInteger(port) && port > 0 && port <= 65535
}

export function canReuseTestEnvironment(owner, descriptor, expected) {
  return (
    matchesTestEnvironment(owner, descriptor, expected.checkout) &&
    !expected.force &&
    owner.daemon === expected.daemon &&
    owner.build === expected.build &&
    owner.settings === expected.settings &&
    expected.now >= Date.parse(descriptor.startedAt) &&
    expected.now - Date.parse(descriptor.startedAt) < expected.ttl * 1000
  )
}

export function matchesTestEnvironment(owner, descriptor, checkout) {
  if (
    !ownsTestEnvironment(owner, checkout) ||
    !descriptor ||
    descriptor.status !== 'running' ||
    descriptor.startedByThisRepo !== true ||
    descriptor.runId !== owner.id ||
    descriptor.browser?.provider !== 'agent-browser' ||
    descriptor.browser.installed !== true ||
    Boolean(descriptor.accounts) !== Boolean(owner.accounts) ||
    (owner.accounts && !/^[A-Za-z0-9+/]{43}=$/.test(descriptor.tls?.spki ?? ''))
  ) {
    return false
  }

  const endpoints = owner.endpoints
  if (
    !endpoints ||
    ![endpoints.web, endpoints.api, endpoints.postgres].every(healthyPort)
  )
    return false

  if (!Array.isArray(descriptor.services) || descriptor.services.length !== 2)
    return false
  const [api, postgres] = descriptor.services
  const scheme = owner.accounts ? 'https://' : 'http://'
  const loopback = '127.0.0.1'
  return (
    descriptor.app?.port === endpoints.web &&
    descriptor.baseUrl === scheme + loopback + ':' + endpoints.web &&
    api?.type === 'api' &&
    api.url === 'http://' + loopback + ':' + endpoints.api &&
    api.port === endpoints.api &&
    api.host === loopback &&
    api.healthPath === '/readyz' &&
    postgres?.type === 'postgres' &&
    postgres.host === loopback &&
    postgres.port === endpoints.postgres &&
    postgres.container === owner.project + '-postgres-1'
  )
}

export function readLockWaitSeconds(environment) {
  return integer(environment, 'TEST_ENV_LOCK_WAIT_SECONDS', 300, 3600)
}

const usage =
  'Usage: test-env-up.sh [--accounts [--session-idle <seconds>]] [--force] [--force-rebuild], test-env-status.sh or test-env-down.sh'

function readSessionIdle(value) {
  const seconds = Number(value)
  if (!/^\d{1,4}$/.test(value ?? '') || seconds < 60 || seconds > 1800) {
    throw new Error(
      '--session-idle must be an integer from 60 to 1800 seconds.',
    )
  }
  return seconds
}

export function readUpOptions(flags) {
  const options = {
    accounts: false,
    force: false,
    forceRebuild: false,
    sessionIdle: null,
  }
  const booleans = {
    '--accounts': 'accounts',
    '--force': 'force',
    '--force-rebuild': 'forceRebuild',
  }
  const seen = new Set()
  for (let index = 0; index < flags.length; index++) {
    const flag = flags[index]
    if (
      seen.has(flag) ||
      (!Object.hasOwn(booleans, flag) && flag !== '--session-idle')
    )
      throw new Error(usage)
    seen.add(flag)
    if (flag === '--session-idle') {
      options.sessionIdle = readSessionIdle(flags[++index])
    } else {
      options[booleans[flag]] = true
    }
  }
  if (options.sessionIdle !== null && !options.accounts)
    throw new Error('--session-idle requires --accounts.')
  return options
}

export function readTestEnvironmentAction([action, ...flags]) {
  if (action === 'status' && flags.length === 0) return 'status'
  if (
    (action === 'down' && flags.length === 0) ||
    (action === 'up' &&
      flags.length === 1 &&
      ['--down', '--stop'].includes(flags[0]))
  )
    return 'down'
  if (action === 'up') {
    readUpOptions(flags)
    return 'up'
  }
  throw new Error(usage)
}

export function isStaleCheckoutLock(owner, checkout, processAlive, started) {
  return Boolean(
    owner &&
    owner.lease === 'pudelkowo-sqlite' &&
    owner.source === checkout &&
    (!processAlive ||
      (owner.started && started !== null && owner.started !== started)),
  )
}

export function fingerprintFileList(nulSeparatedPaths) {
  return [...new Set(nulSeparatedPaths.split('\0').filter(Boolean))].sort()
}
