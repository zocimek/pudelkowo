// @vitest-environment happy-dom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { deferred } from '../tests/fixtures/deferred'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import * as preference from './localePreference'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  localStorage.clear()
  vi.unstubAllEnvs()
})

it('labels the current section and its exercise detail for assistive technology', () => {
  window.history.replaceState(null, '', '#/exercises')
  render(<App />)
  const link = screen.getByRole('link', { name: 'Zadania' })
  expect(link.getAttribute('aria-current')).toBe('page')
  window.history.replaceState(null, '', '#/exercise/boxes')
  fireEvent(window, new Event('hashchange'))
  expect(
    screen.getByRole('link', { name: 'Zadania' }).getAttribute('aria-current'),
  ).toBe('location')
  expect(document.title).toBe('Zadanie · AlgoLab')
})

it('offers a route back from an unknown page', () => {
  window.history.replaceState(null, '', '#/unknown')
  render(<App />)
  expect(
    screen.getByRole('link', { name: 'Wróć do pracowni' }).getAttribute('href'),
  ).toBe('#/playground')
})

it('explains a failed save and clears the notice after a successful retry', () => {
  const save = vi
    .spyOn(preference, 'saveLocale')
    .mockReturnValueOnce(false)
    .mockReturnValue(true)
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: 'EN' }))
  expect(save).toHaveBeenCalledWith('en')
  expect(screen.getByRole('status').textContent).toContain('only in this tab')
  expect(document.documentElement.lang).toBe('en')
  fireEvent.click(screen.getByRole('button', { name: 'PL' }))
  expect(screen.queryByRole('status')).toBeNull()
  expect(document.documentElement.lang).toBe('pl')
})

it('renders the learner home inside a single public main landmark', () => {
  window.history.replaceState(null, '', '#/home')
  render(<App />)
  expect(screen.getAllByRole('main')).toHaveLength(1)
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
    'Co zrobi ta instrukcja?',
  )
  expect(screen.queryByRole('link', { name: 'Akademia' })).toBeNull()
  expect(screen.getByText('Zwiększ A o 1').getAttribute('lang')).toBe('pl')
  fireEvent.click(screen.getByRole('button', { name: 'Wykonaj krok' }))
  fireEvent.click(screen.getByRole('button', { name: 'EN' }))
  expect(screen.getByText('Increase A by 1').getAttribute('lang')).toBe('en')
  expect(screen.getByText('A = 3')).toBeDefined()
  expect(screen.getByRole('button', { name: 'Start again' })).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'PL' }))
  expect(screen.getByText('Zwiększ A o 1').getAttribute('lang')).toBe('pl')
  expect(screen.getByText('A = 3')).toBeDefined()
})

it('returns from unavailable sign-in with the guest step and language intact', () => {
  vi.stubEnv('VITE_INDIVIDUAL_ACCESS', 'true')
  vi.stubGlobal('isSecureContext', true)
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
  window.history.replaceState(null, '', '#/home')
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: 'Wykonaj krok' }))
  const entry = screen.getByRole('link', { name: 'Zaloguj się' })
  window.history.pushState(null, '', entry.getAttribute('href')!)
  fireEvent(window, new Event('hashchange'))

  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  expect(document.activeElement).toBe(
    screen.getByRole('heading', { name: 'Logowanie' }),
  )
  expect(screen.queryByRole('button', { name: 'Zacznij od nowa' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'EN' }))
  const exit = screen.getByRole('link', { name: 'Continue as a guest' })
  expect(exit.getAttribute('href')).toBe('#/home')
  window.history.pushState(null, '', exit.getAttribute('href')!)
  fireEvent(window, new Event('hashchange'))

  expect(window.location.hash).toBe('#/home')
  expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }))
  expect(screen.getByRole('button', { name: 'Start again' })).toBeDefined()
  expect(screen.getByText('A = 3')).toBeDefined()
  expect(document.documentElement.lang).toBe('en')
})

it('saves an explicit theme or explains its session-only fallback independently of the language', () => {
  vi.spyOn(preference, 'saveAppearance')
    .mockReturnValueOnce(false)
    .mockReturnValue(true)
  vi.spyOn(preference, 'saveLocale').mockReturnValue(false)
  render(<App />)
  const theme = screen.getByRole('combobox', { name: 'Motyw' })
  fireEvent.keyDown(theme, { key: 'ArrowDown' })
  fireEvent.keyDown(screen.getByRole('option', { name: 'Ciemny' }), {
    key: 'Enter',
  })
  expect(document.documentElement.dataset.shellTheme).toBe('dark')
  expect(screen.getByRole('status').textContent).toContain('Wybrany motyw')
  fireEvent.click(screen.getByRole('button', { name: 'EN' }))
  expect(screen.getByRole('status').textContent).toContain('Your theme choice')
  expect(screen.getByRole('status').textContent).toContain(
    'Your language choice',
  )
  fireEvent.keyDown(theme, { key: 'ArrowDown' })
  fireEvent.keyDown(screen.getByRole('option', { name: 'System' }), {
    key: 'Enter',
  })
  expect(screen.getByRole('status').textContent).not.toContain('theme')
  expect(screen.getByRole('status').textContent).toContain('language')
})

const individualSession = {
  sessionInstanceId: '30000000-0000-4000-8000-000000000001',
  accountId: '30000000-0000-4000-8000-000000000002',
  profileId: '30000000-0000-4000-8000-000000000003',
  contextVersion: '1',
  csrfToken: 'fixture-csrf',
  trustedDevice: true,
}
const email = 'learner@example.test'

function navigate(hash: string) {
  window.history.pushState(null, '', hash)
  fireEvent(window, new Event('hashchange'))
}

