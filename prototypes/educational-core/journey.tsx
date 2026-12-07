import { useRef, useState, type ReactNode } from 'react'
import type { Locale } from '../../src/locales'
import { Button } from '../../src/components/base/Button'
import { Disclosure } from '../../src/components/base/Disclosure'
import { MemoryBox } from '../../src/components/product/MemoryBox'
import { Academy } from './Academy'
import { Workbench, type Layout, type Draft } from './Workbench'
import { copy } from './journey-copy'
import { en, pl } from './messages'
import { paths, check } from './simulation'
import { programs, type Card } from './program'

type Owner = 'guest' | 'circle' | 'triangle'
type Work = { path: string; done: boolean }
type Receipt = 'local' | 'pending' | 'confirmed' | 'failure'
const privatePaths: string[] = [
  paths.privateProgress,
  paths.profiles,
  paths.transfer,
  paths.sync,
  paths.settings,
]
const seedDraft: Draft = { rows: programs.F1, input: '4' }
const newPractice = () => ({
  stage: 'rules',
  seconds: 60,
  drafts: ['', ''],
  submitted: [null, null] as (string | null)[],
  saved: false,
})
const initialWork = (): Record<Owner, Work[]> => ({
  guest: [],
  circle: [{ path: paths.academy, done: false }],
  triangle: [{ path: paths.lock, done: false }],
})
export function useJourney(
  locale: Locale,
  path: string,
  variant: string,
  show: (p: string, v?: string) => void,
  link: (p: string, label: ReactNode) => ReactNode,
  clearDamagedAnswer: () => void,
  transferAnswer: (path: string, recipient: Owner) => void,
) {
  const t = copy(locale),
    q = locale === 'pl' ? pl : en
  const auth = useRef(false),
    [owner, setOwner] = useState<Owner>('guest')
  const [works, setWorks] = useState(initialWork),
    [drafts, setDrafts] = useState<Partial<Record<Owner, Draft>>>({})
  const [layout, setLayout] = useState<Layout>(() =>
      new URLSearchParams(location.search).get('layout') === 'blocks'
        ? 'blocks'
        : 'sentence',
    ),
    [labVersion, setLabVersion] = useState(0),
    [availability, setAvailability] = useState('ready')
  const [access, setAccess] = useState('choice'),
    [storage, setStorage] = useState(''),
    [guideFrom, setGuideFrom] = useState<string>(paths.academy)
  const [receipts, setReceipts] = useState<Partial<Record<Owner, Receipt>>>({}),
    [submitFails, setSubmitFails] = useState(false)
  const [selected, setSelected] = useState<string[]>([]),
    [received, setReceived] = useState<Work[]>([]),
    [transferStage, setTransferStage] = useState('select')
  const [deviceStage, setDeviceStage] = useState(0),
    [chosen, setChosen] = useState<Card>('F1')
  const [exitStage, setExitStage] = useState('settings'),
    [returnPath, setReturnPath] = useState<string>(paths.home)
  const [practiceByOwner, setPracticeByOwner] = useState<
    Partial<Record<Owner, ReturnType<typeof newPractice>>>
  >({})
  const practice = practiceByOwner[owner] ?? newPractice()
  const [epoch, setEpoch] = useState(0),
    [signedOut, setSignedOut] = useState(false)
  const [results, setResults] = useState<Partial<Record<Owner, string>>>({})
  function recordScore(value: string) {
    setResults((old) => ({ ...old, [owner]: value }))
    setReceipt('local')
  }
  const [savedTrace, setSavedTrace] = useState(false)
  const receipt = receipts[owner] ?? 'local'
  const [homeStepped, setHomeStepped] = useState(false)
  const [lessonVersion, setLessonVersion] = useState(0)
  const ownerWork = works[owner]
  const resumable = ownerWork.find((work) => !work.done)
  function guard(next: string) {
    if (privatePaths.includes(next) && !auth.current) return paths.access
    return next
  }
  function entering(next: string) {
    if (next === paths.guide && path !== paths.guide) setGuideFrom(path)
    if (next === paths.settings && path !== paths.settings) {
      setReturnPath(path)
      setExitStage('settings')
    }
    if (privatePaths.includes(next) && !auth.current) setAccess('private')
  }
  function record(next: string, done = false) {
    setWorks((old) => ({
      ...old,
      [owner]: [
        { path: next, done },
        ...old[owner].filter((w) => w.path !== next),
      ],
    }))
  }
  function title(next: string) {
    if (next === paths.lock) return q.lock
    if (next === paths.total || next === paths.practiceTotal) return q.total
    if (next === paths.inverse || next === paths.shared) return q.inverse
    if (next === paths.academy) return t('lesson')
    if (next === paths.practice) return t('practice')
    return t('program')
  }
  function changeDraft(d: Draft) {
    setDrafts((old) => ({ ...old, [owner]: d }))
    record(paths.lab)
  }
  function loadCard(card: Card) {
    setDrafts((old) => ({
      ...old,
      [owner]: {
        rows: programs[card],
        input: card === 'F3' || card === 'F5' ? '0' : '4',
      },
    }))
    setLabVersion((n) => n + 1)
    setAvailability('ready')
  }
  function updatePractice(p: typeof practice) {
    setPracticeByOwner((old) => ({ ...old, [owner]: p }))
  }
  function finishPractice(expired = false) {
    updatePractice({
      ...practice,
      stage: expired ? 'expired' : 'finished',
      seconds: expired ? 0 : practice.seconds,
    })
    record(paths.practice, true)
    recordScore(String(score[0]! + score[1]!) + '/2')
  }
  const practiceIndex = path === paths.practiceLock ? 1 : 0
  const isPractice = path === paths.practiceLock || path === paths.practiceTotal
  function writePractice(raw: string, submit = false) {
    if (practice.stage !== 'active') return
    const values = [...practice.drafts]
    values[practiceIndex] = raw
    const submitted = [...practice.submitted]
    if (submit) submitted[practiceIndex] = raw
    updatePractice({ ...practice, drafts: values, submitted, saved: submit })
  }
  function setReceipt(r: Receipt) {
    setReceipts((old) => ({ ...old, [owner]: r }))
  }
  function resetTransfer() {
    setTransferStage('select')
    setReceived([])
    setSelected([])
  }
  function logout() {
    auth.current = false
    setOwner('guest')
    setSavedTrace(false)
    setSignedOut(true)
    setAccess('choice')
    setExitStage('settings')
    resetTransfer()
    setReceipts({})
    setResults((old) => ({ guest: old.guest }))
    setDrafts((old) => ({ guest: old.guest }))
    setPracticeByOwner((old) => ({ guest: old.guest }))
    setWorks((old) => ({ ...initialWork(), guest: old.guest }))
    setStorage('')
    setDeviceStage(0)
    setEpoch((n) => n + 1)
    show(paths.home, 'full')
  }
  function reset() {
    setHomeStepped(false)
    auth.current = false
    setOwner('guest')
    setSavedTrace(false)
    setResults({})
    setDrafts({})
    setWorks(initialWork())
    setReceipts({})
    setPracticeByOwner({})
    resetTransfer()
    setDeviceStage(0)
    setStorage('')
    setSignedOut(false)
    setAccess('choice')
    setSubmitFails(false)
    setEpoch((n) => n + 1)
    setAvailability('ready')
    setLabVersion((n) => n + 1)
    setLayout('sentence')
  }
  function move(partial: boolean) {
    const outstanding = works.guest.filter((w) => selected.includes(w.path))
    const moving = partial ? outstanding.slice(0, 1) : outstanding
    const moved = new Set(moving.map((w) => w.path))
    setWorks((old) => ({
      ...old,
      guest: old.guest.filter((w) => !moved.has(w.path)),
      [owner]: [...old[owner].filter((w) => !moved.has(w.path)), ...moving],
    }))
    for (const w of moving) {
      if (
        [paths.total, paths.shared, paths.inverse, paths.lock].some(
          (p) => p === w.path,
        )
      )
        transferAnswer(w.path, owner)
    }
    if (moving.length) setReceipt('local')
    if (
      moved.has(paths.total) &&
      moving.some((w) => w.path === paths.total && w.done)
    ) {
      setResults((old) => ({ ...old, [owner]: '1/1' }))
    }
    if (moved.has(paths.lab)) {
      setDrafts((old) => ({
        ...old,
        [owner]: old.guest ?? seedDraft,
        guest: undefined,
      }))
      setLabVersion((n) => n + 1)
    }
    setReceived((old) => [...old, ...moving])
    setTransferStage(
      partial && outstanding.length > 1 ? 'partial' : 'acknowledged',
    )
  }
  function preset(mode: string) {
    if (mode === 'firstVisit') reset()
    if (mode === 'lesson') setLessonVersion((n) => n + 1)
    if (mode === 'return') {
      auth.current = false
      setOwner('guest')
    }
    if (mode === 'private') {
      auth.current = false
      setOwner('guest')
      setAccess('private')
    }
    if (['preparing', 'unavailable'].includes(mode)) setAvailability(mode)
    if (/^F[1-6]$/.test(mode)) loadCard(mode as Card)
    if (
      [
        'nosave',
        'damaged',
        'failedSave',
        'history',
        'submissionError',
        'return',
        'family',
        'devices',
      ].includes(mode)
    ) {
      setStorage(['nosave', 'damaged', 'failedSave'].includes(mode) ? mode : '')
      if (
        ['history', 'return', 'family'].includes(mode) &&
        !(mode === 'return' && practiceByOwner.guest?.stage === 'active')
      )
        setWorks((old) => ({
          ...old,
          guest: [
            { path: paths.total, done: true },
            { path: paths.lab, done: false },
            { path: paths.lock, done: false },
          ],
        }))
      if (
        ['failedSave', 'submissionError', 'family', 'devices'].includes(mode)
      ) {
        auth.current = true
        setOwner('circle')
      }
      if (mode === 'failedSave') {
        setSavedTrace(false)
        setDrafts((old) => ({ ...old, circle: seedDraft }))
        setWorks((old) => ({
          ...old,
          circle: [
            { path: paths.lab, done: false },
            ...old.circle.filter((w) => w.path !== paths.lab),
          ],
        }))
        setResults((old) => ({ ...old, circle: '1/3' }))
        setLabVersion((n) => n + 1)
      }
      if (mode === 'submissionError') {
        setResults((old) => ({ ...old, circle: '0/1' }))
        setSubmitFails(true)
        setReceipts((old) => ({ ...old, circle: 'local' }))
      }
      if (mode === 'family') {
        resetTransfer()
        setSelected([paths.total, paths.lab])
      }
      if (mode === 'devices') setDeviceStage(2)
    }
    if (mode === 'expire') {
      finishPractice(true)
    }
  }
  function button(label: string, action: () => void, disabled = false) {
    return <Button label={label} onClick={action} disabled={disabled} />
  }
  function page(heading: string, body: ReactNode) {
    return (
      <>
        <h1>{heading}</h1>
        {body}
      </>
    )
  }
  const note = <small>{t('sim')}</small>
  const score = practice.submitted.map((raw, i) =>
    raw !== null && check(i === 0 ? 'total' : 'lock', raw) === 'success'
      ? 1
      : 0,
  )
  const pages = [
    <>
      <Workbench
        key={owner + '-' + labVersion + '-' + epoch}
        locale={locale}
        layout={layout}
        draft={drafts[owner] ?? seedDraft}
        onDraft={changeDraft}
        onStart={() => {
          if (!ownerWork.some((w) => w.path === paths.lab)) record(paths.lab)
        }}
        onCheck={(passing, total) => {
          record(paths.lab, passing === total)
          recordScore(passing + '/' + total)
        }}
        active={[paths.lab, paths.memberLab].some((p) => p === path)}
        help={link(paths.guide, t('blocksHelp'))}
        availability={availability}
        retry={() => setAvailability('ready')}
      />
      <nav>
        {link(paths.scenario, q.trays)}
        {link(paths.progress, t('progress'))}
      </nav>
    </>,
    page(
      resumable ? t('unfinished') : t('homeTitle'),
      <>
        {signedOut && <p>{t('signedOut')}</p>}
        {owner !== 'guest' && (
          <small>
            {t('active')}: {t(owner)}
          </small>
        )}
        {resumable ? (
          <div className="resume-card primary-link">
            {link(resumable.path, t('resume') + ' · ' + title(resumable.path))}
          </div>
        ) : (
          <section className="home-demo">
            <dl className="boxes">
              <MemoryBox
                letter="A"
                locale={locale}
                value={homeStepped ? 3 : 2}
                previous={homeStepped ? 2 : undefined}
              />
            </dl>
            <strong>{t('homeInstruction')}</strong>
            {homeStepped ? (
              <div className="primary-link">
                {link(paths.lab, t('workshop'))}
              </div>
            ) : (
              <Button
                label={t('homeStep')}
                onClick={() => setHomeStepped(true)}
              />
            )}
          </section>
        )}
        <nav className="menu">
          {link(paths.scenario, t('start'))}
          {link(paths.library, q.library)}
          {link(paths.academy, t('academy'))}
          {link(paths.practice, t('practice'))}
          {link(paths.progress, t('progress'))}
          {link(
            auth.current ? paths.profiles : paths.access,
            t(auth.current ? 'profiles' : 'account'),
          )}
        </nav>
      </>,
    ),
    <Academy
      key={owner + '-' + epoch + '-' + lessonVersion}
      locale={locale}
      go={show}
      record={(done) => record(paths.academy, done)}
    />,
    page(
      t('guide'),
      <>
        {note}
        <Disclosure label="Zwiększ">
          <p>Zwiększ B o A</p>
          <p>{t('addHelp')}</p>
        </Disclosure>
        <Disclosure label="Jeżeli">
          <p>Jeżeli A = 0</p>
          <p>{t('branchHelp')}</p>
        </Disclosure>
        {link(guideFrom, t('back'))}
      </>,
    ),
    page(
      t('progress'),
      <>
        {storage && (
          <p role="status">
            {t(storage as 'nosave' | 'damaged' | 'failedSave')}
          </p>
        )}
        {storage === 'failedSave' &&
          button(t('retrySave'), () => {
            setStorage('')
            setSavedTrace(true)
          })}
        {storage === 'damaged' &&
          button(t('newTask'), () => {
            clearDamagedAnswer()
            setStorage('')
            show(paths.shared)
          })}
        {owner !== 'guest' && (
          <small>
            {t('active')}: {t(owner)}
          </small>
        )}
        {!ownerWork.length ? (
          <p>{t('none')}</p>
        ) : (
          <ul>
            {ownerWork.map((w) => (
              <li key={w.path}>
                {link(
                  w.path,
                  title(w.path) + ' · ' + t(w.done ? 'done' : 'started'),
                )}
                {w.path === paths.practice && practice.stage === 'summary' && (
                  <span>
                    {t('score')}: {score[0]! + score[1]!}/2
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
        {owner !== 'guest' && (
          <Disclosure label={t('history')}>
            <p>{t('version')} 1</p>
            {owner === 'circle' && savedTrace && <p>{t('savedTrace')}</p>}
            {ownerWork.map((w) => (
              <p key={w.path}>
                {title(w.path)} · {t(w.done ? 'done' : 'started')}
              </p>
            ))}
          </Disclosure>
        )}
        <h2>{t('sendTitle')}</h2>
        {note}
        {results[owner] && (
          <p>
            {t('score')}: {results[owner]}
          </p>
        )}
        <p role="status">{t(receipt)}</p>
        {owner === 'guest' ? (
          link(paths.access, t('account'))
        ) : (
          <>
            <div className="actions">
              {receipt === 'local' &&
                button(t('send'), () => setReceipt('pending'), !results[owner])}
              {receipt === 'pending' &&
                button(t('receipt'), () => {
                  setReceipt(submitFails ? 'failure' : 'confirmed')
                  setSubmitFails(false)
                })}
              {receipt === 'failure' &&
                button(t('retry'), () => setReceipt('pending'))}
            </div>
            <nav>
              {link(paths.transfer, t('transfer'))}
              {link(paths.sync, t('device'))}
              {link(paths.profiles, t('profiles'))}
            </nav>
          </>
        )}
      </>,
    ),
    page(
      t('account'),
      <>
        {note}
        {access === 'private' && <p>{t('private')}</p>}
        {['login', 'register'].includes(access) ? (
          <>
            <p>{t(access as 'login' | 'register')}</p>
            {button(t('enter'), () => {
              auth.current = true
              setSignedOut(false)
              show(paths.profiles)
            })}
          </>
        ) : (
          <div className="actions">
            {button(t('login'), () => setAccess('login'))}
            {button(t('register'), () => setAccess('register'))}
          </div>
        )}
        {link(paths.home, t('guest'))}
      </>,
    ),
    page(
      t('profiles'),
      auth.current ? (
        <>
          {note}
          <div className="actions">
            {(['circle', 'triangle'] as const).map((alias) => (
              <Button
                key={alias}
                label={t(alias)}
                pressed={owner === alias}
                onClick={() => {
                  setOwner(alias)
                  resetTransfer()
                  setDeviceStage(0)
                  setStorage('')
                  show(paths.privateProgress)
                }}
              />
            ))}
          </div>
          {owner !== 'guest' && (
            <p>
              {t('active')}: {t(owner)}
            </p>
          )}
          {link(paths.settings, t('settings'))}
        </>
      ) : (
        link(paths.access, t('account'))
      ),
    ),
    page(
      t('transfer'),
      owner === 'guest' ? (
        link(paths.access, t('account'))
      ) : (
        <>
          {note}
          <p>
            {t('active')}: {t(owner)}
          </p>
          {transferStage === 'select' ? (
            <>
              <p>{t('selectWork')}</p>
              {works.guest.map((w) => (
                <label key={w.path} className="check">
                  <input
                    type="checkbox"
                    checked={selected.includes(w.path)}
                    onChange={(e) =>
                      setSelected(
                        e.target.checked
                          ? [...selected, w.path]
                          : selected.filter((p) => p !== w.path),
                      )
                    }
                  />
                  {title(w.path)}
                </label>
              ))}
              {button(t('transfer'), () => move(true), !selected.length)}
            </>
          ) : (
            <>
              <p>{t(transferStage === 'partial' ? 'partial' : 'done')}</p>
              <p>
                {t('received')}: {received.map((w) => title(w.path)).join(', ')}
              </p>
              <p>
                {t('remaining')}:{' '}
                {works.guest.map((w) => title(w.path)).join(', ')}
              </p>
              {transferStage === 'partial' &&
                button(t('retry'), () => move(false))}
            </>
          )}
          {link(paths.profiles, t('cancel'))}
          {link(paths.privateProgress, t('progress'))}
        </>
      ),
    ),
    page(
      t('devices'),
      owner === 'guest' ? (
        link(paths.access, t('account'))
      ) : (
        <>
          {note}
          {deviceStage < 2 ? (
            <>
              <p>{t(deviceStage === 0 ? 'saved' : 'tablet')}</p>
              {button(t(deviceStage === 0 ? 'device' : 'devices'), () =>
                setDeviceStage(deviceStage + 1),
              )}
            </>
          ) : deviceStage === 2 ? (
            <>
              <p>{t('conflict')}</p>
              {(['F1', 'F2'] as const).map((card) => (
                <Button
                  key={card}
                  label={t(card === 'F1' ? 'desktop' : 'tablet')}
                  onClick={() => {
                    setChosen(card)
                    setDeviceStage(3)
                  }}
                />
              ))}
            </>
          ) : (
            <>
              <p>{t(chosen === 'F1' ? 'desktop' : 'tablet')}</p>
              {button(t('open'), () => {
                loadCard(chosen)
                show(paths.lab)
              })}
            </>
          )}
        </>
      ),
    ),
    page(
      t('practice'),
      <>
        {note}
        {practice.stage === 'rules' ? (
          <>
            <p>{t('rules')}</p>
            {button(t('begin'), () => {
              updatePractice({ ...newPractice(), stage: 'active' })
              record(paths.practice)
            })}
          </>
        ) : practice.stage === 'active' ? (
          <>
            <p>
              {t('seconds')}: {practice.seconds}
            </p>
            <nav>
              {link(paths.practiceTotal, q.total)}
              {link(paths.practiceLock, q.lock)}
            </nav>
            {button(t('finish'), () => finishPractice())}
          </>
        ) : practice.stage === 'summary' ? (
          <>
            <h2>
              {t('score')}: {score[0]! + score[1]!}/2
            </h2>
            <p>
              {q.total}: {score[0]}/1 · {q.lock}: {score[1]}/1
            </p>
            {link(paths.progress, t('history'))}
            {button(t('repeat'), () => updatePractice(newPractice()))}
          </>
        ) : (
          <>
            <h2>{t(practice.stage === 'expired' ? 'expired' : 'done')}</h2>
            {button(t('summary'), () =>
              updatePractice({ ...practice, stage: 'summary' }),
            )}
          </>
        )}
      </>,
    ),
    page(
      t('settings'),
      auth.current ? (
        <>
          {note}
          <p>{owner === 'guest' ? t('account') : t(owner)}</p>
          {exitStage === 'warning' ? (
            <>
              <p>{t('warning')}</p>
              {button(t('stay'), () => {
                setExitStage('cancelled')
                show(returnPath)
              })}
              {button(t('exit'), logout)}
            </>
          ) : (
            <>
              {link(paths.profiles, t('profiles'))}
              {button(t('exit'), () => setExitStage('warning'))}
            </>
          )}
        </>
      ) : (
        link(paths.access, t('account'))
      ),
    ),
  ]
  return {
    pages,
    guard,
    entering,
    preset,
    reset,
    layout,
    setLayout,
    owner,
    epoch,
    record,
    recordScore,
    isPractice,
    practice,
    practiceIndex,
    writePractice,
    advance: () =>
      updatePractice({
        ...practice,
        seconds: Math.max(0, practice.seconds - 5),
      }),
    expire: () => finishPractice(true),
  }
}
