import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { readLocale, saveLocale } from '../../src/localePreference'
import { Button } from '../../src/components/base/Button'
import { Disclosure } from '../../src/components/base/Disclosure'
import { TextField } from '../../src/components/base/TextField'
import { Feedback } from '../../src/components/product/Feedback'
import { Learning } from '../../src/components/patterns/Learning'
import { pl, en, inversePrompt, inverseHint } from './messages'
import { paths, destination, question, check } from './simulation'
import './course-engine/comments.js'
import './course-engine/prototype.js'
import './course-engine/prototype.css'
import './mostek.css'
import './style.css'

declare global {
  interface Window {
    __PROTOTYPE_START__: () => boolean
  }
}
const screens = ['s01', 's02', 's03', 's04'] as const
const defaults = [paths.library, paths.scenario, paths.shared, paths.missing]
function readPath() {
  const requested = new URLSearchParams(location.search).get('material')
  return (
    requested ??
    (location.hash
      ? (defaults[screens.findIndex((s) => '#' + s === location.hash)] ??
        paths.missing)
      : paths.library)
  )
}
function href(path: string, variant: string) {
  const query = new URLSearchParams({ material: path })
  if (variant !== 'full') query.set('variant', variant)
  return '?' + query.toString() + '#' + destination(path)
}
type Attempt = { raw: string; result?: ReturnType<typeof check> }
function App() {
  const [path, setPath] = useState(readPath)
  const [variant, setVariant] = useState(
    () => new URLSearchParams(location.search).get('variant') ?? 'full',
  )
  const [locale, setLocale] = useState(readLocale)
  const [dark, setDark] = useState(false)
  const [attempts, setAttempts] = useState<Record<string, Attempt>>({})
  const navigating = useRef(false)
  const fieldArea = useRef<HTMLFormElement>(null)
  const t = locale === 'pl' ? pl : en,
    item = question(path),
    key = item + '@1',
    attempt = attempts[key] ?? { raw: '' }
  const member = path === paths.inverse || path === paths.total
  function update(value: Attempt) {
    setAttempts((prev) => ({ ...prev, [key]: value }))
  }
  function show(next: string, mode = variant, push = true) {
    const url = href(next, mode)
    if (push) history.pushState(null, '', url)
    else history.replaceState(null, '', url)
    flushSync(() => {
      setPath(next)
      setVariant(mode)
    })
    navigating.current = true
    document.dispatchEvent(
      new CustomEvent('prototype:navigate', { detail: destination(next) }),
    )
    navigating.current = false
  }
  useLayoutEffect(() => {
    saveLocale(locale)
    document.documentElement.lang = locale
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
  }, [locale, dark])
  useLayoutEffect(() => {
    const input = fieldArea.current?.querySelector('input')
    input?.setAttribute('aria-describedby', 'attempt-result')
    input?.setAttribute(
      'aria-invalid',
      String(!!attempt.result && attempt.result !== 'success'),
    )
  }, [key, attempt.result])
  useLayoutEffect(() => {
    history.replaceState(null, '', href(path, variant))
    window.__PROTOTYPE_START__()
    const visits = [{ path, variant }]
    // The engine keeps screen IDs. Mirror its transitions with material identity
    // so two visits to s03 can restore two different questions.
    let pickingScreen = false
    function markPicker(event: MouseEvent) {
      pickingScreen =
        event.target instanceof Element &&
        !!event.target.closest('.screen-nav a')
    }
    function changed(event: Event) {
      const id = (event as CustomEvent<string>).detail
      let visit = {
        path: readPath(),
        variant: new URLSearchParams(location.search).get('variant') ?? 'full',
      }
      if (!navigating.current) {
        if (!pickingScreen && visits.length > 1) visits.pop()
        visit = visits[visits.length - 1]!
        if (destination(visit.path) !== id) {
          visit = {
            path: defaults[screens.findIndex((s) => s === id)] ?? paths.missing,
            variant: 'full',
          }
        }
        history.replaceState(null, '', href(visit.path, visit.variant))
        flushSync(() => {
          setPath(visit.path)
          setVariant(visit.variant)
        })
      }
      if (destination(visits[visits.length - 1]!.path) === id)
        visits[visits.length - 1] = visit
      else visits.push(visit)
      pickingScreen = false
    }
    function restore() {
      show(
        readPath(),
        new URLSearchParams(location.search).get('variant') ?? 'full',
        false,
      )
    }
    window.addEventListener('click', markPicker, true)
    document.addEventListener('prototype:screen-change', changed)
    window.addEventListener('popstate', restore)
    return () => {
      window.removeEventListener('click', markPicker, true)
      document.removeEventListener('prototype:screen-change', changed)
      window.removeEventListener('popstate', restore)
    }
  }, [])
  function link(next: string, label: ReactNode) {
    return (
      <a
        className="journey-link"
        href={href(next, variant)}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
          e.preventDefault()
          show(next)
        }}
      >
        {label}
      </a>
    )
  }
  const context = (
    <>
      <p>{t.setting}</p>
      {variant !== 'minimal' && (
        <>
          <p>{t.rule}</p>
          <p>
            <strong>{t.example}</strong>
            <br />
            <samp>{t.exampleData}</samp>
          </p>
        </>
      )}
    </>
  )
  const fallback = locale === 'en' && item === 'inverse'
  const languageLabel = <small>{t.polish}</small>
  function listing(next: string, kind: string, title: string, polish = false) {
    return (
      <li>
        {link(
          next,
          <>
            <small>
              {kind}
              {polish && locale === 'en' ? ' · ' + t.polish : ''}
            </small>
            <strong>{title}</strong>
          </>,
        )}
      </li>
    )
  }
  let message = attempt.result ? t[attempt.result] : ''
  if (attempt.result === 'difference') {
    const chars = Array.from(attempt.raw)
    const pos = [0, 1, 2, 3].find((i) => chars[i] !== '007'[i]) ?? 0
    const actual = chars[pos]
    message =
      t.difference +
      ' ' +
      (pos + 1) +
      ' (' +
      (actual === ' ' ? t.space : (actual ?? t.end)) +
      ').'
  }
  const body = [
    <>
      <h1>{t.library}</h1>
      {variant === 'empty' ? (
        <p>{t.emptyLibrary}</p>
      ) : (
        <>
          <p>{t.choose}</p>
          <ul>
            {listing(paths.scenario, t.scenario, t.trays)}
            {listing(paths.shared, t.task, t.inverse, true)}
            {listing(paths.lock, t.task, t.lock)}
          </ul>
        </>
      )}
    </>,
    <>
      <h1>{t.trays}</h1>
      {context}
      <h2>{t.select}</h2>
      <ul>
        {listing(paths.total, t.task, t.total)}
        {listing(paths.inverse, t.task, t.inverse, true)}
      </ul>
      {link(paths.library, t.library)}
    </>,
    <>
      <Learning
        question={t[item]}
        context={
          <>
            {fallback && languageLabel}
            <p lang={item === 'inverse' ? 'pl' : locale}>
              {item === 'inverse'
                ? inversePrompt
                : item === 'total'
                  ? t.totalPrompt
                  : t.lockPrompt}
            </p>
            {member && (
              <Disclosure key={path} label={t.context}>
                {context}
              </Disclosure>
            )}
          </>
        }
        attempt={
          <form
            ref={fieldArea}
            onSubmit={(e) => {
              e.preventDefault()
              update({ ...attempt, result: check(item, attempt.raw) })
            }}
          >
            <TextField
              label={t.answer}
              value={attempt.raw}
              onChange={(raw) => update({ raw })}
            />
            <Button label={t.check} type="submit" onClick={() => {}} />
          </form>
        }
        result={
          <div id="attempt-result">
            <Feedback
              state={
                attempt.result === 'success'
                  ? 'success'
                  : attempt.result
                    ? 'error'
                    : 'empty'
              }
              message={message}
              recovery={
                attempt.result === 'wrong' ? (
                  <p lang={item === 'inverse' ? 'pl' : locale}>
                    {item === 'inverse'
                      ? inverseHint
                      : item === 'total'
                        ? t.totalHint
                        : t.lockHint}
                  </p>
                ) : undefined
              }
            />
          </div>
        }
      />
      <nav>
        {member && link(paths.scenario, t.other)}
        {link(paths.library, t.library)}
      </nav>
    </>,
    <>
      <h1>{t.absent}</h1>
      <p>{t.missing}</p>
      {link(paths.library, t.library)}
    </>,
  ]
  const notes = [
    '#29 · Mixed or empty fixture library. Observe the first choice.',
    '#22 · Optional rules and example. Observe free choice of a question.',
    '#21 / #22 · Local fixture checks. Observe correction and return to context.',
    '#29 · Missing fixture link. Observe recovery to the library.',
  ]
  return (
    <>
      <header className="brand">Pudełkowo</header>
      {screens.map((id, i) => (
        <section className="screen" key={id} id={id}>
          <div className="screen-meta">{id}</div>
          <div className="frame">{body[i]}</div>
          <aside className="notes">
            <p className="note">{notes[i]}</p>
          </aside>
        </section>
      ))}
      <details className="review">
        <summary>Prototype review</summary>
        <div className="doc-toolbar" lang="en">
          <nav className="screen-nav" aria-label="Screen map">
            {screens.map((id, i) => (
              <a
                key={id}
                href={'#' + id}
                onClick={(e) => {
                  e.preventDefault()
                }}
              >
                {id} · {['Library', 'Scenario', 'Question', 'Unavailable'][i]}
              </a>
            ))}
          </nav>
          <label>
            Language{' '}
            <select
              aria-label="Language"
              value={locale}
              onChange={(e) => setLocale(e.target.value === 'en' ? 'en' : 'pl')}
            >
              <option value="pl">Polski</option>
              <option value="en">English</option>
            </select>
          </label>
          <label>
            Theme{' '}
            <select
              aria-label="Theme"
              value={dark ? 'dark' : 'light'}
              onChange={(e) => setDark(e.target.value === 'dark')}
            >
              <option>light</option>
              <option>dark</option>
            </select>
          </label>
          <label>
            Simulation{' '}
            <select
              aria-label="Simulation"
              value=""
              onChange={(e) => {
                const [mode, next] = e.target.value.split('|')
                show(next!, mode!)
              }}
            >
              <option value="" disabled>
                Choose a situation
              </option>
              {[
                ['full', paths.library, 'Populated library'],
                ['empty', paths.library, 'Empty library'],
                ['full', paths.scenario, 'Full scenario'],
                ['minimal', paths.scenario, 'Minimal scenario'],
                ['full', paths.inverse, 'Direct inverse'],
                ['full', paths.shared, 'Shared standalone'],
                ['full', paths.lock, 'Exact code'],
                ['full', paths.missing, 'Missing link'],
              ].map(([mode, next, label]) => (
                <option key={label} value={mode + '|' + next}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <button
            onClick={() => {
              setAttempts({})
              show(paths.library, 'full')
            }}
          >
            Reset simulation
          </button>
        </div>
      </details>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
