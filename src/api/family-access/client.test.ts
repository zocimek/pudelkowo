// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { canonicalAlias, createFamilyClient } from './client'

const fetch = vi.fn<(request: Request) => Promise<Response>>()
const session = {
  sessionInstanceId: '30000000-0000-4000-8000-000000000001',
  accountId: '30000000-0000-4000-8000-000000000002',
  contextVersion: '1',
  csrfToken: 'synthetic-csrf',
  trustedDevice: false,
}
const profile = {
  profileId: '30000000-0000-4000-8000-000000000003',
  alias: 'Luna',
}
const managementProof = {
  proof: 'synthetic-picker',
  scope: 'profile-picker' as const,
  expiresAt: '2026-12-09T12:05:00Z',
}

const signal = new AbortController().signal
const unavailable = { ok: false, reason: 'unavailable' }

beforeEach(() => vi.stubGlobal('fetch', fetch))
afterEach(() => {
  fetch.mockReset()
  vi.unstubAllGlobals()
})

it('validates raw alias length and code points before trimming ASCII spaces', () => {
  expect(canonicalAlias('  Łuna ✨  ')).toBe('Łuna ✨')
  expect(canonicalAlias('🚀'.repeat(40))).toBe('🚀'.repeat(40))
  expect(canonicalAlias('  A\u{E000}\u{10FFFF}  ')).toBe('A\u{E000}\u{10FFFF}')
  for (const invalid of [
    ' ' + '🚀'.repeat(40),
    '\tLuna',
    'A\u200dB',
    'A\u00a0B',
    'A\u0085B',
    'A\ufeffB',
    '\u0301',
    '\u{E000}',
    '\uD800',
    '  ',
  ]) {
    expect(canonicalAlias(invalid)).toBeUndefined()
  }
})

it('decodes aliases without requiring the browser to recognize a visible character category', async () => {
  const { discover, list } = createFamilyClient()
  const future = { ...profile, alias: '\u{10FFFF}' }
  const privateUse = { ...profile, alias: 'A\u{E000}' }
  fetch.mockResolvedValueOnce(
    Response.json({ ...session, activeProfile: future }),
  )
  expect(await discover(signal)).toEqual({
    ok: true,
    value: { ...session, activeProfile: future },
  })
  fetch.mockResolvedValueOnce(Response.json({ profiles: [privateUse, future] }))
  expect(await list({ session, managementProof }, signal)).toEqual({
    ok: true,
    value: [privateUse, future],
  })
})

it('submits the activation decision with the verified mailbox challenge', async () => {
  fetch.mockResolvedValue(new Response(null, { status: 204 }))
  expect(
    await createFamilyClient().activate(
      'synthetic-link',
      'synthetic-password',
      'family',
      signal,
    ),
  ).toEqual({ ok: true, value: true })
  const req = fetch.mock.calls[0]![0]
  expect(new URL(req.url).pathname).toBe(
    '/api/v1/family-access/enrollment/activate',
  )
  expect(req.headers.get('x-access-request')).toBe('same-origin')
  expect(req.credentials).toBe('same-origin')
  expect(req.referrerPolicy).toBe('no-referrer')
  expect(await req.json()).toEqual({
    challengeProof: 'synthetic-link',
    newPassword: 'synthetic-password',
    accountKind: 'family',
  })
})

it.each([
  [403, 'family_not_authorized', 'unauthorized'],
  [403, 'profile_denied', 'denied'],
  [409, 'idempotency_conflict', 'conflict'],
  [401, 'session_required', 'unavailable'],
  [403, 'session_required', 'unavailable'],
  [401, 'invalid_credentials', 'credentials'],
  [401, 'unexpected', 'unavailable'],
  [409, 'context_changed', 'changed'],
  [403, 'proof_required', 'proof'],
  [429, 'throttled', 'throttled'],
  [400, 'invalid_challenge', 'challenge'],
  [404, 'enrollment_closed', 'closed'],
])(
  'maps %s %s to %s without forwarding problem text',
  async (status, code, reason) => {
    fetch.mockResolvedValue(
      Response.json({ code, detail: 'private value' }, { status }),
    )
    expect(await createFamilyClient().discover(signal)).toEqual({
      ok: false,
      reason,
    })
  },
)