function openAccess(hash = '#/access', secure = true, family = false) {
  vi.stubEnv('VITE_FAMILY_ACCESS', family ? 'true' : 'false')
  vi.stubEnv('VITE_INDIVIDUAL_ACCESS', 'true')
  vi.stubGlobal('isSecureContext', secure)
  localStorage.setItem('pudelkowo-language', 'en')
  const fetch = vi.fn<(request: Request) => Promise<Response>>()
  fetch.mockImplementation(async () =>
    Response.json({ code: 'session_required' }, { status: 401 }),
  )
  vi.stubGlobal('fetch', fetch)
  navigate(hash)
  render(<App />)
  return fetch
}

function input(name: string, value: string) {
  fireEvent.change(screen.getByLabelText(name, { exact: true }), {
    target: { value },
  })
}

function submit(label: string) {
  fireEvent.submit(screen.getByRole('button', { name: label }).closest('form')!)
}

it('keeps the gate closed on insecure origins and strips the proof from the URL', () => {
  const fetch = openAccess('#/access/activate?token=fixture-proof', false)
  expect(fetch).not.toHaveBeenCalled()
  expect(window.location.hash).not.toContain('token')
  expect(screen.queryByRole('textbox')).toBeNull()
})

it('allows retry when discovery fails, acknowledges resend generically and keeps its email editable', async () => {
  const fetch = openAccess()
  fetch.mockResolvedValueOnce(
    Response.json({ code: 'unavailable' }, { status: 503 }),
  )
  fireEvent(window, new Event('focus'))
  const retry = await screen.findByRole('button', { name: 'Try again' })
  fireEvent.click(retry)
  await screen.findByRole('button', { name: 'Sign in' })
  navigate('#/access/resend')
  input('Email address', email)
  const response = deferred<Response>()
  fetch.mockReturnValueOnce(response.promise)
  submit('Send email')
  submit('Send email')
  expect(screen.getByRole('status').textContent).toBe('Submitting…')
  response.resolve(new Response(null, { status: 202 }))
  expect(
    (await screen.findByText(/If this address can be used/)).getAttribute(
      'role',
    ),
  ).toBe('status')
  expect(await fetch.mock.calls.at(-1)![0].json()).toEqual({ email })
  expect(screen.getByLabelText('Email address')).toHaveProperty('value', email)
})

it('submits new passwords within Unicode bounds and signs in only after confirmation', async () => {
  const fetch = openAccess(
    '#/access/activate?token=fixture-link&returnTo=%23%2Fhome',
  )
  expect(window.location.hash).toBe('#/access/activate?returnTo=%23%2Fhome')
  input('New password', '😀'.repeat(14))
  input('Repeat new password', '😀'.repeat(14))
  submit('Activate your account')
  expect(screen.getByRole('alert').textContent).toBe(
    'Use 15 to 128 characters.',
  )
  input('New password', '😀'.repeat(129))
  submit('Activate your account')
  expect(screen.getByRole('alert').textContent).toBe(
    'Use 15 to 128 characters.',
  )
  input('New password', '😀'.repeat(15))
  submit('Activate your account')
  expect(screen.getByRole('alert').textContent).toBe(
    'Enter the same password in both fields.',
  )
  expect(fetch).toHaveBeenCalledTimes(1)
  input('Repeat new password', '😀'.repeat(15))
  fetch.mockResolvedValueOnce(new Response(null, { status: 204 }))
  submit('Activate your account')
  await screen.findByText(/Your account is ready/)
  expect(await fetch.mock.calls[1]![0].json()).toEqual({
    challengeProof: 'fixture-link',
    newPassword: '😀'.repeat(15),
  })
  expect(
    fetch.mock.calls.some(([request]) => request.url.endsWith('/login')),
  ).toBe(false)
  expect(
    screen
      .getByRole('link', { name: 'Continue as a guest' })
      .getAttribute('href'),
  ).toBe('#/home')
})

it('ignores a late challenge response after leaving its screen', async () => {
  const fetch = openAccess('#/access/reset?token=fixture-link')
  input('New password', '😀'.repeat(128))
  input('Repeat new password', '😀'.repeat(128))
  const pending = deferred<Response>()
  fetch.mockReturnValueOnce(pending.promise)
  submit('Choose a new password')
  navigate('#/home')
  pending.resolve(new Response(null, { status: 204 }))
  await pending.promise
  expect(window.location.hash).toBe('#/home')
  expect(fetch.mock.calls.at(-1)![0].signal.aborted).toBe(true)
  navigate('#/access/reset')
  expect(screen.getByRole('alert').textContent).toContain(
    'invalid or has expired',
  )
  expect(
    screen.getByRole('link', { name: 'Reset your password' }),
  ).toBeDefined()
})

it('blocks oversized current passwords and obtains a fresh proof before revoking', async () => {
  const fetch = openAccess()
  await screen.findByRole('button', { name: 'Sign in' })
  input('Email address', email)
  input('Password', '😀'.repeat(257))
  submit('Sign in')
  expect(screen.getByRole('alert').textContent).toContain('1 to 256')
  expect(fetch).toHaveBeenCalledTimes(1)
  input('Password', '😀'.repeat(256))
  fireEvent.click(
    screen.getByRole('checkbox', { name: 'Keep me signed in on this device' }),
  )
  fetch.mockResolvedValueOnce(Response.json({ session: individualSession }))
  submit('Sign in')
  await screen.findByRole('heading', { name: 'Account' })
  expect(await fetch.mock.calls[1]![0].json()).toMatchObject({
    trustDevice: true,
    password: '😀'.repeat(256),
  })
  input('Current password', '😀'.repeat(257))
  submit('Confirm password')
  expect(screen.getByRole('alert').textContent).toContain('1 to 256')
  input('Current password', 'A')
  fetch.mockResolvedValueOnce(
    Response.json({
      proof: 'fixture',
      scope: 'account-security',
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
    }),
  )
  submit('Confirm password')
  await screen.findByRole('button', { name: 'Sign out other sessions' })
  expect(document.activeElement).toBe(screen.getByLabelText('Current password'))
  expect(screen.getByLabelText('Current password')).toHaveProperty('value', '')
  input('Current password', 'A')
  fetch.mockResolvedValueOnce(new Response(null, { status: 204 }))
  submit('Sign out other sessions')
  await screen.findByText('All other sessions were signed out.')
})

