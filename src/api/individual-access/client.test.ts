import { afterEach, expect, it, vi } from 'vitest'
import { createAccessClient, type OwnSession } from './client'

export const fixtureSession: OwnSession = {
  sessionInstanceId: '30000000-0000-4000-8000-000000000001',
  accountId: '30000000-0000-4000-8000-000000000002',
  profileId: '30000000-0000-4000-8000-000000000003',
  contextVersion: '1',
  csrfToken: 'fixture-csrf',
  trustedDevice: false,
}
const signal = new AbortController().signal
const email = 'learner@example.test'
const password = 'Synthetic-password-31'
const proof = {
  scope: 'account-security',
  proof: 'fixture-proof',
  expiresAt: '2027-01-01T10:00:00Z',
} as const

function setup() {
  const fetch = vi.fn<(req: Request) => Promise<Response>>()
  vi.stubGlobal('fetch', fetch)
  vi.stubGlobal('window', { location: { origin: 'http://127.0.0.1:4183' } })
  const client = createAccessClient()
  return { fetch, client }
}

afterEach(() => vi.unstubAllGlobals())

it.each([
  ['enroll', 'enrollment'],
  ['resend', 'enrollment/resend'],
  ['recover', 'password-reset'],
] as const)('submits the email explicitly for %s', async (action, path) => {
  const { fetch, client } = setup()
  fetch.mockResolvedValue(new Response(null, { status: 202 }))
  expect(await client.email(action, email, signal)).toEqual({
    ok: true,
    value: true,
  })
  const req = fetch.mock.calls[0]![0]
  expect(new URL(req.url).pathname).toBe('/api/v1/access/' + path)
  expect(req.method).toBe('POST')
  expect(req.credentials).toBe('same-origin')
  expect(req.cache).toBe('no-store')
  expect(req.redirect).toBe('error')
  expect(req.referrerPolicy).toBe('no-referrer')
  expect(req.headers.get('x-access-request')).toBe('same-origin')
  expect(await req.json()).toEqual({ email })
})

it.each([
  ['activate', 'enrollment/activate'],
  ['reset', 'password-reset/complete'],
] as const)(
  'submits only the proof and password for %s',
  async (action, path) => {
    const { fetch, client } = setup()
    fetch.mockResolvedValue(new Response(null, { status: 204 }))
    expect(
      await client.complete(action, 'fixture-link', password, signal),
    ).toEqual({ ok: true, value: true })
    const req = fetch.mock.calls[0]![0]
    expect(new URL(req.url).pathname).toBe('/api/v1/access/' + path)
    expect(await req.json()).toEqual({
      challengeProof: 'fixture-link',
      newPassword: password,
    })
  },
)

it.each([
  [429, 'throttled', 'throttled'],
  [409, 'context_changed', 'changed'],
  [404, 'enrollment_closed', 'closed'],
  [400, 'invalid_challenge', 'challenge'],
  [400, 'password_rejected', 'password'],
  [400, 'invalid_request', 'unavailable'],
  [403, 'proof_required', 'proof'],
  [401, 'invalid_credentials', 'credentials'],
  [401, 'session_required', 'expired'],
  [401, undefined, 'unavailable'],
  [401, 'future_auth_failure', 'unavailable'],
  [409, 'future_conflict', 'unavailable'],
  [429, 'future_limit', 'unavailable'],
  [404, 'unavailable', 'unavailable'],
  [403, 'csrf_rejected', 'unavailable'],
  [503, undefined, 'unavailable'],
] as const)('reports HTTP %s / %s as %s', async (status, code, reason) => {
  const { fetch, client } = setup()
  fetch.mockResolvedValue(
    code ? Response.json({ code }, { status }) : new Response(null, { status }),
  )
  expect(await client.email('enroll', email, signal)).toEqual({
    ok: false,
    reason,
  })
})

it('closes on a failed network request', async () => {
  const { fetch, client } = setup()
  fetch.mockRejectedValue(new Error('fixture outage'))
  expect(await client.discover(signal)).toEqual({
    ok: false,
    reason: 'unavailable',
  })
})