it('returns only the cookie session and its authorized selected alias from discovery', async () => {
  const { discover } = createFamilyClient()
  fetch.mockResolvedValueOnce(
    Response.json({ ...session, profiles: [profile], managementProof }),
  )
  expect(await discover(signal)).toEqual({ ok: true, value: session })
  fetch.mockResolvedValueOnce(
    Response.json({
      ...session,
      activeProfile: { ...profile, other: 'ignored' },
    }),
  )
  expect(await discover(signal)).toEqual({
    ok: true,
    value: { ...session, activeProfile: profile },
  })
  expect(
    fetch.mock.calls.map(([r]) => [r.method, [...r.headers.keys()]]),
  ).toEqual([
    ['GET', []],
    ['GET', []],
  ])
})

it.each([
  null,
  {},
  { ...session, contextVersion: '9223372036854775808' },
  { ...session, activeProfile: null },
  { ...session, profileId: profile.profileId },
  { ...session, activeProfile: { ...profile, profileId: 'invalid' } },
  { ...session, activeProfile: { ...profile, alias: 0 } },
  { ...session, activeProfile: { ...profile, alias: ' untrimmed' } },
  { ...session, activeProfile: { ...profile, alias: '' } },
  { ...session, activeProfile: { ...profile, alias: 'A\u200dB' } },
  { ...session, activeProfile: { ...profile, alias: 'A\u2028B' } },
  { ...session, activeProfile: { ...profile, alias: 'A\ud800B' } },
  { ...session, activeProfile: { ...profile, alias: '🚀'.repeat(41) } },
])('fails closed on malformed cookie-session payload %#', async (payload) => {
  fetch.mockResolvedValue(Response.json(payload))
  expect(await createFamilyClient().discover(signal)).toEqual(unavailable)
})

it.each([
  {},
  { session: { ...session, activeProfile: profile }, managementProof },
  { session },
  {
    session,
    managementProof: { ...managementProof, scope: 'account-security' },
  },
  { session, managementProof: { ...managementProof, proof: 0 } },
  { session, managementProof: { ...managementProof, proof: 'white space' } },
  { session, managementProof: { ...managementProof, expiresAt: 0 } },
  { session, managementProof: { ...managementProof, expiresAt: 'bad-date' } },
  { session: { ...session, contextVersion: '2' }, managementProof },
])('rejects unusable family sign-in authority %#', async (payload) => {
  fetch.mockResolvedValue(Response.json({ accountKind: 'family', ...payload }))
  expect(
    await createFamilyClient().login(
      'fixture@example.test',
      'synthetic',
      false,
    ),
  ).toEqual(unavailable)
})

it.each([
  null,
  {},
  { accountKind: 'other', session },
  { accountKind: 'individual', session: null },
  { accountKind: 'individual', session },
  {
    accountKind: 'individual',
    session: {
      ...session,
      profileId: profile.profileId,
      contextVersion: '9223372036854775808',
    },
  },
  {
    accountKind: 'individual',
    session: {
      ...session,
      profileId: profile.profileId,
      activeProfile: profile,
    },
  },
  {
    accountKind: 'individual',
    session: { ...session, profileId: profile.profileId },
    managementProof,
  },
])('fails closed on a malformed account-kind union %#', async (payload) => {
  fetch.mockResolvedValue(Response.json(payload))
  expect(
    await createFamilyClient().login(
      'fixture@example.test',
      'synthetic',
      false,
    ),
  ).toEqual(unavailable)
})

it('decodes an authorized individual session through the same sign-in endpoint', async () => {
  const individual = {
    accountKind: 'individual',
    session: { ...session, profileId: profile.profileId },
  }
  fetch.mockResolvedValue(Response.json(individual))
  expect(
    await createFamilyClient().login(
      'fixture@example.test',
      'synthetic',
      false,
    ),
  ).toEqual({ ok: true, value: individual })
  const req = fetch.mock.calls[0]![0]
  expect(new URL(req.url).pathname).toBe('/api/v1/family-access/login')
  expect(await req.json()).toEqual({
    email: 'fixture@example.test',
    password: 'synthetic',
    trustDevice: false,
  })
})