it('clears a typed current password when passive discovery replaces the account', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  try {
    const fetch = openAccess()
    fetch.mockResolvedValueOnce(Response.json(individualSession))
    fireEvent(window, new Event('focus'))
    await screen.findByRole('heading', { name: 'Account' })
    input('Current password', 'typed for the first account')
    screen.getByLabelText('Current password').focus()
    const replacement = deferred<Response>()
    fetch.mockReturnValueOnce(replacement.promise)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(screen.getByLabelText('Current password')).toHaveProperty(
      'value',
      'typed for the first account',
    )
    replacement.resolve(
      Response.json({
        ...individualSession,
        sessionInstanceId: '30000000-0000-4000-8000-000000000011',
        accountId: '30000000-0000-4000-8000-000000000012',
        profileId: '30000000-0000-4000-8000-000000000013',
      }),
    )
    await waitFor(() =>
      expect(screen.getByLabelText('Current password')).toHaveProperty(
        'value',
        '',
      ),
    )
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { name: 'Account' }),
    )
  } finally {
    vi.useRealTimers()
  }
})

function advertised(expiresAt: number) {
  return {
    'Session-Expires-At': new Date(expiresAt).toISOString(),
    Date: new Date().toUTCString(),
  }
}

it.each(['timer', 'wake'] as const)(
  'removes the private account controls from the page before revalidation starts on the %s path',
  async (path) => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const expiresAt = Date.now() + 30 * 60_000
      const fetch = openAccess()
      let armed = false
      const mounted: boolean[] = []
      fetch.mockImplementation(async () => {
        if (armed) {
          mounted.push(Boolean(screen.queryByLabelText('Current password')))
          return new Promise<Response>(() => {})
        }
        return Response.json(individualSession, {
          headers: advertised(expiresAt),
        })
      })
      fireEvent(window, new Event('focus'))
      await screen.findByRole('heading', { name: 'Account' })
      expect(screen.getByLabelText('Current password')).toBeTruthy()
      if (path === 'timer') {
        // Regular polling keeps answering until shortly before the deadline.
        await vi.advanceTimersByTimeAsync(30 * 60_000 - 5_000)
        armed = true
        await vi.advanceTimersByTimeAsync(5_000)
      } else {
        armed = true
        vi.setSystemTime(expiresAt + 60_000)
        fireEvent(window, new Event('focus'))
      }
      expect(mounted).toEqual([false])
      expect(screen.queryByLabelText('Current password')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  },
)

it('removes the private controls when a poll reply returns after the deadline with a later one', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  try {
    const expiresAt = Date.now() + 30 * 60_000
    const fetch = openAccess()
    const mounted: boolean[] = []
    const poll = deferred<Response>()
    let phase: 'open' | 'poll' | 'after' = 'open'
    fetch.mockImplementation(async () => {
      if (phase === 'open')
        return Response.json(individualSession, {
          headers: advertised(expiresAt),
        })
      if (phase === 'poll') {
        phase = 'after'
        return poll.promise
      }
      mounted.push(Boolean(screen.queryByLabelText('Current password')))
      return new Promise<Response>(() => {})
    })
    fireEvent(window, new Event('focus'))
    await screen.findByRole('heading', { name: 'Account' })
    await vi.advanceTimersByTimeAsync(30 * 60_000 - 90_000)
    phase = 'poll'
    await vi.advanceTimersByTimeAsync(60_000)
    vi.setSystemTime(expiresAt + 1_000)
    poll.resolve(
      Response.json(individualSession, {
        headers: advertised(expiresAt + 3_600_000),
      }),
    )
    await waitFor(() => expect(mounted).toEqual([false]))
    expect(screen.queryByLabelText('Current password')).toBeNull()
  } finally {
    vi.useRealTimers()
  }
})

it('allows a session without an active profile to exit and reports a failed revocation on the guest surface', async () => {
  const fetch = openAccess('#/access?returnTo=%23%2Fhome')
  const { profileId: _, ...session } = individualSession
  fetch.mockResolvedValueOnce(Response.json(session))
  fireEvent(window, new Event('focus'))
  await screen.findByText('No learner profile is available in this session.')
  expect(screen.queryByRole('heading', { name: 'Account security' })).toBeNull()
  fetch.mockRejectedValueOnce(new Error('offline'))
  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
  fireEvent.click(
    screen
      .getByRole('alertdialog')
      .querySelector('[data-variant=destructive]')!,
  )
  await screen.findByText(
    'Device sign-out is incomplete. Reconnect and retry before handing over this device.',
  )
  fetch.mockResolvedValueOnce(new Response(null, { status: 204 }))
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  await screen.findByRole('button', { name: 'Take one step' })
  await waitFor(() =>
    expect(screen.queryByText(/Device sign-out is incomplete/)).toBeNull(),
  )
  fireEvent.keyDown(screen.getByRole('button', { name: 'Take one step' }), {
    repeat: true,
  })
  fireEvent.keyDown(screen.getByRole('button', { name: 'Take one step' }), {
    repeat: false,
  })
  fireEvent.pointerDown(screen.getByRole('button', { name: 'Take one step' }))
})

