import { LayerFigure } from './LayerFigure'
import { ScenarioQuestion, type LetterAttempt } from './ScenarioQuestion'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { LibraryCatalog } from '../../stories/learning/LibraryCatalog'
import { LearnerShell } from '../../src/design-system/learner/LearnerShell'
import type { LearnerSection } from '../../src/design-system/learner/navigation'
import {
  readAppearance,
  saveAppearance,
  applyAppearance,
  parseAppearance,
  readLocale,
  saveLocale,
} from '../../src/localePreference'
import { Button } from '../../src/components/base/Button'
import { Disclosure } from '../../src/components/base/Disclosure'
import { TextField } from '../../src/components/base/TextField'
import { Feedback } from '../../src/components/product/Feedback'
import { pl, en, inversePrompt, inverseHint } from './messages'
import {
  onlyGuestAttempts,
  paths,
  destination,
  question,
  check,
} from './simulation'
import { useJourney } from './journey'
import { copy } from './journey-copy'
import type { Layout } from './Workbench'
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
const screens = Array.from(
  { length: 20 },
  (_, i) => 's' + String(i + 1).padStart(2, '0'),
)
const screenNames = [
  'Library',
  'Scenario',
  'Question',
  'Unavailable',
  'Program',
  'Home',
  'Academy',
  'Instruction guide',
  'Progress',
  'Account',
  'Profiles',
  'Transfer',
  'Saved versions',
  'Practice',
  'Settings',
  'Recovery',
  'Verification',
  'Return to management',
  'Standalone Laboratory',
  'Academy path',
]
const frameCaptions: Record<
  string,
  'materialDemo' | 'sessionDemo' | 'accountDemo' | undefined
