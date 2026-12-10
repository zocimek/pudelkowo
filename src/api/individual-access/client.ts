import createClient from 'openapi-fetch'
import type { components, paths } from './generated/schema'

type GeneratedSession = components['schemas']['OwnSession']
export type OwnSession = Omit<GeneratedSession, 'profileId'> &
  Pick<Partial<GeneratedSession>, 'profileId'>
export type ManagementProof = components['schemas']['ManagementProof']
type LoginResult = components['schemas']['LoginResult']
type Problem = { code?: unknown }
export type AccessFailure =
  | 'unavailable'
  | 'closed'
  | 'credentials'
  | 'challenge'
  | 'password'
  | 'throttled'
  | 'changed'
  | 'expired'
  | 'proof'
// Local bounds for the end of a session: a wall-clock instant and a reading of
// the monotonic clock, both derived from when the request was sent.
export type Deadline = { wall: number; mono: number }
type Result<T> =
  | { ok: true; value: T; deadline?: Deadline }
  | { ok: false; reason: AccessFailure }

const request = { 'X-Access-Request': 'same-origin' } as const
const timestamp = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/
const imfFixdate =
  /^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun), \d\d (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4} \d\d:\d\d:\d\d GMT$/
// Date carries whole seconds, so the derived deadline gives one back.
const dateMargin = 1000
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
const logoutTimeout = 30_000

export function validSession(data: unknown): data is OwnSession {
  if (!data || typeof data !== 'object') return false
  const session = data as Partial<OwnSession>
  return (
    [session.sessionInstanceId, session.accountId].every(
      (id) => typeof id === 'string' && uuid.test(id),
    ) &&
    (session.profileId === undefined ||
      (typeof session.profileId === 'string' &&
        uuid.test(session.profileId))) &&
    typeof session.contextVersion === 'string' &&
    /^[1-9][0-9]{0,18}$/.test(session.contextVersion) &&
    typeof session.trustedDevice === 'boolean' &&
    typeof session.csrfToken === 'string' &&
    /^[!-~]{1,512}$/.test(session.csrfToken)
  )
}

function validProof(data: unknown): data is ManagementProof {
  if (!data || typeof data !== 'object') return false
  const proof = data as Partial<ManagementProof>
  return (
    proof.scope === 'account-security' &&
    typeof proof.proof === 'string' &&
    /^[!-~]{1,512}$/.test(proof.proof) &&
    typeof proof.expiresAt === 'string' &&
    Number.isFinite(Date.parse(proof.expiresAt))
  )
}

export function sessionHeaders(session: OwnSession) {
  return {
    'X-Session-Instance': session.sessionInstanceId,
    'X-Context-Version': session.contextVersion,
    'X-CSRF-Token': session.csrfToken,
  }
}

export function failure(status: number, problem?: Problem): AccessFailure {
  if (status === 429 && problem?.code === 'throttled') return 'throttled'
  if (status === 409 && problem?.code === 'context_changed') return 'changed'
  if (status === 404 && problem?.code === 'enrollment_closed') return 'closed'
  if (status === 400 && problem?.code === 'invalid_challenge')
    return 'challenge'
  if (status === 400 && problem?.code === 'password_rejected') return 'password'
  if (status === 403 && problem?.code === 'proof_required') return 'proof'
  if (status === 401 && problem?.code === 'invalid_credentials')
    return 'credentials'
  if (status === 401 && problem?.code === 'session_required') return 'expired'
  return 'unavailable'
}

// Date.parse is lenient: it accepts a bare year and rolls February 31 over
// into March. Accept only the strict syntax whose calendar fields survive a
// round trip through the parsed instant.
function rfc3339(value: string) {
  const ms = timestamp.test(value) ? Date.parse(value) : NaN
  const whole = value.slice(0, 19)
  return Number.isFinite(ms) && new Date(ms).toISOString().startsWith(whole)
    ? ms
    : NaN
}

function httpDate(value: string) {
  const ms = imfFixdate.test(value) ? Date.parse(value) : NaN
  return Number.isFinite(ms) && new Date(ms).toUTCString() === value ? ms : NaN
}

export function deadlineOf(
  headers: Headers,
  wall: number,
  mono: number,
): Deadline | undefined {
  const expires = rfc3339(headers.get('Session-Expires-At') ?? '')
  const served = httpDate(headers.get('Date') ?? '')
  if (!Number.isFinite(expires) || !Number.isFinite(served)) return undefined
  const remaining = expires - served - dateMargin
  return { wall: wall + remaining, mono: mono + remaining }
}

