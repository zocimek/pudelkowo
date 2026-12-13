// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Header } from '../../components/Header'
import { LearnerHome } from './LearnerHome'
import { LearnerShell } from './LearnerShell'
import { TrayFigure } from './TrayFigure'
afterEach(cleanup)
it('shows a single example step, resets it and links to the public Lab', () => {
  render(<LearnerHome locale="pl" />)
  const box = () => document.querySelector('[data-box="A"] strong')?.textContent
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
    'Odkryj, jak program zmienia liczby',
  )
  expect(box()).toBe('2')
  expect(screen.queryByText(/Poprzednio/)).toBeNull()
  const stepButton = screen.getByRole('button', { name: 'Wykonaj krok' })
  stepButton.focus()
  fireEvent.click(stepButton)
  expect(box()).toBe('3')
  expect(
    screen.getByText('A: 2 → 3. Instrukcja dodała 1 do pudełka A.'),
  ).toBeTruthy()
  expect(
    document.querySelector('[data-first-step]')?.getAttribute('aria-live'),
  ).toBe('polite')
  expect(
    screen.queryByRole('link', { name: 'Zacznij pierwszą lekcję' }),
  ).toBeNull()
  expect(stepButton.textContent).toBe('Zacznij od nowa')
  expect(document.activeElement).toBe(stepButton)
  fireEvent.click(screen.getByRole('button', { name: 'Zacznij od nowa' }))
  expect(box()).toBe('2')
  expect(
    screen
      .getByRole('link', { name: 'Otwórz laboratorium' })
      .getAttribute('href'),
  ).toBe('#/playground')
  expect(
    screen.getByRole('link', { name: 'Akademia' }).getAttribute('href'),
  ).toBe('#/academy')
})
it('offers the first lesson as the primary action only after the step', () => {
  render(<LearnerHome locale="en" lessonHref="#lesson" />)
  expect(
    screen.queryByRole('link', { name: 'Start the first lesson' }),
  ).toBeNull()
  const step = screen.getByRole('button', { name: 'Take one step' })
  expect(step.getAttribute('data-variant')).toBe('primary')
  fireEvent.click(step)
  const lesson = screen.getByRole('link', { name: 'Start the first lesson' })
  expect(document.activeElement).toBe(lesson)
  expect(lesson.getAttribute('href')).toBe('#lesson')
  expect(lesson.getAttribute('data-link-action')).toBe('primary')
  expect(
    screen
      .getByRole('button', { name: 'Start again' })
      .getAttribute('data-variant'),
  ).toBe('secondary')
  expect(
    screen.getByText('A: 2 → 3. The instruction added 1 to box A.'),
  ).toBeTruthy()
})
it('continues the specified task and describes the number of collected trays', () => {
  render(<LearnerHome locale="en" returning links={{ lab: './build' }} />)
  expect(
    screen
      .getByRole('link', { name: 'Continue the task' })
      .getAttribute('href'),
  ).toBe('./build')
  expect(
    screen.getByRole('img', { name: /Counters collected in B: 0/ }),
  ).toBeTruthy()
  expect(document.querySelectorAll('ellipse')).toHaveLength(12)
  cleanup()
  render(<TrayFigure locale="en" collected={2} />)
  expect(
    screen.getByRole('img', { name: /Counters collected in B: 8/ }),
  ).toBeTruthy()
  expect(document.querySelectorAll('ellipse')).toHaveLength(4)
})
it('uses route, menu, language and theme controls in the public shell', () => {
  const changed = vi.fn()
  const { container, rerender } = render(
    <LearnerShell locale="en" section="exercise" onLocaleChange={changed}>
      <h1>Task</h1>
    </LearnerShell>,
  )
  expect(screen.getByRole('main').textContent).toBe('Task')
  expect(
    screen.getByRole('link', { name: 'Library' }).getAttribute('aria-current'),
  ).toBe('location')
  fireEvent.click(screen.getByRole('button', { name: 'PL' }))
  expect(changed).toHaveBeenCalledWith('pl', false)
  fireEvent.keyDown(screen.getByRole('combobox', { name: 'Theme' }), {
    key: 'ArrowDown',
  })
  fireEvent.keyDown(screen.getByRole('option', { name: 'Dark' }), {
    key: 'Enter',
  })
  expect(container.firstElementChild?.getAttribute('data-shell-theme')).toBe(
    'dark',
  )
  const themeChange = vi.fn()
  rerender(
    <LearnerShell
      locale="pl"
      section="home"
      appearance="light"
      onAppearanceChange={themeChange}
      onLocaleChange={changed}
      profileLabel="Lena"
    >
      <h1>Start</h1>
    </LearnerShell>,
  )
  expect(
    screen
      .getByRole('link', { name: 'AlgoLab · Start' })
      .getAttribute('aria-current'),
  ).toBe('page')
  expect(container.firstElementChild?.getAttribute('lang')).toBe('pl')
  fireEvent.keyDown(screen.getByRole('combobox', { name: 'Motyw' }), {
    key: 'ArrowDown',
  })
  fireEvent.keyDown(screen.getByRole('option', { name: 'Systemowy' }), {
    key: 'Enter',
  })
  expect(themeChange).toHaveBeenCalledWith('system')
  const nav = container.querySelector('[data-mobile-menu]')!
  fireEvent.click(nav)
  expect(nav.getAttribute('aria-expanded')).toBe('true')
  fireEvent.click(nav)
  expect(nav.getAttribute('aria-expanded')).toBe('false')
  fireEvent.keyDown(screen.getByRole('button', { name: 'Więcej' }), {
    key: 'ArrowDown',
  })
  expect(
    screen.getByRole('menuitem', { name: 'Lena' }).getAttribute('href'),
  ).toBe('#/account')
})
it('keeps the original header section identifiers working', () => {
  const handler = vi.fn()
  const { rerender } = render(
    <Header page="playground" locale="en" onLanguageChange={handler} />,
  )
  expect(
    screen
      .getByRole('link', { name: 'Laboratory' })
      .getAttribute('aria-current'),
  ).toBe('page')
  rerender(<Header page="exercises" locale="en" onLanguageChange={handler} />)
  expect(
    screen.getByRole('link', { name: 'Library' }).getAttribute('aria-current'),
  ).toBe('page')
})