it('derives sign-in and discovery deadlines from the response headers', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2030-01-01T00:00:00Z'))
  const start = Date.now()
  const startMono = performance.now()
  const headers = {
    'Session-Expires-At': '2026-12-09T12:30:00Z',
    Date: 'Wed, 09 Dec 2026 12:00:00 GMT',
  }
  const individual = {
    accountKind: 'individual',
    session: { ...session, profileId: profile.profileId },
  }
  fetch.mockImplementation(async (req) => {
    // Transit time and client clock skew must not move the derived deadline.
    vi.advanceTimersByTime(5_000)
    return new URL(req.url).pathname === '/api/v1/family-access/session'
      ? Response.json(session, { headers })
      : Response.json(individual, { headers })
  })
  const client = createFamilyClient()
  const login = await client.login('fixture@example.test', 'synthetic', false)
  const found = await client.discover(signal)
  vi.useRealTimers()
  // Date carries whole seconds, so one second is given back.
  const remaining = 30 * 60_000 - 1000
  expect(login).toEqual({
    ok: true,
    value: individual,
    deadline: { wall: start + remaining, mono: startMono + remaining },
  })
  // Discovery is sent after sign-in, so its deadline starts 5 s later.
  expect(found).toEqual({
    ok: true,
    value: session,
    deadline: {
      wall: start + 5_000 + remaining,
      mono: startMono + 5_000 + remaining,
    },
  })
})

it('signs in without a deadline when the headers do not establish one', async () => {
  const individual = {
    accountKind: 'individual',
    session: { ...session, profileId: profile.profileId },
  }
  fetch.mockResolvedValue(
    Response.json(individual, { headers: { 'Session-Expires-At': 'soon' } }),
  )
  expect(
    await createFamilyClient().login(
      'fixture@example.test',
      'synthetic',
      false,
    ),
  ).toEqual({ ok: true, value: individual })
})

it('distinguishes malformed payloads and network failure from session absence', async () => {
  const { discover } = createFamilyClient()
  fetch.mockResolvedValueOnce(
    Response.json({ code: 'session_required' }, { status: 401 }),
  )
  expect(await discover(signal)).toEqual({ ok: false, reason: 'expired' })
  fetch.mockResolvedValueOnce(new Response('broken', { status: 401 }))
  fetch.mockRejectedValueOnce(new Error('offline'))
  expect(await discover(signal)).toEqual(unavailable)
  expect(await discover(signal)).toEqual(unavailable)
})

it('requires a valid roster and validates the response to create', async () => {
  const api = createFamilyClient()
  const access = { session, managementProof }
  for (const bad of [null, {}, { profiles: [null] }]) {
    fetch.mockResolvedValueOnce(Response.json(bad))
    expect(await api.list(access, signal)).toEqual(unavailable)
  }
  fetch.mockResolvedValueOnce(Response.json({ profiles: [profile] }))
  expect(await api.list(access, signal)).toEqual({ ok: true, value: [profile] })
  fetch.mockResolvedValueOnce(Response.json({}))
  expect(
    await api.create(access, 'Luna', session.accountId, false, signal),
  ).toEqual(unavailable)
  fetch.mockResolvedValueOnce(Response.json(profile))
  expect(
    await api.create(access, 'Luna', session.accountId, true, signal),
  ).toEqual({ ok: true, value: profile })
  const request = fetch.mock.calls[3]![0]
  expect(request.headers.get('x-management-proof')).toBe(managementProof.proof)
  expect(request.headers.get('x-csrf-token')).toBeNull()
  expect(request.headers.get('learner-activity')).toBeNull()
  expect(fetch.mock.calls[4]![0].headers.get('learner-activity')).toBe(
    'interactive',
  )
  expect(fetch.mock.calls[5]![0].headers.get('learner-activity')).toBeNull()
})
