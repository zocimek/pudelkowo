import { Circle, Triangle, UserRound } from 'lucide-react'
import {
  learnerEmail,
  parentEmail,
  newEmail,
  examplePassword,
  accountKindFor,
  resetExample,
  type AccountKind,
} from './accountFixtures'
import { editorRows } from './workspaceProgram'
import { sentence } from '../../stories/laboratory/rowModel'
import { useRef, useState, type ReactNode } from 'react'
import type { Locale } from '../../src/locales'
import { Button, type ButtonProps } from '../../src/components/base/Button'
import { Disclosure } from '../../src/components/base/Disclosure'
import { accountCopy } from '../../stories/account/copy'
import { AccountPanel } from '../../stories/account/Scene'
import { AccountProof } from './AccountProof'
import { Select } from '../../src/components/base/Select'
import { TextField } from '../../src/components/base/TextField'
import { learningCopy } from '../../stories/learning/copy'
import { LiveLab } from './LiveLab'
import { LearnerHome } from '../../src/design-system/learner/LearnerHome'
import { LayerFigure } from './LayerFigure'
import { assemblyCopy } from '../../src/locales/assembly'
import { Academy } from './Academy'
import { Workbench, type Layout, type Draft } from './Workbench'
import { copy } from './journey-copy'
import { en, pl } from './messages'
import { paths, check, destination } from './simulation'
import { programs, type Card } from './program'

type Owner =
  | 'guest'
  | 'circle'
  | 'triangle'
  | 'individual'
  | 'created'
  | 'newChild'
  | 'newIndividual'