it('dismisses the nested navigation scopes and returns the keyboard to their opener', () => {
  render(
    <>
      <LearnerShell locale="en" section="training" onLocaleChange={vi.fn()}>
        <h1 tabIndex={-1}>Task</h1>
      </LearnerShell>
    </>,
  )
  const mobile = screen.getByRole('button', { name: 'Navigation · Training' })
  const more = screen.getByRole('button', { name: 'More' })
  expect(more.getAttribute('aria-current')).toBe('location')
  fireEvent.click(mobile)
  fireEvent.keyDown(more, { key: 'ArrowDown' })
  const item = screen.getByRole('menuitem', { name: 'Progress' })
  fireEvent.focusIn(item)
  fireEvent.keyDown(item, { key: 'Escape' })
  expect(screen.queryByRole('menu')).toBeNull()
  fireEvent.keyDown(more, { key: 'Escape' })
  expect(mobile.getAttribute('aria-expanded')).toBe('false')
  expect(document.activeElement).toBe(mobile)
  fireEvent.click(mobile)
  fireEvent.focusIn(more)
  expect(mobile.getAttribute('aria-expanded')).toBe('true')
  fireEvent.pointerDown(screen.getByRole('heading'))
  expect(mobile.getAttribute('aria-expanded')).toBe('false')
  fireEvent.click(mobile)
  fireEvent.keyDown(more, { key: 'Enter' })
  fireEvent.click(screen.getByRole('menuitem', { name: 'Account' }))
  expect(mobile.getAttribute('aria-expanded')).toBe('false')
})

it('offers only legacy destinations on the public shell and closes navigation on activation', () => {
  render(
    <LearnerShell
      publicNavigation
      locale="en"
      section="missing"
      onLocaleChange={vi.fn()}
    >
      Test
    </LearnerShell>,
  )
  const nav = screen.getByRole('button', { name: 'Navigation' })
  fireEvent.keyDown(nav, { key: 'Escape' })
  fireEvent.click(nav)
  fireEvent.click(screen.getByRole('link', { name: 'Exercises' }))
  expect(nav.getAttribute('aria-expanded')).toBe('false')
  expect(screen.queryByRole('link', { name: 'Account' })).toBeNull()
})

it('names the compact account menu for the active profile and returns to the guest label after concealment', () => {
  const props = {
    publicNavigation: true,
    locale: 'pl',
    section: 'account',
    links: { account: '#/access' },
    onLocaleChange: vi.fn(),
  } as const
  const { rerender } = render(
    <LearnerShell {...props} profileLabel="Orbita">
      <h1>Orbita</h1>
    </LearnerShell>,
  )
  const menu = screen.getByRole('button', { name: 'Nawigacja · Orbita' })
  expect(menu.textContent).toBe('Orbita')
  fireEvent.click(menu)
  const account = screen.getByRole('link', { name: 'Orbita' })
  expect(account.getAttribute('aria-current')).toBe('page')
  expect(account.getAttribute('href')).toBe('#/access')
  fireEvent.click(account)
  expect(menu.getAttribute('aria-expanded')).toBe('false')

  rerender(
    <LearnerShell {...props}>
      <h1>Zaloguj się</h1>
    </LearnerShell>,
  )
  expect(menu).toBe(
    screen.getByRole('button', { name: 'Nawigacja · Zaloguj się' }),
  )
})

it('resumes the named session activity at its own material link', () => {
  render(
    <LearnerHome
      locale="pl"
      returning
      activity={{
        title: 'Kod kłódki',
        href: '?material=exercise/demo-lock#s03',
      }}
    />,
  )
  expect(screen.getByRole('heading', { name: 'Kod kłódki' })).toBeTruthy()
  expect(screen.queryByRole('img')).toBeNull()
  expect(
    screen
      .getByRole('link', { name: 'Kontynuuj zadanie' })
      .getAttribute('href'),
  ).toBe('?material=exercise/demo-lock#s03')
})
