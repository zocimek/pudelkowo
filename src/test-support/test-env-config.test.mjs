import { describe, expect, it } from 'vitest'

import {
  canReuseTestEnvironment,
  fingerprintFileList,
  isStaleCheckoutLock,
  ownsTestEnvironment,
  readLockWaitSeconds,
  readTestAccountSettings,
  readUpOptions,
  readTestEnvironmentAction,
  readTestEnvironmentSettings,
} from '../../.ai/scripts/test-env-config.mjs'

describe('QA environment overrides', () => {
  it('defaults to ephemeral loopback ports and leaves Go settings at service defaults', () => {
    expect(readTestEnvironmentSettings({})).toEqual({
      web: 0,
      api: 0,
      postgres: 0,
      ttl: 600,
      backend: [
        ['DB_MAX_CONNS', null],
        ['DB_PING_TIMEOUT', null],
        ['SHUTDOWN_TIMEOUT', null],
      ],
    })
  })

  it('accepts explicit ports, disabling reuse and unchanged service duration syntax', () => {
    expect(
      readTestEnvironmentSettings({
        PUDELKOWO_QA_WEB_PORT: '65535',
        PUDELKOWO_QA_API_PORT: '1',
        PUDELKOWO_QA_POSTGRES_PORT: '55435',
        TEST_ENV_CACHE_TTL_SECONDS: '0',
        DB_MAX_CONNS: '5',
        DB_PING_TIMEOUT: '750ms',
        SHUTDOWN_TIMEOUT: '5s',
      }),
    ).toEqual({
      web: 65535,
      api: 1,
      postgres: 55435,
      ttl: 0,
      backend: [
        ['DB_MAX_CONNS', '5'],
        ['DB_PING_TIMEOUT', '750ms'],
        ['SHUTDOWN_TIMEOUT', '5s'],
      ],
    })
  })

  it.each(['', '-1', '44.5', '0x10', '65536', '9007199254740992'])(
    'reports the setting for an invalid port %j',
    (port) => {
      expect(() =>
        readTestEnvironmentSettings({ PUDELKOWO_QA_API_PORT: port }),
      ).toThrow('PUDELKOWO_QA_API_PORT must be an integer from 0 to 65535.')
    },
  )
})

describe('QA account shell settings', () => {
  it.each([
    [
      {},
      false,
      { accounts: false, familyAccess: false, familyEnrollment: '1' },
    ],
    [{}, true, { accounts: true, familyAccess: true, familyEnrollment: '1' }],
    [
      { VITE_INDIVIDUAL_ACCESS: 'false', VITE_FAMILY_ACCESS: 'false' },
      false,
      { accounts: false, familyAccess: false, familyEnrollment: '1' },
    ],
    [
      { VITE_INDIVIDUAL_ACCESS: 'true', VITE_FAMILY_ACCESS: 'true' },
      true,
      { accounts: true, familyAccess: true, familyEnrollment: '1' },
    ],
    [
      { VITE_FAMILY_ACCESS: 'false', PUDELKOWO_QA_FAMILY_ENROLLMENT: '0' },
      true,
      { accounts: true, familyAccess: false, familyEnrollment: '0' },
    ],
    [
      { PUDELKOWO_QA_FAMILY_ENROLLMENT: '0' },
      true,
      { accounts: true, familyAccess: true, familyEnrollment: '0' },
    ],
  ])('normalizes %j with --accounts=%s', (environment, accounts, expected) => {
    expect(readTestAccountSettings(environment, accounts)).toEqual(expected)
  })

  it.each([
    [
      { VITE_FAMILY_ACCESS: 'true' },
      false,
      'VITE_FAMILY_ACCESS=true requires --accounts.',
    ],
    [
      { VITE_INDIVIDUAL_ACCESS: 'true' },
      false,
      'VITE_INDIVIDUAL_ACCESS must match --accounts.',
    ],
    [
      { VITE_INDIVIDUAL_ACCESS: 'false', VITE_FAMILY_ACCESS: 'false' },
      true,
      'VITE_INDIVIDUAL_ACCESS must match --accounts.',
    ],
    [
      { VITE_INDIVIDUAL_ACCESS: '1' },
      true,
      'VITE_INDIVIDUAL_ACCESS must be true or false.',
    ],
    [
      { VITE_FAMILY_ACCESS: '' },
      true,
      'VITE_FAMILY_ACCESS must be true or false.',
    ],
    [
      { PUDELKOWO_QA_FAMILY_ENROLLMENT: 'false' },
      true,
      'PUDELKOWO_QA_FAMILY_ENROLLMENT must be 0 or 1.',
    ],
  ])('rejects %j with --accounts=%s', (environment, accounts, message) => {
    expect(() => readTestAccountSettings(environment, accounts)).toThrow(
      message,
    )
  })
})