it('hides trust when storage is denied and gives challenge failures a recovery action', async () => {
  const fetch = openAccess()
  localStorage.clear()
  const realStorage = localStorage
  vi.stubGlobal('localStorage', {
    getItem: realStorage.getItem.bind(realStorage),
    setItem() {
      throw new Error('denied')
    },
  })
  await screen.findByRole('button', { name: 'Sign in' })
  expect(screen.queryByRole('checkbox')).toBeNull()
  navigate('#/access/activate?token=expired-link')
  input('New password', 'a sufficiently long password')
  input('Repeat new password', 'a sufficiently long password')
  fetch.mockResolvedValueOnce(
    Response.json({ code: 'invalid_challenge' }, { status: 400 }),
  )
  submit('Activate your account')
  await screen.findByRole('alert')
  expect(
    screen.getByRole('link', { name: 'Resend activation email' }),
  ).toBeDefined()
})

it('normalizes the QA address, applies bounds and uses a uniform fallback for unknown errors', async () => {
  const fetch = openAccess()
  await screen.findByRole('button', { name: 'Sign in' })
  input('Email address', 'someone@example.com')
  input('Password', 'A')
  submit('Sign in')
  expect(screen.getByRole('alert').textContent).toContain(
    'single dots between groups',
  )
  expect(fetch).toHaveBeenCalledTimes(1)
  input('Email address', 'K@example.test')
  submit('Sign in')
  expect(fetch).toHaveBeenCalledTimes(1)
  input('Email address', ' LEARNER@EXAMPLE.TEST ')
  fetch.mockResolvedValueOnce(
    Response.json({ code: 'future_problem' }, { status: 400 }),
  )
  submit('Sign in')
  await screen.findByText('The account service is unavailable. Try again.')
  expect(await fetch.mock.calls.at(-1)![0].json()).toMatchObject({ email })
  navigate('#/access/recover')
  input('Email address', 'person@' + 'x'.repeat(250) + '.test')
  submit('Send email')
  expect(screen.getByRole('alert').textContent).toContain(
    'single dots between groups',
  )
  input('Email address', email)
  fetch.mockResolvedValueOnce(new Response(null, { status: 202 }))
  submit('Send email')
  await screen.findByText(
    'If this address can be used, a password reset link will be sent.',
  )
  navigate('#/access/enroll')
  input('Email address', email)
  fetch.mockResolvedValueOnce(
    Response.json({ code: 'enrollment_closed' }, { status: 404 }),
  )
  submit('Send email')
  await screen.findByText('Individual enrollment is currently closed.')
})

it('announces reset success and renders an untrusted session with a valid profile', async () => {
  const fetch = openAccess('#/access/reset?token=fixture-link')
  input('New password', 'a sufficiently long password')
  input('Repeat new password', 'a sufficiently long password')
  fetch.mockResolvedValueOnce(new Response(null, { status: 204 }))
  submit('Choose a new password')
  await screen.findByText(/Your password was changed/)
  input('Email address', email)
  input('Password', 'A')
  fetch.mockResolvedValueOnce(
    Response.json({ session: { ...individualSession, trustedDevice: false } }),
  )
  submit('Sign in')
  await screen.findByText('You are signed in to your individual account.')
})

it.each([
  ['#/access/enroll', 'Send email', 'a.@example.test'],
  ['#/access/resend', 'Send email', "o'brien@example.test"],
  ['#/access/recover', 'Send email', 'x@-.test'],
  ['#/access', 'Sign in', 'x@' + 'a'.repeat(64) + '.test'],
])(
  'rejects invalid QA addresses on %s before sending a request',
  async (hash, action, address) => {
    const fetch = openAccess(hash)
    await screen.findByRole('button', { name: action })
    input('Email address', address)
    if (action === 'Sign in') input('Password', 'synthetic-password')
    submit(action)
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('alert').textContent).toContain('.test')
  },
)
const { profileId: familyProfileId, ...familySession } = individualSession
const familyProfile = { profileId: familyProfileId, alias: 'Synthetic Orbit' }
const testPassword = 'Synthetic-family-password-32'
const unauthorized = () =>
  Response.json({ code: 'family_not_authorized' }, { status: 403 })
const signedPicker = (session = familySession) =>
  Response.json({
    session,
    managementProof: {
      proof: 'synthetic-picker',
      scope: 'profile-picker',
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
    },
  })

function choose(label: string, option: string) {
  fireEvent.keyDown(screen.getByRole('combobox', { name: label }), {
    key: 'Enter',
  })
  fireEvent.keyDown(screen.getByRole('option', { name: option }), {
    key: 'Enter',
  })
}

function acknowledge(label: string) {
  fireEvent.click(screen.getByRole('button', { name: label }))
  const dialog = screen.getByRole('alertdialog')
  fireEvent.click(dialog.querySelector('[data-variant=primary]')!)
}

it('keeps test family entry off on an insecure origin even when both flags are set', () => {
  const fetch = openAccess(
    '#/access/activate?token=synthetic-proof',
    false,
    true,
  )
  expect(fetch).not.toHaveBeenCalled()
  expect(screen.queryByRole('combobox', { name: 'Account type' })).toBeNull()
})