type Work = { path: string; done: boolean }
type Receipt = 'local' | 'pending' | 'confirmed' | 'failure'
const privatePaths: string[] = [
  paths.privateProgress,
  paths.manage,
  paths.profiles,
  paths.transfer,
  paths.sync,
  paths.settings,
]
const entryPaths: string[] = [
  paths.access,
  paths.register,
  paths.verify,
  paths.recover,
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
  individual: [{ path: paths.lab, done: false }],
  created: [],
  newChild: [],
  newIndividual: [],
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
        : 'orbita',
    ),
    [labVersion, setLabVersion] = useState(0),
    [availability, setAvailability] = useState('ready')
  const [privateEntry, setPrivateEntry] = useState(false)
  const guestReturn = useRef<string>(paths.home)
  const [storage, setStorage] = useState(''),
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
  const [scratch, setScratch] = useState<Partial<Record<Owner, Draft>>>({})
  const [lessonVersion, setLessonVersion] = useState(0)
  const ownerWork = works[owner]
  const resumable = ownerWork.find((work) => !work.done)
  const account = accountCopy[locale]
  const [email, setEmail] = useState(learnerEmail)
  const activeEmail = useRef(learnerEmail)
  const [recoveryEmail, setRecoveryEmail] = useState(learnerEmail)
  const [kind, setKind] = useState<AccountKind>('individual')
  const [registeredKind, setRegisteredKind] = useState<AccountKind>()
  const [passwords, setPasswords] = useState<Record<string, string>>({})
  const [aliases, setAliases] = useState<Partial<Record<Owner, string>>>({})
  const sessionKind = useRef<AccountKind>('family')
  const manager = useRef(false)
  const addedChild = activeEmail.current === newEmail ? 'newChild' : 'created'
  const family: Owner[] =
    activeEmail.current === newEmail ? [] : ['circle', 'triangle']
  if (aliases[addedChild]) family.push(addedChild)
  const [aliasDraft, setAliasDraft] = useState('')
  const [creating, setCreating] = useState(false)
  const [aliasError, setAliasError] = useState(false)
  const [challenge, setChallenge] = useState<
    'sent' | 'opened' | 'expired' | 'complete'
  >('expired')
  const [recovery, setRecovery] = useState<
    'request' | 'sent' | 'opened' | 'expired' | 'complete'
  >('request')
  const managementReturn = useRef<string>(paths.privateProgress)
  const [trust, setTrust] = useState(false)
  const [offline, setOffline] = useState(false)
  const [pendingExit, setPendingExit] = useState(false)
  function ownerName(id: Owner) {
    if (id === 'individual' || id === 'newIndividual') return account.individual
    return (
      aliases[id] ??
      t(id === 'circle' ? 'circle' : id === 'triangle' ? 'triangle' : 'guest')
    )
  }
  function enterAccount() {
    if (pendingExit) return
    const accountKind = accountKindFor(email, registeredKind)
    if (!accountKind) return
    activeEmail.current = email
    auth.current = true
    sessionKind.current = accountKind
    manager.current = accountKind === 'family'
    setOwner(
      accountKind === 'family'
        ? 'guest'
        : email === newEmail
          ? 'newIndividual'
          : 'individual',
    )
    setSignedOut(false)
    setCreating(false)
    show(accountKind === 'individual' ? paths.privateProgress : paths.profiles)
  }
  function guard(next: string) {
    if (privatePaths.includes(next) && !auth.current) return paths.access
    if (auth.current && entryPaths.includes(next))
      return manager.current ? paths.profiles : paths.privateProgress
    if (
      auth.current &&
      manager.current &&
      (next === paths.transfer ||
        next === paths.sync ||
        next === paths.privateProgress)
    )
      return paths.profiles
    if (next === paths.manage || next === paths.profiles) {
      if (sessionKind.current === 'individual') return paths.privateProgress
      if (next === paths.profiles && !manager.current) return paths.manage
    }
    return next
  }
  function entering(next: string, mode?: string) {
    if (!auth.current && path === paths.access && next !== paths.access)
      setTrust(false)
    if (
      (next === paths.manage || next === paths.profiles) &&
      !manager.current &&
      path !== paths.manage
    )
      managementReturn.current = path === paths.settings ? returnPath : path
    if (next === paths.guide && path !== paths.guide) setGuideFrom(path)
    if (next === paths.settings && path !== paths.settings) {
      setReturnPath(path)
      setExitStage('settings')
    }
    if (
      !auth.current &&
      (next === paths.access ||
        next === paths.register ||
        privatePaths.includes(next))
    ) {
      if (!entryPaths.includes(path)) {
        const fromPublic = !privatePaths.includes(path)
        guestReturn.current =
          fromPublic && path !== paths.home
            ? path
            : (resumable?.path ?? paths.home)
        setPrivateEntry(privatePaths.includes(next))
        setTrust(false)
      }
    }
    if (
      next === paths.recover &&
      path !== paths.recover &&
      mode !== 'expiredRecovery'
    )
      setRecovery('request')
    if (next === paths.profiles && path !== paths.profiles) {
      setCreating(false)
      setAliasError(false)
      setAliasDraft('')
    }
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
    manager.current = false
    setTrust(false)
    setEmail(learnerEmail)
    setScratch((old) => ({ guest: old.guest }))
    setOwner('guest')
    setSavedTrace(false)
    setSignedOut(true)
    setPrivateEntry(false)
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
    setScratch({})
    setOffline(false)
    setPendingExit(false)
    setAliases({})
    setRegisteredKind(undefined)
    setPasswords({})
    setEmail(learnerEmail)
    activeEmail.current = learnerEmail
    guestReturn.current = paths.home
    setCreating(false)
    manager.current = false
    setPrivateEntry(false)
    setRecovery('request')
    setChallenge('expired')
    setTrust(false)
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
    setSubmitFails(false)
    setEpoch((n) => n + 1)
    setAvailability('ready')
    setLabVersion((n) => n + 1)
    setLayout('orbita')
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
    if (mode === 'trustedReturn') {
      auth.current = true
      sessionKind.current = 'family'
      manager.current = false
      setOwner('circle')
      setTrust(true)
      setSignedOut(false)
      activeEmail.current = parentEmail
      setWorks((old) => ({
        ...old,
        circle: [{ path: paths.lab, done: false }],
      }))
    }
    if (mode === 'offlineExit') {
      activeEmail.current = parentEmail
      setOffline(true)
      auth.current = true
      sessionKind.current = 'family'
      manager.current = false
      setOwner('circle')
    }
    if (mode === 'expiredActivation') setChallenge('expired')
    if (mode === 'expiredRecovery') setRecovery('expired')
    if (mode === 'trustDenied') {
      auth.current = false
      manager.current = false
      setOwner('guest')
      setTrust(false)
    }
    if (mode === 'firstVisit') reset()
    if (mode === 'lesson') setLessonVersion((n) => n + 1)
    if (mode === 'return') {
      auth.current = false
      setOwner('guest')
    }
    if (mode === 'private') {
      auth.current = false
      setOwner('guest')
      setPrivateEntry(true)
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
        sessionKind.current = 'family'
        manager.current = false
        activeEmail.current = parentEmail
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
  function button(
    label: string,
    action: () => void,
    options: Pick<ButtonProps, 'disabled' | 'variant'> = {},
  ) {
    return <Button label={label} onClick={action} {...options} />
  }
  function page(heading: string, body: ReactNode) {
    return (
      <AccountPanel heading={heading} note={account.demo}>
        {body}
      </AccountPanel>
    )
  }
  const backToGuest = link(
    guestReturn.current,
    t(
      guestReturn.current === paths.progress
        ? 'backProgress'
        : guestReturn.current === paths.home
          ? 'learnWithout'
          : 'backWork',
    ),
  )
  const mailOptions = [
    learnerEmail,
    parentEmail,
    ...(registeredKind ? [newEmail] : []),
  ].map((value) => ({ value, label: value }))
  const mailField = (
    <Select
      label={t('email')}
      value={email}
      onChange={(next) => {
        setEmail(next)
        setTrust(false)
      }}
      options={mailOptions}
    />
  )
  function accessPanel(
    heading: string,
    body: ReactNode,
    back?: ReactNode,
    viewKey?: string,
  ) {
    return (
      <AccountPanel heading={heading} back={back} viewKey={viewKey}>
        {body}
      </AccountPanel>
    )
  }
  const goLogin = link(paths.access, t('backLogin'))
  const passFor = (address: string) => passwords[address] ?? examplePassword
  const score = practice.submitted.map((raw, i) =>
    raw !== null && check(i === 0 ? 'total' : 'lock', raw) === 'success'
      ? 1
      : 0,
  )
  const pages = [
    <>
      {layout === 'orbita' ? (
        availability === 'ready' ? (
          <LiveLab
            key={owner + '-' + labVersion + '-' + epoch}
            locale={locale}
            draft={drafts[owner] ?? seedDraft}
            active={path === paths.lab || path === paths.memberLab}
            onDraft={changeDraft}
            onStart={() => {
              if (!ownerWork.some((w) => w.path === paths.lab))
                record(paths.lab)
            }}
            onCheck={(n, total) => {
              record(paths.lab, n === total)
              recordScore(n + '/' + total)
            }}
          />
        ) : (
          <section data-section-screen="">
            <h1>{t('program')}</h1>
            <p>
              {t(availability === 'preparing' ? 'preparing' : 'unavailable')}
            </p>
            {button(t('retry'), () => setAvailability('ready'))}
          </section>
        )
      ) : (
        <div className="research-editor">
          <Workbench
            key={owner + '-' + labVersion + '-' + epoch}
            locale={locale}
            layout={layout}
            draft={drafts[owner] ?? seedDraft}
            onDraft={changeDraft}
            onStart={() => {
              if (!ownerWork.some((w) => w.path === paths.lab))
                record(paths.lab)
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
        </div>
      )}
      <nav>
        {layout === 'orbita' && link(paths.guide, t('blocksHelp'))}
        {link(paths.scenario, q.trays)}
        {link(paths.progress, t('progress'))}
      </nav>
    </>,
    <>
      <LearnerHome
        key={owner + '-' + epoch}
        locale={locale}
        returning={!!resumable}
        activity={
          resumable
            ? {
                title: title(resumable.path),
                illustration:
                  resumable.path !== paths.lock &&
                  resumable.path !== paths.practice ? (
                    <LayerFigure locale={locale} />
                  ) : null,
                href:
                  '?material=' +
                  encodeURIComponent(resumable.path) +
                  '#' +
                  destination(resumable.path),
              }
            : undefined
        }
        links={{
          lab: '?material=' + paths.lab + '#s05',
          academy: '?material=' + paths.academyPath + '#s20',
          library: '?material=' + paths.library + '#s01',
        }}
      />
      {signedOut && <p role="status">{t('signedOut')}</p>}
      {pendingExit && (
        <section data-account-panel="">
          <p>{account.pendingBody}</p>
          {button(account.reconnect, () => {
            setPendingExit(false)
            setOffline(false)
          })}
        </section>
      )}
      <nav data-journey-links="">
        {link(paths.scenario, t('start'))}
        {link(paths.practice, t('practice'))}
        {link(paths.progress, t('progress'))}
        {link(auth.current ? paths.settings : paths.access, t('account'))}
      </nav>
    </>,
    <Academy
      key={owner + '-' + epoch + '-' + lessonVersion}
      locale={locale}
      go={show}
      record={(done) => record(paths.academy, done)}
    />,
    <div data-learning-scene="">
      <header>
        <h1>{t('guide')}</h1>
      </header>
      <section data-learning-panel="">
        <Disclosure label={assemblyCopy[locale].operations.add}>
          <code>
            {assemblyCopy[locale].operations.add} B {assemblyCopy[locale].by} A
          </code>
          <p>{t('addHelp')}</p>
        </Disclosure>
        <Disclosure label={assemblyCopy[locale].operations.condition}>
          <code>{assemblyCopy[locale].operations.condition} A = 0</code>
          <p>{t('branchHelp')}</p>
        </Disclosure>
      </section>
      {link(guideFrom, t('back'))}
    </div>,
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
            {t('active')}: {ownerName(owner)}
          </small>
        )}
        {!ownerWork.length ? (
          <p>{t('none')}</p>
        ) : (
          <ul data-account-list="">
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
                button(t('send'), () => setReceipt('pending'), {
                  disabled: !results[owner],
                })}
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
              {sessionKind.current === 'family' &&
                link(paths.profiles, account.manage)}
            </nav>
          </>
        )}
      </>,
    ),
    accessPanel(
      path === paths.register ? t('signUp') : t('signIn'),
      pendingExit ? (
        <>
          <p>{account.pendingBody}</p>
          {button(account.reconnect, () => {
            setPendingExit(false)
            setOffline(false)
          })}
        </>
      ) : path === paths.register ? (
        <>
          <p>{t('signUpBody')}</p>
          <p>
            <strong>{t('email')}</strong>
            <br />
            {newEmail}
          </p>
          {button(t('sendActivation'), () => {
            setChallenge('sent')
            setKind('individual')
            show(paths.verify)
          })}
          <p data-access-divider="">
            {t('haveAccount')} {link(paths.access, t('signIn'))}
          </p>
        </>
      ) : (
        <>
          {privateEntry && <p>{t('privateSignIn')}</p>}
          {mailField}
          {path === paths.access && (
            <AccountProof
              key={email}
              locale={locale}
              expected={passFor(email)}
              label={t('password')}
              action={t('signIn')}
              onSuccess={enterAccount}
            >
              <details data-trust-option="">
                <summary>{t('ownDevice')}</summary>
                <p>
                  {variant === 'trustDenied'
                    ? account.unavailableTrust
                    : account.trustHelp}
                </p>
                <label data-account-choice="">
                  <input
                    type="checkbox"
                    checked={trust}
                    disabled={variant === 'trustDenied'}
                    onChange={(e) => setTrust(e.target.checked)}
                  />
                  {account.trust}
                </label>
              </details>
            </AccountProof>
          )}
          {link(paths.recover, account.recover)}
          <p data-access-caption="">{t('sharedExit')}</p>
          <p data-access-divider="">
            {t('noAccount')} {link(paths.register, t('signUp'))}
          </p>
        </>
      ),
      backToGuest,
      path === paths.register ? 'register' : 'login',
    ),
    accessPanel(
      creating || !family.length
        ? t(family.length ? 'addProfile' : 'firstProfile')
        : t('pickLearner'),
      manager.current && auth.current ? (
        <>
          {creating || !family.length ? (
            <form
              data-access-form=""
              onSubmit={(e) => {
                e.preventDefault()
                if (
                  !aliasDraft.trim() ||
                  family.some((f) => ownerName(f) === aliasDraft.trim())
                ) {
                  setAliasError(true)
                  e.currentTarget.querySelector('input')?.focus()
                  return
                }
                setAliases((previous) => ({
                  ...previous,
                  [addedChild]: aliasDraft.trim(),
                }))
                setCreating(false)
                setAliasDraft('')
              }}
            >
              <p>{t('firstHelp')}</p>
              <TextField
                label={account.alias}
                value={aliasDraft}
                error={aliasError ? account.otherAlias : undefined}
                onChange={(v) => {
                  setAliasDraft(v)
                  setAliasError(false)
                }}
              />
              <Button type="submit" label={account.create} />
              {family.length > 0 &&
                button(account.cancel, () => setCreating(false), {
                  variant: 'secondary',
                })}
            </form>
          ) : (
            <>
              <p>{t('profileHelp')}</p>
              <div data-profile-list="">
                {family.map((id) => (
                  <Button
                    key={id}
                    icon={
                      id === 'circle' ? (
                        <Circle />
                      ) : id === 'triangle' ? (
                        <Triangle />
                      ) : (
                        <UserRound />
                      )
                    }
                    label={ownerName(id)}
                    variant="outline"
                    onClick={() => {
                      manager.current = false
                      setOwner(id)
                      resetTransfer()
                      setDeviceStage(0)
                      setStorage('')
                      show(paths.privateProgress)
                    }}
                  />
                ))}
              </div>
              {!aliases[addedChild] &&
                button(
                  t('addProfile'),
                  () => {
                    setAliasDraft('')
                    setAliasError(false)
                    setCreating(true)
                  },
                  { variant: 'secondary' },
                )}
            </>
          )}
          <div data-access-divider="">
            {link(paths.settings, account.logout)}
          </div>
        </>
      ) : (
        <p>{account.permissionBody}</p>
      ),
      undefined,
      creating || !family.length ? 'create' : 'pick',
    ),
    page(
      t('transfer'),
      owner === 'guest' ? (
        link(paths.access, t('account'))
      ) : (
        <>
          <p>
            {t('active')}: {ownerName(owner)}
          </p>
          {transferStage === 'select' ? (
            <>
              <p>{t('selectWork')}</p>
              {works.guest.map((w) => (
                <label key={w.path} data-account-choice="">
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
              {button(t('transfer'), () => move(true), {
                disabled: !selected.length,
              })}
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
          {link(paths.privateProgress, t('cancel'))}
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
              <div data-account-version="">
                <h3>{t('desktop')}</h3>
                <pre>
                  {editorRows(programs.F1)
                    .map((r) => sentence(r, [], locale))
                    .join('\n')}
                </pre>
              </div>
              <div data-account-version="">
                <h3>{t('tablet')}</h3>
                <pre>
                  {editorRows(programs.F2)
                    .map((r) => sentence(r, [], locale))
                    .join('\n')}
                </pre>
              </div>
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
            <p data-practice-clock="">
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
    accessPanel(
      t('settings'),
      auth.current ? (
        <>
          <p>{owner === 'guest' ? t('account') : ownerName(owner)}</p>
          <p>{trust ? account.trusted : account.untrusted}</p>
          {exitStage === 'warning' ? (
            <>
              <p>
                {t(
                  owner !== 'guest' &&
                    (ownerWork.length || results[owner]) &&
                    receipt !== 'confirmed'
                    ? 'warning'
                    : 'leaveGuest',
                )}
              </p>
              {button(t('stay'), () => {
                setExitStage('cancelled')
                show(returnPath)
              })}
              {button(
                t('exit'),
                () => {
                  setPendingExit(offline)
                  logout()
                },
                { variant: 'destructive' },
              )}
            </>
          ) : (
            <>
              {sessionKind.current === 'family' &&
                link(paths.profiles, account.manage)}
              {button(t('exit'), () => setExitStage('warning'))}
              {link(returnPath, account.cancel)}
            </>
          )}
        </>
      ) : (
        link(paths.access, t('account'))
      ),
    ),
    accessPanel(
      recovery === 'request'
        ? account.recover
        : recovery === 'sent'
          ? t('checkMail')
          : recovery === 'opened'
            ? t('resetTitle')
            : recovery === 'complete'
              ? t('resetComplete')
              : t('expiredTitle'),
      <>
        {recovery === 'request' ? (
          <>
            <p>{t('recoverHelp')}</p>
            {mailField}
            {button(t('sendRecovery'), () => {
              setRecoveryEmail(email)
              setRecovery('sent')
            })}
          </>
        ) : recovery === 'sent' ? (
          <>
            <p>{t('recoverMail')}</p>
            {button(t('resetLink'), () => setRecovery('opened'))}
          </>
        ) : recovery === 'opened' && path === paths.recover ? (
          <AccountProof
            locale={locale}
            label={t('newPassword')}
            expected={resetExample(passFor(recoveryEmail))}
            action={account.reset}
            onSuccess={() => {
              setPasswords((old) => ({
                ...old,
                [recoveryEmail]: resetExample(passFor(recoveryEmail)),
              }))
              setEmail(recoveryEmail)
              setRecovery('complete')
              show(paths.recover)
            }}
          />
        ) : recovery === 'expired' ? (
          <>
            <p>{account.expiredLink}</p>
            {button(t('newLink'), () => setRecovery('request'))}
          </>
        ) : (
          <p>{t('canSignIn')}</p>
        )}
        {recovery === 'complete'
          ? button(t('signIn'), () => show(paths.access))
          : goLogin}
      </>,
      backToGuest,
      recovery,
    ),
    accessPanel(
      challenge === 'sent'
        ? t('checkMail')
        : challenge === 'opened'
          ? t('goal')
          : challenge === 'complete'
            ? t('activeAccount')
            : t('expiredTitle'),
      <>
        {challenge === 'sent' ? (
          <>
            <p>{t('sentActivation')}</p>
            <strong>{newEmail}</strong>
            {button(t('openActivation'), () =>
              setChallenge(registeredKind ? 'complete' : 'opened'),
            )}
          </>
        ) : challenge === 'opened' ? (
          <>
            <fieldset data-access-intent="">
              <legend className="sr-only">{t('goal')}</legend>
              {(['individual', 'family'] as const).map((k) => (
                <label key={k} data-account-choice="">
                  <input
                    type="radio"
                    name="new-account-kind"
                    checked={kind === k}
                    onChange={() => setKind(k)}
                  />
                  {t(k === 'individual' ? 'forMe' : 'forKids')}
                </label>
              ))}
            </fieldset>
            {path === paths.verify && (
              <AccountProof
                locale={locale}
                expected={examplePassword}
                label={t('newPassword')}
                action={t('activateNow')}
                onSuccess={() => {
                  setRegisteredKind(kind)
                  setEmail(newEmail)
                  setChallenge('complete')
                }}
              />
            )}
          </>
        ) : challenge === 'expired' ? (
          <>
            <p>{account.expiredLink}</p>
            {button(t('newLink'), () => {
              setChallenge('sent')
              setKind('individual')
            })}
          </>
        ) : (
          <p>{t('canSignIn')}</p>
        )}
        {challenge === 'complete'
          ? button(t('signIn'), () => show(paths.access))
          : goLogin}
      </>,
      backToGuest,
      challenge,
    ),
    accessPanel(
      t('manageTitle'),
      auth.current &&
        sessionKind.current === 'family' &&
        path === paths.manage ? (
        <>
          <p>{t('manageHelp')}</p>
          <AccountProof
            locale={locale}
            label={t('password')}
            parentConfirmation
            expected={passFor(activeEmail.current)}
            action={t('manageSubmit')}
            onSuccess={() => {
              manager.current = true
              show(paths.profiles)
            }}
          />
          {link(managementReturn.current, t('toLearning'))}
        </>
      ) : (
        <p>{account.permissionBody}</p>
      ),
    ),
    <LiveLab
      key={'scratch-' + owner + '-' + epoch}
      locale={locale}
      scratch
      active={path === paths.scratch}
      draft={scratch[owner] ?? seedDraft}
      onDraft={(d) => setScratch((old) => ({ ...old, [owner]: d }))}
      onStart={() => {}}
      onCheck={() => {}}
    />,
    <div data-learning-scene="">
      <header>
        <h1>{learningCopy[locale].pathTitle}</h1>
        <p>{learningCopy[locale].pathText}</p>
      </header>
      <section data-learner-hero="">
        <div>
          <h2>{t('lesson')}</h2>
          <p>{learningCopy[locale].lessonAbout}</p>
          {link(paths.academy, learningCopy[locale].continue)}
        </div>
        <LayerFigure locale={locale} />
      </section>
    </div>,
  ]
  return {
    pages,
    ownerLabel: ownerName(owner),
    signedIn: auth.current,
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