> = {
  s01: 'materialDemo',
  s02: 'materialDemo',
  s03: 'materialDemo',
  s04: 'materialDemo',
  s06: 'sessionDemo',
  s07: 'materialDemo',
  s08: 'materialDemo',
  s10: 'accountDemo',
  s11: 'accountDemo',
  s15: 'sessionDemo',
  s16: 'accountDemo',
  s17: 'accountDemo',
  s18: 'accountDemo',
  s20: 'materialDemo',
}
const defaults = [
  paths.library,
  paths.scenario,
  paths.shared,
  paths.missing,
  paths.lab,
  paths.home,
  paths.academy,
  paths.guide,
  paths.progress,
  paths.access,
  paths.profiles,
  paths.transfer,
  paths.sync,
  paths.practice,
  paths.settings,
  paths.recover,
  paths.verify,
  paths.manage,
  paths.scratch,
  paths.academyPath,
]
function readPath() {
  const requested = new URLSearchParams(location.search).get('material')
  return (
    requested ??
    (location.hash
      ? (defaults[screens.findIndex((s) => '#' + s === location.hash)] ??
        paths.missing)
      : paths.home)
  )
}
function href(path: string, variant: string) {
  const query = new URLSearchParams({ material: path })
  if (variant !== 'full') query.set('variant', variant)
  if (
    destination(path) === 's05' &&
    new URLSearchParams(location.search).get('layout') === 'blocks'
  )
    query.set('layout', 'blocks')
  return '?' + query.toString() + '#' + destination(path)
}
type Attempt = { raw: string; result?: ReturnType<typeof check> }
function App() {
  const [path, setPath] = useState(readPath)
  const [variant, setVariant] = useState(
    () => new URLSearchParams(location.search).get('variant') ?? 'full',
  )
  const [locale, setLocale] = useState(readLocale)
  const [appearance, setAppearance] = useState(readAppearance)
  const [attempts, setAttempts] = useState<Record<string, Attempt>>({})
  const [letters, setLetters] = useState<Record<string, LetterAttempt>>({})
  const navigating = useRef(false)
  const fieldArea = useRef<HTMLFormElement>(null)
  const j = useJourney(
    locale,
    path,
    variant,
    show,
    link,
    () =>
      setAttempts((old) => ({
        ...old,
        [keyFor(j.owner, 'inverse')]: { raw: '' },
      })),
    () => {
      setAttempts(onlyGuestAttempts)
      setLetters(onlyGuestAttempts)
    },
    (moved, recipient) =>
      setAttempts((old) => {
        const item = question(moved)
        const source = keyFor('guest', item)
        const next = { ...old }
        next[keyFor(recipient, item)] =
          next[source] ??
          (item === 'total' ? { raw: '12', result: 'success' } : { raw: '' })
        delete next[source]
        return next
      }),
  )
  function keyFor(owner: string, item: string): string {
    return owner + '-' + (owner === 'guest' ? 0 : j.epoch) + '-' + item + '@1'
  }
  const tx = copy(locale)
  const t = locale === 'pl' ? pl : en,
    item = question(path),
    key = keyFor(j.owner, item),
    attempt = attempts[key] ?? { raw: '' }
  const member = path === paths.inverse || path === paths.total
  function update(value: Attempt) {
    j.record(path, value.result === 'success')
    if (value.result) j.recordScore(value.result === 'success' ? '1/1' : '0/1')
    setAttempts((prev) => ({ ...prev, [key]: value }))
  }
  function show(next: string, mode = variant, push = true) {
    j.entering(next, mode)
    next = j.guard(next)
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
    applyAppearance(appearance)
    saveAppearance(appearance)
  }, [locale, appearance])
  useLayoutEffect(() => {
    const input = fieldArea.current?.querySelector('input')
    input?.setAttribute('aria-describedby', 'attempt-result')
    input?.setAttribute(
      'aria-invalid',
      String(!!attempt.result && attempt.result !== 'success'),
    )
  }, [key, attempt.result])
  const currentNavigation = useRef({
    show,
    guard: j.guard,
    entering: j.entering,
  })
  useLayoutEffect(() => {
    currentNavigation.current = { show, guard: j.guard, entering: j.entering }
  })
  useLayoutEffect(() => {
    if (variant !== 'full') j.preset(variant)
    const initial = j.guard(path)
    if (initial !== path) {
      j.entering(path)
      setPath(initial)
    }
    history.replaceState(null, '', href(initial, variant))
    window.__PROTOTYPE_START__()
    const visits = [{ path: initial, variant }]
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
        const allowed = currentNavigation.current.guard(visit.path)
        if (allowed !== visit.path) {
          currentNavigation.current.show(visit.path)
          return
        }
        currentNavigation.current.entering(visit.path, visit.variant)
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
      currentNavigation.current.show(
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
  function listing(next: string, kind: string, title: string, polish = false) {
    return (
      <li>
        {link(
          next,
          <span data-material-label="">
            <small>
              {kind}
              {polish && locale === 'en' ? ' · ' + t.polish : ''}
            </small>
            <strong>{title}</strong>
          </span>,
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
    <LibraryCatalog
      locale={locale}
      emptyMessage={t.emptyLibrary}
      entries={
        variant === 'empty'
          ? []
          : [
              {
                name: t.trays,
                kind: 'scenario',
                detail: t.setting,
                href: href(paths.scenario, variant),
              },
              {
                name: t.inverse,
                kind: 'single',
                detail: locale === 'en' ? t.polish : inversePrompt,
                href: href(paths.shared, variant),
              },
              {
                name: t.lock,
                kind: 'single',
                detail: t.lockPrompt,
                href: href(paths.lock, variant),
              },
              {
                name: tx('program'),
                kind: 'single',
                detail: tx('programTask'),
                href: href(paths.lab, variant),
              },
            ]
      }
    />,
    <div data-learning-scene="">
      <header>
        <h1>{t.trays}</h1>
        <p>{t.setting}</p>
      </header>
      {variant !== 'minimal' && (
        <section data-learning-panel="" aria-label={tx('layerTitle')}>
          <h2>{tx('layerTitle')}</h2>
          <LayerFigure locale={locale} />
          <ScenarioQuestion
            key={keyFor(j.owner, 'letter')}
            locale={locale}
            attempt={letters[keyFor(j.owner, 'letter')] ?? { raw: '', verdict: null }}
            onChange={(next) =>
              setLetters((old) => ({ ...old, [keyFor(j.owner, 'letter')]: next }))
            }
          />
        </section>
      )}
      <section data-learning-panel="">
        <h2>{t.select}</h2>
        <ul data-learning-list="">
          {listing(paths.total, t.task, t.total)}
          {listing(paths.inverse, t.task, t.inverse, true)}
          {listing(paths.academy, tx('academy'), tx('lesson'))}
          {listing(paths.memberLab, tx('program'), t.trays)}
        </ul>
      </section>
      {link(paths.library, t.library)}
    </div>,
    <div data-learning-scene="">
      <header>
        <h1>{t[item]}</h1>
      </header>
      <section data-learning-panel="">
        {fallback && <p data-meta="">{t.polish}</p>}
        {member && (
          <Disclosure key={path} label={t.context}>
            {context}
          </Disclosure>
        )}
        {j.isPractice && item === 'total' && <p>{t.setting}</p>}
        <h2 lang={item === 'inverse' ? 'pl' : locale}>
          {item === 'inverse'
            ? inversePrompt
            : item === 'total'
              ? t.totalPrompt
              : t.lockPrompt}
        </h2>
        {(!j.isPractice || j.practice.stage === 'active') && (
          <form
            data-numeric-answer=""
            ref={j.isPractice ? undefined : fieldArea}
            onSubmit={(e) => {
              e.preventDefault()
              if (j.isPractice)
                j.writePractice(j.practice.drafts[j.practiceIndex]!, true)
              else update({ ...attempt, result: check(item, attempt.raw) })
            }}
          >
            <TextField
              label={t.answer}
              value={
                j.isPractice ? j.practice.drafts[j.practiceIndex]! : attempt.raw
              }
              onChange={(raw) =>
                j.isPractice ? j.writePractice(raw) : update({ raw })
              }
            />
            <Button
              label={j.isPractice ? tx('submit') : t.check}
              type="submit"
            />
          </form>
        )}
        {j.isPractice ? (
          <p role="status">{j.practice.saved ? tx('saved') : ''}</p>
        ) : (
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
                attempt.result === 'wrong' && (
                  <p lang={item === 'inverse' ? 'pl' : locale}>
                    {item === 'inverse'
                      ? inverseHint
                      : item === 'total'
                        ? t.totalHint
                        : t.lockHint}
                  </p>
                )
              }
            />
          </div>
        )}
      </section>
      <nav data-journey-links="">
        {j.isPractice && link(paths.practice, tx('practice'))}
        {member && link(paths.scenario, t.other)}
        {link(paths.library, t.library)}
      </nav>
    </div>,
    <>
      <div data-learning-scene="">
        <header>
          <h1>{t.absent}</h1>
        </header>
        <section data-learning-panel="">
          <p>{t.missing}</p>
          {link(paths.library, t.recover)}
        </section>
      </div>
    </>,
    ...j.pages,
  ]
  const notes = [
    '#29 · Mixed or empty fixture library. Observe the first choice.',
    '#22 · Optional rules and example. Observe free choice of a question.',
    '#21 / #22 · Local fixture checks. Observe correction and return to context.',
    '#29 · Missing fixture link. Observe recovery to the library.',
    '#24–26 · Editable local simulation. Observe operands, step effects and target recovery.',
    '#28/#31 · Guest start. Observe the first independent action.',
    '#23/#25 · Prediction and gap. Observe the first hint.',
    '#27 · Two worked instruction examples.',
    '#28/#33/#37/#40 · Sample history and submission receipts.',
    '#31 · Fictional adult account. No credentials.',
    '#32 · Two pre-authorized aliases.',
    '#34 · Prepared transfer and retry receipt.',
    '#35 · Two local device cards.',
    '#39/#40 · Manual clock and submitted answers.',
    '#36 · Simulated shared-device exit.',
    'One-use recovery link fixture.',
    'Explicit activation fixture.',
    'Fresh family manager proof fixture.',
    'Independent scratch draft.',
    'Open the tray lesson.',
  ]
  return (
    <>
      <div
        onClick={(e) => {
          if (
            e.defaultPrevented ||
            e.metaKey ||
            e.ctrlKey ||
            e.shiftKey ||
            e.altKey ||
            !(e.target instanceof Element)
          )
            return
          const anchor = e.target.closest('a[href]')
          if (!anchor) return
          const url = new URL(anchor.getAttribute('href')!, location.href)
          const material = url.searchParams.get('material')
          if (
            url.origin === location.origin &&
            url.pathname === location.pathname &&
            material
          ) {
            e.preventDefault()
            show(material)
          }
        }}
      >
        <LearnerShell
          locale={locale}
          appearance={appearance}
          onAppearanceChange={setAppearance}
          onLocaleChange={setLocale}
          section={
            (
              {
                s01: 'library',
                s02: 'library',
                s03: 'exercise',
                s04: 'missing',
                s05: 'lab',
                s06: 'home',
                s07: 'academy',
                s08: 'academy',
                s09: 'progress',
                s14: 'training',
                s19: 'lab',
                s20: 'academy',
              } as Record<string, LearnerSection>
            )[destination(path)] ?? 'account'
          }
          profileLabel={j.owner === 'guest' ? undefined : j.ownerLabel}
          links={{
            home: href(paths.home, variant),
            academy: href(paths.academyPath, variant),
            lab: href(paths.scratch, variant),
            library: href(paths.library, variant),
            training: href(paths.practice, variant),
            progress: href(paths.progress, variant),
            account: href(j.signedIn ? paths.settings : paths.access, variant),
          }}
        >
          {screens.map((id, i) => (
            <section className="screen" key={id} id={id}>
              <div className="screen-meta">{id}</div>
              <div className="frame">
                {frameCaptions[id] && (
                  <p data-fixture-note="">{tx(frameCaptions[id])}</p>
                )}
                {body[i]}
                {!['s06', 's10', 's11', 's15', 's16', 's17', 's18'].includes(
                  id,
                ) && (
                  <nav aria-label={tx('home')}>
                    {link(paths.home, tx('home'))}
                    {j.owner !== 'guest' &&
                      id !== 's15' &&
                      link(paths.settings, tx('settings'))}
                  </nav>
                )}
              </div>
              <aside className="notes">
                <p className="note">{notes[i]}</p>
              </aside>
            </section>
          ))}
        </LearnerShell>
      </div>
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
                {id} · {screenNames[i]}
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
              value={appearance}
              onChange={(e) => setAppearance(parseAppearance(e.target.value))}
            >
              <option>system</option>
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
                if (mode === 'firstVisit') {
                  setAttempts({})
                  setLetters({})
                }
                j.preset(mode!)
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
                ['firstVisit', paths.home, 'P01 · First visit'],
                ['preparing', paths.lab, 'P06 · Preparing'],
                ['unavailable', paths.lab, 'P06 · Unavailable'],
                ...['F1', 'F2', 'F3', 'F4', 'F5', 'F6'].map((id) => [
                  id,
                  paths.lab,
                  id,
                ]),
                ['lesson', paths.academy, 'P08 · Lesson'],
                ['return', paths.home, 'P09 · Return visit'],
                ['nosave', paths.progress, 'P09 · Storage unavailable'],
                ['damaged', paths.progress, 'P09 · Damaged record'],
                ['failedSave', paths.progress, 'P10 · Save failed'],
                ['submissionError', paths.progress, 'P10 · Check fails'],
                ['private', paths.privateProgress, 'P11 · Private link'],
                ['family', paths.transfer, 'P12 · Transfer'],
                ['devices', paths.sync, 'P13 · Conflict'],
                ['expire', paths.practice, 'P14 · Expiry'],
                ['family', paths.settings, 'P15 · Shared device'],
                ['trustedReturn', paths.home, 'Trusted learner return'],
                ['offlineExit', paths.settings, 'Offline exit'],
                ['trustDenied', paths.access, 'Trust unavailable'],
                ['expiredRecovery', paths.recover, 'Expired recovery link'],
                ['expiredActivation', paths.verify, 'Expired activation link'],
              ].map(([mode, next, label]) => (
                <option key={label} value={mode + '|' + next}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Editor layout{' '}
            <select
              aria-label="Editor layout"
              value={j.layout}
              onChange={(e) => {
                const layout = e.target.value as Layout
                j.setLayout(layout)
                if (destination(path) === 's05') {
                  const url = new URL(location.href)
                  if (layout === 'blocks')
                    url.searchParams.set('layout', 'blocks')
                  else url.searchParams.delete('layout')
                  history.replaceState(null, '', url)
                }
              }}
            >
              {['orbita', 'sentence', 'blocks', 'listing'].map((v) => (
                <option key={v} value={v}>
                  {v === 'orbita' ? 'Orbita' : v}
                </option>
              ))}
            </select>
          </label>
          {j.practice.stage === 'active' && (
            <button
              onClick={() => {
                if (j.practice.seconds <= 5) j.expire()
                else j.advance()
              }}
            >
              Advance 5 seconds
            </button>
          )}
          <button
            onClick={() => {
              setAttempts({})
              setLetters({})
              j.reset()
              show(paths.home, 'full')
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