async function submit<T>(
  send: () => Promise<{ response: Response; data?: unknown; error?: Problem }>,
  expected: number,
  decode: (data: unknown) => T | undefined,
  timed = false,
): Promise<Result<T>> {
  const wall = Date.now()
  const mono = performance.now()
  try {
    const { response, data, error } = await send()
    if (response.status !== expected)
      return { ok: false, reason: failure(response.status, error) }
    const value = decode(data)
    const deadline = timed
      ? deadlineOf(response.headers, wall, mono)
      : undefined
    if (value !== undefined)
      return { ok: true, value, ...(deadline && { deadline }) }
  } catch {
    // Network failure and malformed responses both leave private access closed.
  }
  return { ok: false, reason: 'unavailable' }
}

const acknowledged = () => true as const
export type EmailAction = 'enroll' | 'resend' | 'recover'
export type ChallengeAction = 'activate' | 'reset'

export function createAccessClient() {
  const api = createClient<paths>({
    baseUrl: window.location.origin,
    credentials: 'same-origin',
    cache: 'no-store',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
  })

  return {
    email(action: EmailAction, email: string, signal: AbortSignal) {
      const paths = {
        enroll: '/api/v1/access/enrollment',
        resend: '/api/v1/access/enrollment/resend',
        recover: '/api/v1/access/password-reset',
      } as const
      return submit(
        () =>
          api.POST(paths[action], {
            params: { header: request },
            body: { email },
            signal,
          }),
        202,
        acknowledged,
      )
    },
    complete(
      action: ChallengeAction,
      challengeProof: string,
      newPassword: string,
      signal: AbortSignal,
    ) {
      const path =
        action === 'activate'
          ? '/api/v1/access/enrollment/activate'
          : '/api/v1/access/password-reset/complete'
      return submit(
        () =>
          api.POST(path, {
            params: { header: request },
            body: { challengeProof, newPassword },
            signal,
          }),
        204,
        acknowledged,
      )
    },
    login(email: string, password: string, trustDevice: boolean) {
      return submit(
        () =>
          api.POST('/api/v1/access/login', {
            params: { header: request },
            body: {
              email,
              password,
              trustDevice,
              requestManagementProof: false,
            },
          }),
        200,
        (data) => {
          const result = data as LoginResult | undefined
          return validSession(result?.session) ? result.session : undefined
        },
        true,
      )
    },
    discover(signal: AbortSignal) {
      return submit(
        () => api.GET('/api/v1/access/session', { signal }),
        200,
        (data) => (validSession(data) ? data : undefined),
        true,
      )
    },
    activity(session: OwnSession, signal: AbortSignal) {
      return submit(
        () =>
          api.POST('/api/v1/access/session/activity', {
            params: { header: sessionHeaders(session) },
            signal,
          }),
        204,
        acknowledged,
      )
    },
    async logout(sessionInstanceId: string) {
      const controller = new AbortController()
      let timer: ReturnType<typeof setTimeout> | undefined
      const timeout = new Promise<Result<true>>((resolve) => {
        timer = setTimeout(() => {
          controller.abort()
          resolve({ ok: false, reason: 'unavailable' })
        }, logoutTimeout)
      })
      const operation = submit(
        () =>
          api.POST('/api/v1/access/session/logout', {
            params: {
              header: { ...request, 'X-Session-Instance': sessionInstanceId },
            },
            signal: controller.signal,
          }),
        204,
        acknowledged,
      )
      try {
        return await Promise.race([operation, timeout])
      } finally {
        clearTimeout(timer)
      }
    },
    confirm(session: OwnSession, currentPassword: string, signal: AbortSignal) {
      return submit(
        () =>
          api.POST('/api/v1/access/session/management-proof', {
            params: {
              header: {
                ...sessionHeaders(session),
                'Learner-Activity': 'interactive',
              },
            },
            body: { currentPassword },
            signal,
          }),
        200,
        (data) => (validProof(data) ? data : undefined),
      )
    },
    revoke(
      session: OwnSession,
      proof: ManagementProof,
      currentPassword: string,
      signal: AbortSignal,
    ) {
      return submit(
        () =>
          api.POST('/api/v1/access/session/revoke-others', {
            params: {
              header: {
                ...sessionHeaders(session),
                'X-Management-Proof': proof.proof,
                'Learner-Activity': 'interactive',
              },
            },
            body: { currentPassword },
            signal,
          }),
        204,
        acknowledged,
      )
    },
  }
}

export function validSessionId(value: string) {
  return uuid.test(value)
}