it('sends the generic enrollment request without an account kind', async () => {
  const fetch = openAccess('#/access/enroll', true, true)
  expect(
    screen.getByRole('heading', { name: 'Create a test account' }),
  ).toBeDefined()
  expect(screen.queryByRole('combobox', { name: 'Account type' })).toBeNull()
  input('Email address', email)
  fetch.mockResolvedValueOnce(new Response(null, { status: 202 }))
  submit('Send email')
  await screen.findByText(/If this address can be used/)
  const enrollment = fetch.mock.calls
    .map(([r]) => r)
    .find((r) => r.url.endsWith('/access/enrollment'))!
  expect(await enrollment.json()).toEqual({ email })
})

it('allows individual activation with the same mailbox challenge after family refusal', async () => {
  const fetch = openAccess(
    '#/access/activate?token=synthetic-proof',
    true,
    true,
  )
  expect(await screen.findByText(/Family activation requires/)).toBeDefined()
  choose('Account type', 'Test family')
  input('New password', testPassword)
  input('Repeat new password', testPassword)
  fetch.mockResolvedValueOnce(unauthorized())
  submit('Activate your account')
  expect((await screen.findByRole('alert')).textContent).toContain(
    'You can still choose Individual.',
  )
  const denied = fetch.mock.calls
    .map(([r]) => r)
    .find((r) => r.url.endsWith('/enrollment/activate'))!
  expect(await denied.json()).toEqual({
    accountKind: 'family',
    challengeProof: 'synthetic-proof',
    newPassword: testPassword,
  })
  choose('Account type', 'Individual')
  fetch.mockResolvedValueOnce(new Response(null, { status: 204 }))
  submit('Activate your account')
  await screen.findByText(/Your account is ready/)
  const activation = fetch.mock.calls
    .map(([r]) => r)
    .filter((r) => r.url.endsWith('/enrollment/activate'))
    .at(-1)!
  expect(await activation.json()).toMatchObject({ accountKind: 'individual' })
})

it('requires explicit selection, preserves the learner after denied switch, and focuses the resulting headings', async () => {
  const fetch = openAccess('#/access?returnTo=%23%2Fhome', true, true)
  await screen.findByRole('link', { name: 'Create a test account' })
  expect(screen.queryByRole('combobox', { name: 'Account type' })).toBeNull()
  expect(screen.getByText(/its last selected learner/)).toBeDefined()
  input('Email address', email)
  input('Password', testPassword)
  const pending = deferred<Response>()
  fetch
    .mockResolvedValueOnce(
      Response.json({
        accountKind: 'family',
        ...(await signedPicker().json()),
      }),
    )
    .mockReturnValueOnce(pending.promise)
  submit('Sign in')
  await screen.findByText('Loading learner profiles…')
  await act(async () => pending.resolve(Response.json({ profiles: [] })))
  expect(
    screen.getByText(/This family has no learner profiles yet/),
  ).toBeDefined()
  expect(document.activeElement).toBe(
    screen.getByRole('heading', { name: 'Choose a learner', level: 1 }),
  )

  input('Learner alias', '     ')
  submit('Add learner')
  expect(screen.getByRole('alert').textContent).toBe(
    'Use up to 40 visible characters.',
  )
  input('Learner alias', familyProfile.alias)
  fetch.mockRejectedValueOnce(new Error('offline'))
  submit('Add learner')
  await screen.findByText('The account service is unavailable. Try again.')
  expect(screen.getByLabelText('Learner alias')).toHaveProperty(
    'value',
    familyProfile.alias,
  )
  const profileList = Response.json({ profiles: [familyProfile] })
  fetch
    .mockResolvedValueOnce(Response.json(familyProfile))
    .mockResolvedValueOnce(profileList)
  submit('Add learner')
  await screen.findByText('Learner added. Choose a learner to continue.')
  expect(screen.getByLabelText('Learner alias')).toHaveProperty('value', '')
  expect(
    screen.getByRole('button', { name: 'Continue with this learner' }),
  ).toHaveProperty('disabled', true)
  const before = fetch.mock.calls.length
  submit('Continue with this learner')
  expect(fetch).toHaveBeenCalledTimes(before)
  choose('Choose a learner', familyProfile.alias)
  expect(fetch).toHaveBeenCalledTimes(before)

  fetch.mockResolvedValueOnce(
    Response.json({ code: 'profile_denied' }, { status: 403 }),
  )
  submit('Continue with this learner')
  expect((await screen.findByRole('alert')).textContent).toContain(
    'Choose an available learner',
  )
  const selected = {
    ...familySession,
    contextVersion: '2',
    activeProfile: familyProfile,
  }
  fetch.mockResolvedValueOnce(Response.json(selected))
  submit('Continue with this learner')
  const heading = await screen.findByRole('heading', {
    name: familyProfile.alias,
  })
  expect(document.activeElement).toBe(heading)
  expect(
    screen
      .getByRole('link', { name: 'Continue learning' })
      .getAttribute('href'),
  ).toBe('#/home')
  expect(screen.getByRole('link', { name: familyProfile.alias })).toBeDefined()

  acknowledge('Switch learner')
  input('Current password', 'wrong-synthetic-password')
  fetch.mockResolvedValueOnce(
    Response.json({ code: 'invalid_credentials' }, { status: 401 }),
  )
  submit('Open the family picker')
  await screen.findByText('The email or password could not be verified.')
  expect(screen.getByRole('heading', { level: 1 })).toBe(heading)
  input('Current password', testPassword)
  fetch
    .mockResolvedValueOnce(
      signedPicker({ ...familySession, contextVersion: '3' }),
    )
    .mockResolvedValueOnce(Response.json({ profiles: [familyProfile] }))
  submit('Open the family picker')
  await screen.findByRole('combobox', { name: 'Choose a learner' })
  expect(document.activeElement).toBe(
    screen.getByRole('heading', { name: 'Choose a learner', level: 1 }),
  )
})

