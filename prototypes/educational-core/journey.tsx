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
import { AccountEntry } from './AccountEntry'
import { TextField } from '../../src/components/base/TextField'
import { learningCopy } from '../../stories/learning/copy'
import { LiveLab } from './LiveLab'
import { LearnerHome } from '../../src/design-system/learner/LearnerHome'
import { LayerFigure } from './LayerFigure'
import { assemblyCopy } from '../../src/locales/assembly'
import { Academy, initialLesson, type Lesson } from './Academy'
import { Workbench, type Layout, type Draft } from './Workbench'
import { copy } from './journey-copy'
import { en, pl } from './messages'
import {
  paths,
  check,
  destination,
  materialIdentity,
  transferGuestState,
} from './simulation'
import { programs, type Card } from './program'

type Owner =
  | 'guest'
  | 'circle'
  | 'triangle'
  | 'individual'
  | 'created'
  | `child:${string}`
  | `learner:${string}`
type Work = { path: string; done: boolean }
type Score = { material: string; value: string }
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
  clearPrivateAttempts: () => void,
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
  const [results, setResults] = useState<Partial<Record<Owner, Score>>>({})
  function recordScore(value: string, material = path) {
    setResults((old) => ({
      ...old,
      [owner]: { material: materialIdentity(material), value },
    }))
    setReceipt('local')
  }
  const [savedTrace, setSavedTrace] = useState(false)
  const receipt = receipts[owner] ?? 'local'
  const [scratch, setScratch] = useState<Partial<Record<Owner, Draft>>>({})
  const [lessons, setLessons] = useState<Partial<Record<Owner, Lesson>>>({})
  const [lessonVersion, setLessonVersion] = useState(0)
  const ownerWork = works[owner] ?? []
  const resumable = ownerWork.find((work) => !work.done)
  const account = accountCopy[locale]
  const [email, setEmail] = useState('')
  const activeEmail = useRef(learnerEmail)
  const [recoveryEmail, setRecoveryEmail] = useState(learnerEmail)
  const [kind, setKind] = useState<AccountKind>('individual')
  const [registered, setRegistered] = useState(new Map<string, AccountKind>())
  const [activationEmail, setActivationEmail] = useState(newEmail)
  const [passwords, setPasswords] = useState<Record<string, string>>({})
  const [aliases, setAliases] = useState<Partial<Record<Owner, string>>>({})
  const sessionKind = useRef<AccountKind>('family')
  const manager = useRef(false)
  const addedChild: Owner =
    activeEmail.current === parentEmail
      ? 'created'
      : `child:${activeEmail.current}`
  const family: Owner[] =
    activeEmail.current === parentEmail ? ['circle', 'triangle'] : []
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
    if (id === 'individual' || id.startsWith('learner:'))
      return account.individual
    return (
      aliases[id] ??
      t(id === 'circle' ? 'circle' : id === 'triangle' ? 'triangle' : 'guest')
    )
  }
  function enterAccount(email: string, password: string) {
    if (pendingExit) return false
    const accountKind = accountKindFor(email, registered)
    if (!accountKind || password !== passFor(email)) return false
    activeEmail.current = email
    auth.current = true
    sessionKind.current = accountKind
    manager.current = accountKind === 'family'
    setOwner(
      accountKind === 'family'
        ? 'guest'
        : email === learnerEmail
          ? 'individual'
          : `learner:${email}`,
    )
    setSignedOut(false)
    setCreating(false)
    show(accountKind === 'individual' ? paths.privateProgress : paths.profiles)
    return true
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
        ...(old[owner] ?? []).filter(
          (w) => materialIdentity(w.path) !== materialIdentity(next),
        ),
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
  function changeDraft(d: Draft, change: 'program' | 'input') {
    setDrafts((old) => ({ ...old, [owner]: d }))
    if (change === 'program' || !ownerWork.some((w) => w.path === paths.lab))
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
    recordScore(String(score[0]! + score[1]!) + '/2', paths.practice)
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
    clearPrivateAttempts()
    setLessons((old) => ({ guest: old.guest }))
    auth.current = false
    manager.current = false
    setTrust(false)
    setEmail('')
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
    setLessons({})
    setScratch({})
    setOffline(false)
    setPendingExit(false)
    setAliases({})
    setRegistered(new Map())
    setActivationEmail(newEmail)
    setPasswords({})
    setEmail('')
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
    if (owner === 'guest') return
    const outstanding = works.guest.filter((w) => selected.includes(w.path))
    const moving = partial ? outstanding.slice(0, 1) : outstanding
    const moved = new Set(moving.map((w) => materialIdentity(w.path)))
    setWorks((old) => ({
      ...old,
      guest: old.guest.filter((w) => !moved.has(materialIdentity(w.path))),
      [owner]: [
        ...(old[owner] ?? []).filter(
          (w) => !moved.has(materialIdentity(w.path)),
        ),
        ...moving,
      ],
    }))
    for (const w of moving) {
      if (
        [paths.total, paths.shared, paths.inverse, paths.lock].some(
          (p) => p === w.path,
        )
      )
        transferAnswer(w.path, owner)
    }
    if (moved.has(paths.academy))
      setLessons((old) => transferGuestState(old, owner))
    if (moved.has(paths.practice))
      setPracticeByOwner((old) => transferGuestState(old, owner))
    if (moving.length) setReceipt('local')
    setResults((old) => {
      if (old.guest && moved.has(old.guest.material))
        return transferGuestState(old, owner)
      const completed = moving.find((w) => w.done)
      if (!completed) return old
      const material = materialIdentity(completed.path)
      if (material === paths.practice && practiceByOwner.guest) {
        const points = practiceScore(practiceByOwner.guest.submitted)
        return {
          ...old,
          [owner]: { material, value: points[0]! + points[1]! + '/2' },
        }
      }
      if ([paths.total, paths.shared, paths.lock].some((p) => p === material))
        return { ...old, [owner]: { material, value: '1/1' } }
      return old
    })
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
    if (mode === 'lesson') {
      setLessons((old) => ({ ...old, [owner]: initialLesson }))
      setLessonVersion((n) => n + 1)
    }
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
        setResults((old) => ({
          ...old,
          circle: { material: paths.lab, value: '1/3' },
        }))
        setLabVersion((n) => n + 1)
      }
      if (mode === 'submissionError') {
        setResults((old) => ({
          ...old,
          circle: { material: paths.total, value: '0/1' },
        }))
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
  function page(heading: string, body: ReactNode, note = account.demo) {
    return (
      <AccountPanel heading={heading} note={note}>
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
  function accessPanel(
    heading: string,
    body: ReactNode,
    back?: ReactNode,
    viewKey?: string,
    focusOnMount = false,
  ) {
    return (
      <AccountPanel
        heading={heading}
        back={back}
        viewKey={viewKey}
        focusOnMount={focusOnMount}
      >
        {body}
      </AccountPanel>
    )
  }
  const goLogin = link(paths.access, t('backLogin'))
  const passFor = (address: string) => passwords[address] ?? examplePassword
  const score = practiceScore(practice.submitted)
  function practiceScore(submitted: (string | null)[]) {
    return submitted.map((raw, i) =>
      raw !== null && check(i === 0 ? 'total' : 'lock', raw) === 'success'
        ? 1
        : 0,
    )
  }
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
              recordScore(n + '/' + total, paths.lab)
            }}
          />
        ) : (
          <section data-section-screen="">
            <h1>{t('program')}</h1>
            <p data-fixture-note="">{t('sim')}</p>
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
              recordScore(passing + '/' + total, paths.lab)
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
        lessonHref={'?material=' + paths.academy + '#s07'}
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
      lesson={lessons[owner] ?? initialLesson}
      onChange={(lesson) => setLessons((old) => ({ ...old, [owner]: lesson }))}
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
            {t('score')}: {results[owner].value}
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
    pendingExit
      ? accessPanel(
          t('signIn'),
          <>
            <p>{account.pendingBody}</p>
            {button(account.reconnect, () => {
              setPendingExit(false)
              setOffline(false)
            })}
          </>,
          backToGuest,
        )
      : (path === paths.access || path === paths.register) && (
          <AccountEntry
            key={path}
            samplePassword={path === paths.access ? passFor : undefined}
            locale={locale}
            mode={path === paths.register ? 'register' : 'login'}
            initialEmail={path === paths.register ? '' : email}
            onAddress={setEmail}
            onSubmit={
              path === paths.register
                ? (address) => {
                    setActivationEmail(address)
                    setChallenge('sent')
                    setKind('individual')
                    show(paths.verify)
                    return true
                  }
                : enterAccount
            }
            back={backToGuest}
            privateEntry={privateEntry}
            alternate={
              path === paths.register
                ? link(paths.access, t('signIn'))
                : link(paths.register, t('signUp'))
            }
            recover={link(paths.recover, account.recover)}
            trust={trust}
            onTrust={setTrust}
            trustDenied={variant === 'trustDenied'}
          />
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
      t('clockDemo'),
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
    recovery === 'request' && path === paths.recover ? (
      <AccountEntry
        key="recover"
        mode="recover"
        locale={locale}
        initialEmail={email}
        onAddress={setEmail}
        onSubmit={(address) => {
          setRecoveryEmail(address)
          setRecovery('sent')
          return true
        }}
        back={backToGuest}
        alternate={goLogin}
        trust={false}
        onTrust={setTrust}
        trustDenied={false}
      />
    ) : (
      accessPanel(
        recovery === 'sent'
          ? t('checkMail')
          : recovery === 'opened'
            ? t('resetTitle')
            : recovery === 'complete'
              ? t('resetComplete')
              : t('expiredTitle'),
        <>
          {recovery === 'sent' ? (
            <>
              <p>{t('recoverMail')}</p>
              {button(t('resetLink'), () =>
                setRecovery(
                  accountKindFor(recoveryEmail, registered)
                    ? 'opened'
                    : 'expired',
                ),
              )}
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
        path === paths.recover,
      )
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
            <strong>{activationEmail}</strong>
            {button(t('openActivation'), () => {
              setEmail(activationEmail)
              setChallenge(
                accountKindFor(activationEmail, registered)
                  ? 'complete'
                  : 'opened',
              )
            })}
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
                  setRegistered((previous) =>
                    new Map(previous).set(activationEmail, kind),
                  )
                  setEmail(activationEmail)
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