describe('QA runtime reuse', () => {
  const checkout = 'fixturecheckout'
  const id = 'a'.repeat(32)
  const project = 'pudelkowo-qa-fixturecheckout-' + id
  const now = Date.parse('2026-01-02T03:04:05Z')
  const expected = {
    force: false,
    checkout,
    daemon: 'daemon',
    build: 'current-build',
    settings: 'current-settings',
    now,
    ttl: 600,
  }
  const owner = {
    checkout,
    daemon: 'daemon',
    build: 'current-build',
    settings: 'current-settings',
    id,
    token: 'b'.repeat(32),
    project,
    endpoints: { web: 3001, api: 3002, postgres: 3003 },
  }
  const descriptor = {
    status: 'running',
    startedByThisRepo: true,
    startedAt: '2026-01-02T03:04:00Z',
    runId: id,
    browser: { provider: 'agent-browser', installed: true },
    app: { port: 3001 },
    baseUrl: 'http://127.0.0.1:3001',
    services: [
      {
        type: 'api',
        url: 'http://127.0.0.1:3002',
        port: 3002,
        host: '127.0.0.1',
        healthPath: '/readyz',
      },
      {
        type: 'postgres',
        host: '127.0.0.1',
        port: 3003,
        container: project + '-postgres-1',
      },
    ],
  }

  it('accepts a current same-checkout descriptor with the privately recorded endpoints', () => {
    expect(ownsTestEnvironment(owner, checkout)).toBe(true)
    expect(canReuseTestEnvironment(owner, descriptor, expected)).toBe(true)
  })

  it('accepts HTTPS only for an explicitly owned account environment', () => {
    const accountsOwner = { ...owner, accounts: true }
    const accountsDescriptor = {
      ...descriptor,
      accounts: true,
      baseUrl: 'https://127.0.0.1:3001',
      tls: { spki: 'A'.repeat(43) + '=' },
    }
    expect(
      canReuseTestEnvironment(accountsOwner, accountsDescriptor, expected),
    ).toBe(true)
    expect(canReuseTestEnvironment(owner, accountsDescriptor, expected)).toBe(
      false,
    )
    expect(canReuseTestEnvironment(accountsOwner, descriptor, expected)).toBe(
      false,
    )
    expect(
      canReuseTestEnvironment(
        accountsOwner,
        { ...accountsDescriptor, baseUrl: descriptor.baseUrl },
        expected,
      ),
    ).toBe(false)
    expect(
      canReuseTestEnvironment(
        accountsOwner,
        { ...accountsDescriptor, tls: undefined },
        expected,
      ),
    ).toBe(false)
  })

  it.each([
    null,
    { ...owner, checkout: 'foreign' },
    { ...owner, id: 'foreign' },
    { ...owner, id: [id] },
    { ...owner, token: '' },
    { ...owner, project: 'pudelkowo-dev' },
  ])('rejects invalid private ownership %j', (record) => {
    expect(ownsTestEnvironment(record, checkout)).toBe(false)
    expect(canReuseTestEnvironment(record, descriptor, expected)).toBe(false)
  })

  it.each([
    { force: true },
    { daemon: 'other' },
    { build: 'old' },
    { settings: 'old' },
    { now: now - 60_000 },
    { now: now + 600_000 },
    { ttl: 0 },
  ])('rejects reuse after setup or freshness changes %j', (changes) => {
    expect(
      canReuseTestEnvironment(owner, descriptor, { ...expected, ...changes }),
    ).toBe(false)
  })

  it.each([
    null,
    { ...descriptor, status: 'stopped' },
    { ...descriptor, startedByThisRepo: false },
    { ...descriptor, runId: 'old' },
    { ...descriptor, browser: null },
    { ...descriptor, browser: { provider: 'agent-browser', installed: false } },
    { ...descriptor, startedAt: 'invalid' },
    { ...descriptor, app: null },
    { ...descriptor, app: { port: 3004 } },
    { ...descriptor, baseUrl: 'http://127.0.0.1:3001/lab' },
    { ...descriptor, baseUrl: 'https://other.invalid:3001' },
    { ...descriptor, services: {} },
    { ...descriptor, services: [] },
  ])('rejects stale or malformed public descriptor %j', (record) => {
    expect(canReuseTestEnvironment(owner, record, expected)).toBe(false)
  })

  it.each([
    [null, descriptor.services[1]],
    [{ ...descriptor.services[0], type: 'foreign' }, descriptor.services[1]],
    [
      { ...descriptor.services[0], url: 'http://other.invalid:3002' },
      descriptor.services[1],
    ],
    [{ ...descriptor.services[0], port: 3004 }, descriptor.services[1]],
    [
      { ...descriptor.services[0], host: 'other.invalid' },
      descriptor.services[1],
    ],
    [
      { ...descriptor.services[0], healthPath: '/livez' },
      descriptor.services[1],
    ],
    [descriptor.services[0], null],
    [descriptor.services[0], { ...descriptor.services[1], type: 'foreign' }],
    [
      descriptor.services[0],
      { ...descriptor.services[1], host: 'other.invalid' },
    ],
    [descriptor.services[0], { ...descriptor.services[1], port: 3004 }],
    [descriptor.services[0], { ...descriptor.services[1], container: 'other' }],
  ])('rejects unmatched API or PostgreSQL service entries', (api, postgres) => {
    expect(
      canReuseTestEnvironment(
        owner,
        { ...descriptor, services: [api, postgres] },
        expected,
      ),
    ).toBe(false)
  })

  it.each([
    null,
    { web: '3001', api: 3002, postgres: 3003 },
    { web: 0, api: 3002, postgres: 3003 },
    { web: 65536, api: 3002, postgres: 3003 },
  ])('rejects invalid recorded endpoint ports %j', (endpoints) => {
    expect(
      canReuseTestEnvironment({ ...owner, endpoints }, descriptor, expected),
    ).toBe(false)
  })
})