it('restores a locked family, hides the roster after proof denial and keeps guest return available', async () => {
  const fetch = openAccess('#/access', true, true)
  fetch.mockResolvedValueOnce(Response.json(familySession))
  fireEvent(window, new Event('focus'))
  await screen.findByText(
    'Confirm the family password to see learner profiles.',
  )
  expect(
    screen.queryByRole('combobox', { name: 'Choose a learner' }),
  ).toBeNull()
  input('Current password', testPassword)
  fetch
    .mockResolvedValueOnce(signedPicker())
    .mockResolvedValueOnce(Response.json({ profiles: [familyProfile] }))
  submit('Open the family picker')
  await screen.findByRole('combobox', { name: 'Choose a learner' })
  choose('Choose a learner', familyProfile.alias)
  fetch.mockResolvedValueOnce(
    Response.json({ code: 'proof_required' }, { status: 403 }),
  )
  submit('Continue with this learner')
  await screen.findByText(
    'Family access expired. Confirm the password to continue.',
  )
  expect(screen.queryByText(familyProfile.alias)).toBeNull()
  expect(
    screen.getByRole('link', { name: 'Continue as a guest' }),
  ).toBeDefined()
})

it('removes private picker controls while checking on Back and restores an authorized draft', async () => {
  const fetch = openAccess('#/access', true, true)
  fetch.mockResolvedValueOnce(Response.json(familySession))
  fireEvent(window, new Event('focus'))
  await screen.findByText(
    'Confirm the family password to see learner profiles.',
  )
  input('Current password', testPassword)
  const roster = () => Response.json({ profiles: [familyProfile] })
  fetch.mockResolvedValueOnce(signedPicker()).mockResolvedValueOnce(roster())
  submit('Open the family picker')
  await screen.findByRole('combobox', { name: 'Choose a learner' })
  choose('Choose a learner', familyProfile.alias)
  input('Learner alias', 'Unsubmitted synthetic draft')
  fireEvent.keyDown(
    screen.getByRole('combobox', { name: 'Choose a learner' }),
    {
      key: 'Enter',
    },
  )
  expect(
    screen.getByRole('option', { name: familyProfile.alias }),
  ).toBeDefined()
  fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' })
  const draft = screen.getByLabelText('Learner alias')
  draft.focus()

  const discovery = deferred<Response>()
  const listing = deferred<Response>()
  fetch
    .mockReturnValueOnce(discovery.promise)
    .mockReturnValueOnce(listing.promise)
  fireEvent(window, new Event('popstate'))
  expect(document.activeElement).not.toBe(
    screen.getByRole('heading', { level: 1 }),
  )
  expect(screen.queryByText(familyProfile.alias)).toBeNull()
  expect(screen.queryByLabelText('Learner alias')).toBeNull()
  expect(screen.queryByRole('listbox')).toBeNull()
  await act(async () => discovery.resolve(Response.json(familySession)))
  expect(screen.queryByLabelText('Learner alias')).toBeNull()
  await act(async () => listing.resolve(roster()))
  expect(document.activeElement).toBe(screen.getByLabelText('Learner alias'))
  expect(
    (screen.getByLabelText('Learner alias') as HTMLInputElement).value,
  ).toBe('Unsubmitted synthetic draft')
  expect(
    screen.getByRole('combobox', { name: 'Choose a learner' }).textContent,
  ).toContain(familyProfile.alias)

  const resume = deferred<Response>()
  fetch.mockReturnValueOnce(resume.promise).mockResolvedValueOnce(roster())
  fireEvent(document, new Event('visibilitychange'))
  const guest = screen.getByRole('link', { name: 'Continue as a guest' })
  guest.focus()
  await act(async () => resume.resolve(Response.json(familySession)))
  expect(document.activeElement).toBe(guest)
  expect(screen.getByLabelText('Learner alias')).toBeDefined()
  screen.getByLabelText('Learner alias').focus()

  fetch.mockResolvedValueOnce(
    Response.json({
      ...familySession,
      sessionInstanceId: '30000000-0000-4000-8000-000000000004',
    }),
  )
  fireEvent(window, new Event('focus'))
  await screen.findByText(
    'Confirm the family password to see learner profiles.',
  )
  expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }))
  fetch
    .mockResolvedValueOnce(
      signedPicker({
        ...familySession,
        sessionInstanceId: '30000000-0000-4000-8000-000000000004',
      }),
    )
    .mockResolvedValueOnce(roster())
  input('Current password', testPassword)
  submit('Open the family picker')
  await screen.findByLabelText('Learner alias')
  expect(
    (screen.getByLabelText('Learner alias') as HTMLInputElement).value,
  ).toBe('')
})

