import createClient from 'openapi-fetch'
import type { components, paths } from './generated/schema'

const endpoint = '/api/v1/access/profile/preferences'
type Locale = components['schemas']['Locale']
type Preferences = components['schemas']['ProfilePreferences']

export type PreferenceCredentials = {
  sessionInstanceId: string
  contextVersion: string
  csrfToken: string
}
export type PreferenceResult =
  | { ok: true; locale: Locale | undefined }
  | { ok: false; reason: 'denied' | 'unavailable' }

type RequestOptions = {
  signal: AbortSignal
  interactive: boolean
}

export function createPreferencesClient() {
  const api = createClient<paths>({
    baseUrl: window.location.origin,
    credentials: 'same-origin',
    cache: 'no-store',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
  })

  async function request(
    credentials: PreferenceCredentials,
    { signal, interactive }: RequestOptions,
    locale?: Locale,
  ): Promise<PreferenceResult> {
    const options = {
      signal,
      params: {
        header: {
          'X-Session-Instance': credentials.sessionInstanceId,
          'X-Context-Version': credentials.contextVersion,
          'X-CSRF-Token': credentials.csrfToken,
          'Learner-Activity': interactive
            ? ('interactive' as const)
            : undefined,
        },
      },
    }
    try {
      // The browser supplies Origin for the same-origin POST.
      const { response, data, error } = locale
        ? await api.POST(endpoint, { ...options, body: { locale } })
        : await api.GET(endpoint, options)
      const { status } = response
      if (
        status === 401 ||
        (status === 403 && error?.code === 'csrf_rejected') ||
        (status === 409 && error?.code === 'context_changed')
      )
        return { ok: false, reason: 'denied' }
      if (
        status === 200 &&
        isPreferences(data) &&
        (!locale || data.locale === locale)
      )
        return { ok: true, locale: data.locale }
    } catch {
      // A transport failure or invalid response cannot confirm any preference.
    }
    return { ok: false, reason: 'unavailable' }
  }

  return {
    read: (context: PreferenceCredentials, options: RequestOptions) =>
      request(context, options),
    save: (
      context: PreferenceCredentials,
      locale: Locale,
      options: RequestOptions,
    ) => request(context, options, locale),
  }
}

function isPreferences(value: unknown): value is Preferences {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const { locale } = value as { locale?: unknown }
  return locale === undefined || locale === 'pl' || locale === 'en'
}
