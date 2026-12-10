import createClient from 'openapi-fetch'
import {
  deadlineOf,
  failure,
  sessionHeaders,
  validSession,
  validSessionId,
  type Deadline,
} from '../individual-access/client'
import type { components, paths } from './generated/schema'

type Schemas = components['schemas']
export type AccountKind = Schemas['ActivationRequest']['accountKind']
export type FamilySession = Schemas['FamilySession']
export type AliasProfile = Schemas['AliasProfile']
export type PickerAccess = Schemas['PickerAccess']
type SignInResult = Schemas['AccountSignInResult']
export type FamilyFailure =
  ReturnType<typeof failure> | 'unauthorized' | 'denied' | 'conflict'
type Result<T> =
  | { ok: true; value: T; deadline?: Deadline }
  | { ok: false; reason: FamilyFailure }

const request = { 'X-Access-Request': 'same-origin' } as const
const interactive = { 'Learner-Activity': 'interactive' } as const

function boundedAlias(alias: string) {
  if (
    [...alias].length > 40 ||
    /[\p{Cc}\p{Cf}\p{Cs}]|(?! )\p{White_Space}/u.test(alias)
  )
    return undefined
  return alias.replace(/^ +| +$/g, '')
}

export function canonicalAlias(alias: string) {
  const name = boundedAlias(alias)
  if (name && /[\p{L}\p{N}\p{P}\p{S}]/u.test(name)) return name
}

function profile(data: unknown): data is AliasProfile {
  const value = data as Partial<AliasProfile> | null | undefined
  return (
    typeof value?.profileId === 'string' &&
    validSessionId(value.profileId) &&
    typeof value.alias === 'string' &&
    value.alias !== '' &&
    boundedAlias(value.alias) === value.alias
  )
}

function session(data: unknown): FamilySession | undefined {
  if (!validSession(data) || BigInt(data.contextVersion) > 9223372036854775807n)
    return
  if (data.profileId !== undefined) return
  const { activeProfile } = data as FamilySession
  if (activeProfile !== undefined && !profile(activeProfile)) return
  const {
    sessionInstanceId,
    accountId,
    contextVersion,
    csrfToken,
    trustedDevice,
  } = data
  return {
    sessionInstanceId,
    accountId,
    contextVersion,
    csrfToken,
    trustedDevice,
    activeProfile: activeProfile && {
      profileId: activeProfile.profileId,
      alias: activeProfile.alias,
    },
  }
}

function picker(data: unknown): PickerAccess | undefined {
  const access = data as Partial<PickerAccess> | null | undefined
  const own = session(access?.session)
  if (!own || own.activeProfile) return
  const proof = access?.managementProof
  if (
    proof?.scope !== 'profile-picker' ||
    typeof proof.proof !== 'string' ||
    !/^[!-~]{1,512}$/.test(proof.proof) ||
    typeof proof.expiresAt !== 'string' ||
    !Number.isFinite(Date.parse(proof.expiresAt))
  )
    return
  return {
    session: own,
    managementProof: {
      scope: proof.scope,
      proof: proof.proof,
      expiresAt: proof.expiresAt,
    },
  }
}

function signIn(data: unknown): SignInResult | undefined {
  const result = data as Partial<SignInResult> | null | undefined
  switch (result?.accountKind) {
    case 'family': {
      const access = picker(result)
      if (access?.session.contextVersion !== '1') return
      return { accountKind: 'family', ...access }
    }
    case 'individual': {
      const own = result.session
      if (
        !validSession(own) ||
        typeof own.profileId !== 'string' ||
        BigInt(own.contextVersion) > 9223372036854775807n ||
        'activeProfile' in own ||
        'managementProof' in result
      )
        return
      const {
        sessionInstanceId,
        accountId,
        contextVersion,
        csrfToken,
        trustedDevice,
        profileId,
      } = own
      return {
        accountKind: 'individual',
        session: {
          sessionInstanceId,
          accountId,
          contextVersion,
          csrfToken,
          trustedDevice,
          profileId,
        },
      }
    }
  }
}

function profiles(data: unknown) {
  const list = (data as Partial<Schemas['ProfileList']> | null | undefined)
    ?.profiles
  if (!Array.isArray(list) || !list.every(profile)) return
  return list
}