it.each([
  ['Switch learner', 'Open the family picker', true],
  ['Account security', 'Confirm password', true],
  ['Switch learner', 'Open the family picker', false],
] as const)(
  'scopes delayed %s feedback to the confirmed family context (%s, %s)',
  async (prompt, action, matches) => {
    const fetch = openAccess('#/access', true, true)
    const current = { ...familySession, activeProfile: familyProfile }
    fetch.mockResolvedValueOnce(Response.json(current))
    fireEvent(window, new Event('focus'))
    await screen.findByRole('heading', { name: familyProfile.alias })
    const restored = deferred<Response>()
    fetch.mockReturnValueOnce(restored.promise)
    fireEvent(window, new Event('focus'))
    expect(screen.queryByRole('button', { name: 'Switch learner' })).toBeNull()
    await act(async () => restored.resolve(Response.json(current)))
    acknowledge(prompt)
    input('Current password', 'Unsubmitted synthetic password')
    fetch.mockResolvedValueOnce(Response.json(current))
    fireEvent(window, new Event('focus'))
    const restoredPassword = (await screen.findByLabelText(
      'Current password',
    )) as HTMLInputElement
    expect(restoredPassword.value).toBe('')
    input('Current password', 'Wrong synthetic password')
    const confirmation = deferred<Response>()
    const discovery = deferred<Response>()
    fetch
      .mockReturnValueOnce(confirmation.promise)
      .mockReturnValueOnce(discovery.promise)
    submit(action)
    fireEvent(window, new Event('focus'))
    expect(screen.queryByLabelText('Current password')).toBeNull()
    await act(async () =>
      confirmation.resolve(
        Response.json({ code: 'invalid_credentials' }, { status: 401 }),
      ),
    )
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.queryByLabelText('Current password')).toBeNull()
    await act(async () =>
      discovery.resolve(
        Response.json({
          ...current,
          contextVersion: matches ? current.contextVersion : '2',
        }),
      ),
    )
    if (matches) {
      expect((await screen.findByRole('alert')).textContent).toBe(
        'The email or password could not be verified.',
      )
      expect(
        (screen.getByLabelText('Current password') as HTMLInputElement).value,
      ).toBe('')
    } else {
      expect(screen.queryByRole('alert')).toBeNull()
      expect(screen.queryByLabelText('Current password')).toBeNull()
    }
  },
)

it('returns focus to Switch learner when the same learner comes back from the page cache', async () => {
  const fetch = openAccess('#/access', true, true)
  const selected = () =>
    Response.json({ ...familySession, activeProfile: familyProfile })
  fetch.mockResolvedValueOnce(selected())
  fireEvent(window, new Event('focus'))
  await screen.findByRole('heading', { name: familyProfile.alias })
  screen.getByRole('button', { name: 'Switch learner' }).focus()
  fetch.mockResolvedValueOnce(selected())
  act(() => {
    fireEvent(window, new Event('pagehide'))
  })
  expect(screen.queryByRole('button', { name: 'Switch learner' })).toBeNull()
  await act(async () => {
    fireEvent(window, Object.assign(new Event('pageshow'), { persisted: true }))
  })
  await screen.findByRole('heading', { name: familyProfile.alias })
  expect(document.activeElement).toBe(
    screen.getByRole('button', { name: 'Switch learner' }),
  )
})

it('moves focus to the heading when a concealed family page resumes as a guest', async () => {
  const fetch = openAccess('#/access', true, true)
  fetch.mockResolvedValueOnce(
    Response.json({ ...familySession, activeProfile: familyProfile }),
  )
  fireEvent(window, new Event('focus'))
  await screen.findByRole('heading', { name: familyProfile.alias })
  ;(document.activeElement as HTMLElement | null)?.blur()
  expect(document.activeElement).toBe(document.body)
  act(() => {
    fireEvent(window, new Event('pagehide'))
  })
  // The session ended while the page was cached: both discoveries refuse it.
  await act(async () => {
    fireEvent(window, Object.assign(new Event('pageshow'), { persisted: true }))
  })
  await screen.findByRole('heading', { name: 'Sign in', level: 1 })
  expect(document.activeElement).toBe(
    screen.getByRole('heading', { name: 'Sign in', level: 1 }),
  )
})

it('requires fresh own-account security proof, then returns to the locked family picker', async () => {
  const fetch = openAccess('#/access', true, true)
  fetch.mockResolvedValueOnce(
    Response.json({ ...familySession, activeProfile: familyProfile }),
  )
  fireEvent(window, new Event('focus'))
  await screen.findByRole('heading', { name: familyProfile.alias })
  acknowledge('Account security')
  await screen.findByRole('heading', { name: 'Account security', level: 2 })
  input('Current password', testPassword)
  fetch
    .mockResolvedValueOnce(
      Response.json({
        proof: 'synthetic-security',
        scope: 'account-security',
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
      }),
    )
    .mockResolvedValueOnce(
      Response.json({ ...familySession, contextVersion: '2' }),
    )
  submit('Confirm password')
  await screen.findByRole('heading', { name: 'Account security', level: 1 })
  expect(screen.queryByText(familyProfile.alias)).toBeNull()
  input('Current password', testPassword)
  fetch.mockResolvedValueOnce(new Response(null, { status: 204 }))
  submit('Sign out other sessions')
  await screen.findByText('All other sessions were signed out.')
  fireEvent.click(screen.getByRole('button', { name: 'Back to family access' }))
  await screen.findByText(
    'Confirm the family password to see learner profiles.',
  )
})

it('does not repopulate the picker after a creation form is closed', async () => {
  const fetch = openAccess('#/access?returnTo=%23%2Fhome', true, true)
  fetch.mockResolvedValueOnce(Response.json(familySession))
  fireEvent(window, new Event('focus'))
  await screen.findByText(
    'Confirm the family password to see learner profiles.',
  )
  input('Current password', testPassword)
  fetch
    .mockResolvedValueOnce(signedPicker())
    .mockResolvedValueOnce(Response.json({ profiles: [] }))
  submit('Open the family picker')
  await screen.findByText(/This family has no learner profiles yet/)
  input('Learner alias', familyProfile.alias)
  const pending = deferred<Response>()
  fetch.mockReturnValueOnce(pending.promise)
  submit('Add learner')
  navigate('#/home')
  await act(async () =>
    pending.resolve(Response.json({ code: 'proof_required' }, { status: 403 })),
  )
  expect(
    screen.getByRole('heading', { name: 'What will this instruction do?' }),
  ).toBeDefined()
  expect(screen.queryByText(familyProfile.alias)).toBeNull()
})