it.each([
  null,
  'session',
  {},
  { ...fixtureSession, accountId: 'not-a-uuid' },
  { ...fixtureSession, contextVersion: 1 },
  { ...fixtureSession, contextVersion: '0' },
  { ...fixtureSession, trustedDevice: 'false' },
  { ...fixtureSession, csrfToken: null },
  { ...fixtureSession, csrfToken: 'bad\nheader' },
])('closes on a malformed session %#', async (data) => {
  const { fetch, client } = setup()
  fetch.mockResolvedValue(Response.json(data))
  expect(await client.discover(signal)).toEqual({
    ok: false,
    reason: 'unavailable',
  })
})

it('uses only the session from login and keeps discovery passive', async () => {
  const { fetch, client } = setup()
  fetch.mockResolvedValueOnce(
    Response.json({ session: fixtureSession, managementProof: proof }),
  )
  fetch.mockResolvedValueOnce(Response.json(fixtureSession))
  fetch.mockResolvedValueOnce(Response.json(null))
  expect(await client.login(email, password, false)).toEqual({
    ok: true,
    value: fixtureSession,
  })
  expect(await client.discover(signal)).toEqual({
    ok: true,
    value: fixtureSession,
  })
  expect(await client.login(email, password, false)).toEqual({
    ok: false,
    reason: 'unavailable',
  })
  const login = fetch.mock.calls[0]![0]
  expect(await login.json()).toEqual({
    email,
    password,
    trustDevice: false,
    requestManagementProof: false,
  })
  const read = fetch.mock.calls[1]![0]
  expect(read.method).toBe('GET')
  expect(read.headers.has('learner-activity')).toBe(false)
})

it.each([
  null,
  'proof',
  { ...proof, scope: 'picker' },
  { ...proof, proof: 1 },
  { ...proof, proof: 'a\nb' },
  { ...proof, expiresAt: null },
  { ...proof, expiresAt: 'yesterday' },
])('closes on malformed proof %#', async (data) => {
  const { fetch, client } = setup()
  fetch.mockResolvedValue(Response.json(data))
  expect(await client.confirm(fixtureSession, password, signal)).toEqual({
    ok: false,
    reason: 'unavailable',
  })
})

it('binds sensitive requests and activity to the current session', async () => {
  const { fetch, client } = setup()
  fetch.mockResolvedValueOnce(Response.json(proof))
  fetch.mockImplementation(async () => new Response(null, { status: 204 }))
  expect(await client.confirm(fixtureSession, password, signal)).toEqual({
    ok: true,
    value: proof,
  })
  expect(await client.revoke(fixtureSession, proof, password, signal)).toEqual({
    ok: true,
    value: true,
  })
  expect(await client.activity(fixtureSession, signal)).toEqual({
    ok: true,
    value: true,
  })
  expect(await client.logout(fixtureSession.sessionInstanceId)).toEqual({
    ok: true,
    value: true,
  })
  const [confirm, revoke, activity, exit] = fetch.mock.calls.map(
    ([req]) => req,
  ) as [Request, Request, Request, Request]
  for (const req of [confirm, revoke, activity]) {
    expect(req.headers.get('x-csrf-token')).toBe('fixture-csrf')
    expect(req.headers.get('x-context-version')).toBe('1')
    expect(req.headers.get('x-session-instance')).toBe(
      fixtureSession.sessionInstanceId,
    )
  }
  expect(confirm.headers.get('learner-activity')).toBe('interactive')
  expect(revoke.headers.get('learner-activity')).toBe('interactive')
  expect(revoke.headers.get('x-management-proof')).toBe(proof.proof)
  expect(await revoke.json()).toEqual({ currentPassword: password })
  expect(activity.headers.has('learner-activity')).toBe(false)
  expect(await activity.text()).toBe('')
  expect(exit.headers.get('x-session-instance')).toBe(
    fixtureSession.sessionInstanceId,
  )
  expect(exit.headers.has('x-csrf-token')).toBe(false)
  expect(await exit.text()).toBe('')
})
