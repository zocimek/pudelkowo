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
import { afterEach, expect, it, vi } from 'vitest'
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

function openAccess(hash = '#/access', secure = true) {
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
    'Sign-out is pending. You can continue as a guest while this device finishes signing out.',
  )
  fetch.mockResolvedValueOnce(new Response(null, { status: 204 }))
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  await screen.findByRole('button', { name: 'Take one step' })
  await waitFor(() =>
    expect(screen.queryByText(/Sign-out is pending/)).toBeNull(),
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
  [
    true,
    /longer lifetime of this remembered session/,
    /dłuższy okres ważności tej zapamiętanej sesji/,
  ],
  [
    false,
    /30 minutes of inactivity or 8 hours from sign-in/,
    /30 minutach bezczynności lub po 8 godzinach od zalogowania/,
  ],
])(
  'keeps guest work and shows the PL/EN memory-only warning for trust=%s',
  async (trustedDevice, englishRisk, polishRisk) => {
    const fetch = openAccess('#/home')
    fireEvent.click(screen.getByRole('button', { name: 'Take one step' }))
    navigate('#/access?returnTo=%23%2Fhome')
    fetch.mockResolvedValueOnce(
      Response.json({ ...individualSession, trustedDevice }),
    )
    fireEvent(window, new Event('focus'))
    const exit = await screen.findByRole('button', { name: 'Sign out' })
    const browserStorage = localStorage
    vi.stubGlobal('localStorage', {
      getItem: browserStorage.getItem.bind(browserStorage),
      get length() {
        return browserStorage.length
      },
      key: browserStorage.key.bind(browserStorage),
      removeItem: browserStorage.removeItem.bind(browserStorage),
      setItem() {
        throw new Error('Storage denied')
      },
    })
    fetch.mockRejectedValueOnce(new Error('offline'))
    fireEvent.click(exit)
    fireEvent.click(
      screen
        .getByRole('alertdialog')
        .querySelector('[data-variant=destructive]')!,
    )
    await screen.findByText(/Device sign-out is incomplete/)
    expect(screen.getByText(englishRisk)).toBeDefined()
    expect(screen.getByText('A = 3')).toBeDefined()
    expect(document.documentElement.lang).toBe('en')
    fireEvent.click(screen.getByRole('button', { name: 'PL' }))
    expect(screen.getByText(polishRisk)).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'EN' }))
    navigate('#/access?returnTo=%23%2Fhome')
    expect(screen.queryByLabelText('Email address')).toBeNull()
    fetch.mockResolvedValueOnce(new Response(null, { status: 204 }))
    fireEvent(window, new Event('online'))
    await screen.findByLabelText('Email address')
    expect(screen.queryByText(/Device sign-out is incomplete/)).toBeNull()
    expect(browserStorage.getItem('pudelkowo-language')).toBe('en')
  },
)

it('shows a generic restore warning when a peer cannot identify the sign-in mode', async () => {
  class Channel extends EventTarget {
    static current: Channel
    constructor() {
      super()
      Channel.current = this
    }
    close() {}
  }
  vi.stubGlobal('BroadcastChannel', Channel)
  const fetch = openAccess()
  await screen.findByLabelText('Email address')
  fetch.mockRejectedValueOnce(new Error('offline'))
  await act(async () => {
    Channel.current.dispatchEvent(
      new MessageEvent('message', {
        data: { exit: individualSession.sessionInstanceId },
      }),
    )
  })
  expect(
    screen.getByText(
      'Reopening this page may restore your account before the session expires.',
    ),
  ).toBeDefined()
  expect(screen.queryByLabelText('Email address')).toBeNull()
})

it('removes private controls and a live confirmation dialog inside pagehide and revalidates before restoring', async () => {
  const fetch = openAccess()
  fetch.mockResolvedValueOnce(Response.json(individualSession))
  fireEvent(window, new Event('focus'))
  await screen.findByRole('heading', { name: 'Account security' })
  input('Current password', 'fixture')
  fetch.mockResolvedValueOnce(
    Response.json({
      scope: 'account-security',
      proof: 'fixture-proof',
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    }),
  )
  submit('Confirm password')
  await screen.findByRole('button', { name: 'Sign out other sessions' })
  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
  expect(screen.getByRole('alertdialog')).toBeDefined()

  window.dispatchEvent(new PageTransitionEvent('pagehide'))
  expect(document.querySelector('[data-confirmation]')).toBeNull()
  expect(document.body.textContent).not.toContain('Account security')
  expect(document.querySelector('input[type=password]')).toBeNull()

  const check = deferred<Response>()
  fetch.mockReturnValueOnce(check.promise)
  window.dispatchEvent(
    Object.assign(new Event('pageshow'), { persisted: true }),
  )
  expect(document.body.textContent).not.toContain('Account security')
  check.resolve(Response.json(individualSession))
  await screen.findByRole('button', { name: 'Confirm password' })
  expect(
    screen.queryByRole('button', { name: 'Sign out other sessions' }),
  ).toBeNull()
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