describe('QA lifecycle input decisions', () => {
  it.each([
    [['up'], 'up'],
    [['up', '--accounts'], 'up'],
    [['status'], 'status'],
    [['up', '--force'], 'up'],
    [['up', '--force-rebuild', '--force'], 'up'],
    [['up', '--stop'], 'down'],
    [['up', '--down'], 'down'],
    [['up', '--accounts', '--session-idle', '120'], 'up'],
    [['down'], 'down'],
  ])('normalizes %j', (args, action) => {
    expect(readTestEnvironmentAction(args)).toBe(action)
  })

  it.each([
    [[]],
    [['unknown']],
    [['status', '--accounts']],
    [['up', '--unexpected']],
    [['down', '--force']],
    [['up', '--down', '--force']],
    [['up', '--accounts', '--session-idle', '120', '--session-idle', '90']],
    [['up', '--accounts', '--accounts']],
  ])('reports usage for %j', (args) => {
    expect(() => readTestEnvironmentAction(args)).toThrow('Usage:')
  })

  it('reads the optional QA session idle window as an integer from 60 to 1800 seconds', () => {
    expect(readUpOptions([])).toEqual({
      accounts: false,
      force: false,
      forceRebuild: false,
      sessionIdle: null,
    })
    expect(
      readUpOptions(['--force', '--accounts', '--session-idle', '120']),
    ).toEqual({
      accounts: true,
      force: true,
      forceRebuild: false,
      sessionIdle: 120,
    })
    expect(
      readUpOptions(['--accounts', '--session-idle', '60']).sessionIdle,
    ).toBe(60)
    expect(
      readUpOptions(['--accounts', '--session-idle', '1800']).sessionIdle,
    ).toBe(1800)
  })

  it.each([
    ['59'],
    ['1801'],
    ['0'],
    ['-60'],
    ['90.5'],
    ['1e2'],
    ['+120'],
    [' 120'],
    ['abc'],
    ['999999999999999999999'],
    [undefined],
  ])('rejects the session idle value %j with a clear error', (value) => {
    const flags = ['--accounts', '--session-idle']
    if (value !== undefined) flags.push(value)
    expect(() => readUpOptions(flags)).toThrow(
      '--session-idle must be an integer from 60 to 1800 seconds.',
    )
  })

  it('requires account QA for a shortened session idle window', () => {
    expect(() => readUpOptions(['--session-idle', '120'])).toThrow(
      '--session-idle requires --accounts.',
    )
  })

  it('reports usage for unknown up flags', () => {
    expect(() => readUpOptions(['--accounts', '--unexpected'])).toThrow(
      'Usage:',
    )
  })

  it.each(['constructor', 'toString', '__proto__', 'hasOwnProperty'])(
    'rejects the inherited object property %j as an up flag',
    (flag) => {
      expect(() => readUpOptions([flag])).toThrow('Usage:')
    },
  )

  it('lets operators extend lock wait for a slow cold build', () => {
    expect(readLockWaitSeconds({})).toBe(300)
    expect(readLockWaitSeconds({ TEST_ENV_LOCK_WAIT_SECONDS: '900' })).toBe(900)
    expect(() =>
      readLockWaitSeconds({ TEST_ENV_LOCK_WAIT_SECONDS: '3601' }),
    ).toThrow('TEST_ENV_LOCK_WAIT_SECONDS must be an integer from 0 to 3600.')
  })

  it('only recovers a dead or replaced owner within this checkout’s serialized lock protocol', () => {
    const owner = { lease: 'pudelkowo-sqlite', source: '/qa', started: 'first' }
    expect(isStaleCheckoutLock(null, '/qa', false, null)).toBe(false)
    expect(isStaleCheckoutLock({ source: '/qa' }, '/qa', false, null)).toBe(
      false,
    )
    expect(isStaleCheckoutLock(owner, '/foreign', false, null)).toBe(false)
    expect(isStaleCheckoutLock(owner, '/qa', false, null)).toBe(true)
    expect(
      isStaleCheckoutLock({ ...owner, started: null }, '/qa', true, null),
    ).toBe(false)
    expect(isStaleCheckoutLock(owner, '/qa', true, null)).toBe(false)
    expect(isStaleCheckoutLock(owner, '/qa', true, 'first')).toBe(false)
    expect(isStaleCheckoutLock(owner, '/qa', true, 'second')).toBe(true)
  })

  it('sorts duplicate Git input files and preserves spaces in names', () => {
    expect(fingerprintFileList('src/z\0src/file with spaces\0src/z\0')).toEqual(
      ['src/file with spaces', 'src/z'],
    )
    expect(fingerprintFileList('')).toEqual([])
  })
})