const wakes: Array<[string, () => void]> = [
  [
    'window blur then focus',
    () => {
      fireEvent(window, new Event('blur'))
      fireEvent(window, new Event('focus'))
    },
  ],
  [
    'visibilitychange hidden then visible',
    () => {
      const state = vi.spyOn(document, 'visibilityState', 'get')
      state.mockReturnValue('hidden')
      fireEvent(document, new Event('visibilitychange'))
      state.mockReturnValue('visible')
      fireEvent(document, new Event('visibilitychange'))
    },
  ],
  ['pageshow', () => fireEvent(window, new Event('pageshow'))],
  [
    'persisted pageshow',
    () =>
      fireEvent(
        window,
        Object.assign(new Event('pageshow'), { persisted: true }),
      ),
  ],
]

describe('a guest sign-in draft survives passive revalidation', () => {
  afterEach(() => vi.restoreAllMocks())

  it.each(wakes)('keeps typed values after %s', async (_name, wake) => {
    openAccess()
    await screen.findByRole('button', { name: 'Sign in' })
    input('Email address', email)
    input('Password', 'a-typed-password')
    const emailNode = screen.getByLabelText('Email address')
    const passwordNode = screen.getByLabelText('Password', { exact: true })
    wake()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(screen.getByLabelText('Email address')).toBe(emailNode)
    expect(screen.getByLabelText('Password', { exact: true })).toBe(
      passwordNode,
    )
    expect(emailNode).toHaveProperty('value', email)
    expect(passwordNode).toHaveProperty('value', 'a-typed-password')
  })

  it('keeps the form and its values while discovery is pending', async () => {
    const fetch = openAccess()
    await screen.findByRole('button', { name: 'Sign in' })
    input('Email address', email)
    input('Password', 'a-typed-password')
    const emailNode = screen.getByLabelText('Email address')
    const pending = deferred<Response>()
    fetch.mockReturnValueOnce(pending.promise)
    fireEvent(window, new Event('focus'))
    await waitFor(() => expect(fetch.mock.calls.length).toBeGreaterThan(1))
    expect(screen.getByLabelText('Email address')).toBe(emailNode)
    expect(emailNode).toHaveProperty('value', email)
    pending.resolve(
      Response.json({ code: 'session_required' }, { status: 401 }),
    )
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(screen.getByLabelText('Email address')).toBe(emailNode)
    expect(emailNode).toHaveProperty('value', email)
  })

  it('keeps the form through pagehide and a restored page', async () => {
    openAccess()
    await screen.findByRole('button', { name: 'Sign in' })
    input('Email address', email)
    const emailNode = screen.getByLabelText('Email address')
    fireEvent(window, new Event('pagehide'))
    expect(screen.getByLabelText('Email address')).toBe(emailNode)
    fireEvent(window, Object.assign(new Event('pageshow'), { persisted: true }))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(screen.getByLabelText('Email address')).toBe(emailNode)
    expect(emailNode).toHaveProperty('value', email)
  })
})

describe('a private view is concealed when its session is invalidated', () => {
  afterEach(() => vi.restoreAllMocks())

  const failures = [
    ['expired', Response.json({ code: 'session_required' }, { status: 401 })],
    ['changed', Response.json({ code: 'context_changed' }, { status: 409 })],
  ] as const
  type Action = 'confirm' | 'revoke'

  async function openAccount() {
    const fetch = openAccess()
    fetch.mockResolvedValueOnce(Response.json(individualSession))
    fireEvent(window, new Event('focus'))
    await screen.findByRole('heading', { name: 'Account' })
    return fetch
  }

  function expectConcealedThroughBackForwardCache() {
    expect(screen.queryByLabelText('Current password')).toBeNull()
    fireEvent(window, new Event('pagehide'))
    expect(screen.queryByLabelText('Current password')).toBeNull()
    fireEvent(window, Object.assign(new Event('pageshow'), { persisted: true }))
    expect(screen.queryByLabelText('Current password')).toBeNull()
  }

  async function provePassword(fetch: ReturnType<typeof openAccess>) {
    input('Current password', 'A')
    fetch.mockResolvedValueOnce(
      Response.json({
        proof: 'fixture',
        scope: 'account-security',
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
      }),
    )
    submit('Confirm password')
    await screen.findByRole('button', { name: 'Sign out other sessions' })
  }

  it.each(
    failures.flatMap(([reason, response]) =>
      (['confirm', 'revoke'] as const).map(
        (action) => [action, reason, response] as const,
      ),
    ),
  )(
    'removes the Account controls at once when %s returns %s',
    async (action: Action, _reason, response) => {
      const fetch = await openAccount()
      if (action === 'revoke') await provePassword(fetch)
      // The failure reply is followed by a rediscovery that never settles.
      fetch.mockResolvedValueOnce(response.clone())
      fetch.mockImplementation(() => new Promise<Response>(() => {}))
      input('Current password', 'A')
      submit(
        action === 'confirm' ? 'Confirm password' : 'Sign out other sessions',
      )
      await waitFor(() =>
        expect(screen.queryByLabelText('Current password')).toBeNull(),
      )
      expectConcealedThroughBackForwardCache()
    },
  )

  it('removes the Account controls at once on a peer changed notice', async () => {
    const fetch = await openAccount()
    fetch.mockImplementation(() => new Promise<Response>(() => {}))
    const peer = new BroadcastChannel('pudelkowo-access')
    try {
      peer.postMessage('changed')
      await waitFor(() =>
        expect(screen.queryByLabelText('Current password')).toBeNull(),
      )
      expectConcealedThroughBackForwardCache()
    } finally {
      peer.close()
    }
  })
})
