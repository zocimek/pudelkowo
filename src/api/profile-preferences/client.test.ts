import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createPreferencesClient } from './client'

const context = {
  sessionInstanceId: '00000000-0000-4000-8000-000000000033',
  contextVersion: '19',
  csrfToken: 'synthetic-context-token',
}
const signal = new AbortController().signal

beforeEach(() =>
  vi.stubGlobal('window', { location: { origin: 'https://example.test' } }),
)
afterEach(() => vi.unstubAllGlobals())

it('uses scoped, non-cacheable GET and POST without a request target', async () => {
  const fetch = vi.fn<(request: Request) => Promise<Response>>()
  fetch
    .mockResolvedValueOnce(Response.json({}))
    .mockResolvedValueOnce(Response.json({ locale: 'en', future: true }))
    .mockResolvedValueOnce(Response.json({ locale: 'pl' }))
  vi.stubGlobal('fetch', fetch)
  const client = createPreferencesClient()

  await expect(
    client.read(context, { signal, interactive: false }),
  ).resolves.toEqual({
    ok: true,
    locale: undefined,
  })
  await expect(
    client.read(context, { signal, interactive: true }),
  ).resolves.toEqual({
    ok: true,
    locale: 'en',
  })
  await expect(
    client.save(context, 'pl', { signal, interactive: true }),
  ).resolves.toEqual({
    ok: true,
    locale: 'pl',
  })

  const requests = fetch.mock.calls.map(([request]) => request)
  for (const [index, request] of requests.entries()) {
    expect(request.url).toBe(
      window.location.origin + '/api/v1/access/profile/preferences',
    )
    expect(request.credentials).toBe('same-origin')
    expect(request.cache).toBe('no-store')
    expect(request.redirect).toBe('error')
    expect(request.headers.get('x-session-instance')).toBe(
      context.sessionInstanceId,
    )
    expect(request.headers.get('x-context-version')).toBe('19')
    expect(request.headers.get('x-csrf-token')).toBe('synthetic-context-token')
    expect(request.headers.get('learner-activity')).toBe(
      index === 0 ? null : 'interactive',
    )
  }
  expect(requests.map((request) => request.method)).toEqual([
    'GET',
    'GET',
    'POST',
  ])
  expect(requests[0]!.body).toBeNull()
  expect(await requests[2]!.json()).toEqual({ locale: 'pl' })
})

it.each([
  [401, 'session_required', 'denied'],
  [403, 'csrf_rejected', 'denied'],
  [409, 'context_changed', 'denied'],
  [403, 'future_problem', 'unavailable'],
  [409, 'future_problem', 'unavailable'],
  [404, 'enrollment_closed', 'unavailable'],
  [503, 'unavailable', 'unavailable'],
])('maps %s %s to %s', async (status, code, reason) => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(Response.json({ code }, { status })),
  )
  await expect(
    createPreferencesClient().read(context, { signal, interactive: false }),
  ).resolves.toEqual({ ok: false, reason })
})

it.each([null, 'pl', [], { locale: 'de' }, { locale: null }])(
  'rejects malformed read data %j',
  async (data) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(data)))
    await expect(
      createPreferencesClient().read(context, { signal, interactive: false }),
    ).resolves.toEqual({ ok: false, reason: 'unavailable' })
  },
)

it.each([{}, { locale: 'pl' }])(
  'rejects a mismatched save acknowledgement %j',
  async (data) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(data)))
    await expect(
      createPreferencesClient().save(context, 'en', {
        signal,
        interactive: false,
      }),
    ).resolves.toEqual({ ok: false, reason: 'unavailable' })
  },
)

it('recovers from a network failure or invalid JSON without confirming a locale', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(new Response('{', { status: 200 })),
  )
  const client = createPreferencesClient()
  for (let attempt = 0; attempt < 2; attempt++)
    await expect(
      client.save(context, 'en', { signal, interactive: false }),
    ).resolves.toEqual({ ok: false, reason: 'unavailable' })
})
