import { expect, it } from 'vitest'

import {
  ownsDeveloperContainer,
  ownsDeveloperVolume,
  readCheckoutPassword,
  readDeveloperAction,
  readDeveloperPostgresAddress,
} from '../../.ai/scripts/dev-env-config.mjs'

it.each([
  ['up'],
  ['migrate'],
  ['stop'],
  ['reset', '--discard-local-data'],
  ['down-to', '20261208000000'],
])('accepts the exact developer action %s', (action, value) => {
  const args = value === undefined ? [action] : [action, value]
  expect(readDeveloperAction(args)).toEqual({ action, value })
})

it.each([
  [[]],
  [['status']],
  [['up', '']],
  [['migrate', '--extra']],
  [['reset']],
  [['reset', '--volumes']],
  [['down-to']],
  [['down-to', '0']],
  [['down-to', '1e2']],
  [['down-to', '1', '2']],
])('rejects invalid action arguments %j', (args) => {
  expect(() => readDeveloperAction(args)).toThrow('Usage: dev-env.mjs')
})

it('preserves a checkout password and diagnoses malformed file contents without echoing them', () => {
  const path = '.ai/qa/dev-runtime.password'
  const password = 'a4'.repeat(24)
  expect(readCheckoutPassword(password + '\n', path)).toBe(password)
  expect(() =>
    readCheckoutPassword('unexpected-sensitive-value', path),
  ).toThrow(
    /^Invalid local password in \.ai\/qa\/dev-runtime\.password\. Restore the original checkout credentials\.$/,
  )
})

it.each([
  '127.0.0.1:0',
  '127.0.0.1:65536',
  '0.0.0.0:5432',
  '[::1]:5432',
  '127.0.0.1:',
])(
  'refuses a PostgreSQL address outside the supported endpoint %s',
  (address) =>
    expect(() => readDeveloperPostgresAddress(address)).toThrow(
      'missing an IPv4 loopback port',
    ),
)

it.each(['127.0.0.1:1', '127.0.0.1:65535'])(
  'accepts loopback endpoint %s',
  (address) => {
    expect(readDeveloperPostgresAddress(address)).toBe(address)
  },
)

const checkout = '/work/checkout'
const project = 'pudelkowo-dev-example'
const volume = project + '_postgres-data'
const projectLabels = { 'com.docker.compose.project': project }

it('accepts only the expected Compose project and volume key', () => {
  expect(
    ownsDeveloperVolume(
      { ...projectLabels, 'com.docker.compose.volume': 'postgres-data' },
      project,
    ),
  ).toBe(true)
  expect(
    ownsDeveloperVolume(
      { ...projectLabels, 'com.docker.compose.volume': 'other' },
      project,
    ),
  ).toBe(false)
  expect(
    ownsDeveloperVolume(
      {
        'com.docker.compose.project': 'neighbor',
        'com.docker.compose.volume': 'postgres-data',
      },
      project,
    ),
  ).toBe(false)
  expect(ownsDeveloperVolume(null, project)).toBe(false)
})

it('requires the expected checkout, service and mount for developer container ownership', () => {
  const labels = {
    ...projectLabels,
    'com.docker.compose.service': 'postgres',
    'com.docker.compose.project.working_dir': checkout,
  }
  const mount = { Name: volume, Destination: '/var/lib/postgresql' }
  const owns = (Labels, Mounts = [mount]) =>
    ownsDeveloperContainer(
      { Config: { Labels }, Mounts },
      project,
      checkout,
      volume,
    )
  expect(owns(labels)).toBe(true)
  expect(owns(null)).toBe(false)
  expect(owns({ ...labels, 'com.docker.compose.project': 'other' })).toBe(false)
  expect(owns({ ...labels, 'com.docker.compose.service': 'other' })).toBe(false)
  expect(
    owns({
      ...labels,
      'com.docker.compose.project.working_dir': '/work/other',
    }),
  ).toBe(false)
  expect(owns(labels, [])).toBe(false)
  expect(owns(labels, [{ ...mount, Name: 'other' }])).toBe(false)
  expect(owns(labels, [{ ...mount, Destination: '/tmp' }])).toBe(false)
})