async function submit<T>(
  send: () => Promise<{
    response: Response
    data?: unknown
    error?: { code?: unknown }
  }>,
  expected: number,
  decode: (data: unknown) => T | undefined,
  timed = false,
): Promise<Result<T>> {
  const wall = Date.now()
  const mono = performance.now()
  try {
    const { response, data, error } = await send()
    if (response.status === expected) {
      const value = decode(data)
      // Sign-in, discovery, picker confirmation and selection carry the effective session deadline for the expiry timer.
      const deadline = timed
        ? deadlineOf(response.headers, wall, mono)
        : undefined
      if (value !== undefined)
        return { ok: true, value, ...(deadline && { deadline }) }
    } else {
      const { status } = response
      if (status === 403 && error?.code === 'family_not_authorized')
        return { ok: false, reason: 'unauthorized' }
      if (status === 403 && error?.code === 'profile_denied')
        return { ok: false, reason: 'denied' }
      if (status === 409 && error?.code === 'idempotency_conflict')
        return { ok: false, reason: 'conflict' }
      if (
        status === 401 &&
        error?.code === 'session_required' &&
        Object.keys(error).length !== 1
      ) {
        return { ok: false, reason: 'unavailable' }
      }
      return { ok: false, reason: failure(status, error) }
    }
  } catch {
    // Network and decoding errors leave private access closed.
  }
  return { ok: false, reason: 'unavailable' }
}

function pickerHeaders({ session, managementProof }: PickerAccess) {
  return {
    ...sessionHeaders(session),
    'X-Management-Proof': managementProof.proof,
  }
}

export function createFamilyClient() {
  const api = createClient<paths>({
    baseUrl: window.location.origin,
    credentials: 'same-origin',
    cache: 'no-store',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
  })

  return {
    activate(
      challengeProof: string,
      newPassword: string,
      accountKind: AccountKind,
      signal: AbortSignal,
    ) {
      return submit(
        () =>
          api.POST('/api/v1/family-access/enrollment/activate', {
            params: { header: request },
            body: { challengeProof, newPassword, accountKind },
            signal,
          }),
        204,
        () => true as const,
      )
    },
    login(email: string, password: string, trustDevice: boolean) {
      return submit(
        () =>
          api.POST('/api/v1/family-access/login', {
            params: { header: request },
            body: { email, password, trustDevice },
          }),
        200,
        signIn,
        true,
      )
    },
    discover(signal: AbortSignal) {
      return submit(
        () => api.GET('/api/v1/family-access/session', { signal }),
        200,
        session,
        true,
      )
    },
    confirm(
      session: FamilySession,
      currentPassword: string,
      signal: AbortSignal,
    ) {
      return submit(
        () =>
          api.POST('/api/v1/family-access/session/picker-proof', {
            params: { header: { ...sessionHeaders(session), ...interactive } },
            body: { currentPassword },
            signal,
          }),
        200,
        picker,
        true,
      )
    },
    list(access: PickerAccess, signal: AbortSignal) {
      const { 'X-CSRF-Token': _, ...header } = pickerHeaders(access)
      return submit(
        () =>
          api.GET('/api/v1/family-access/profiles', {
            params: { header },
            signal,
          }),
        200,
        profiles,
      )
    },
    create(
      access: PickerAccess,
      alias: string,
      key: string,
      retry: boolean,
      signal: AbortSignal,
    ) {
      return submit(
        () =>
          api.POST('/api/v1/family-access/profiles', {
            params: {
              header: {
                ...pickerHeaders(access),
                ...(!retry && interactive),
                'Idempotency-Key': key,
              },
            },
            body: { alias },
            signal,
          }),
        200,
        (data) => (profile(data) ? data : undefined),
      )
    },
    select(access: PickerAccess, profileId: string, signal: AbortSignal) {
      return submit(
        () =>
          api.POST('/api/v1/family-access/session/profile', {
            params: { header: { ...pickerHeaders(access), ...interactive } },
            body: { profileId },
            signal,
          }),
        200,
        session,
        true,
      )
    },
  }
}
