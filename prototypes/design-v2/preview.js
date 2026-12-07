const params = new URLSearchParams(location.search)
const design = ['atlas', 'studio'].includes(params.get('design'))
  ? params.get('design')
  : 'workbench'
let screen = ['build', 'execution', 'academy'].includes(params.get('screen'))
  ? params.get('screen')
  : 'home'
let locale = params.get('lang') === 'en' ? 'en' : 'pl'
let theme = params.get('theme') === 'dark' ? 'dark' : 'light'
const original = [
  ['read', 'A'],
  ['add', 'B', 'A'],
  ['add', 'B', 'A'],
  ['add', 'B', 'A'],
  ['print', 'B'],
]
const operations = {
  read: 'Wczytaj do',
  add: 'Zwiększ',
  print: 'Wypisz pudełko',
}
const letters = ['A', 'B', 'C', 'D']
const numbers = [
  [0, 0],
  [4, 0],
  [4, 4],
  [4, 8],
  [4, 12],
  [4, 12],
]
let program = structuredClone(original)
let step = screen === 'execution' ? 3 : 0
let answer = 0
let selected = 2
let expanded = !matchMedia('(max-width: 47rem)').matches
let dragging = null
let t
const page = document.querySelector('.page')
const icons = {
  lab: 'M4 5h16M8 5v6l-4 7a1 1 0 0 0 1 2h14a1 1 0 0 0 1-2l-4-7V5M7 15h10',
  book: 'M3 5q5-2 9 2 4-4 9-2v13q-5-2-9 2-4-4-9-2zM12 7v13',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  moon: 'M19 15A8 8 0 0 1 9 4a8 8 0 1 0 10 11z',
  sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2 M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  user: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 8 0 0 1 16 0',
  step: 'M5 5l10 7-10 7zM18 5v14',
  layers: 'M3 8l9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5',
  plus: 'M12 5v14M5 12h14',
  cross: 'M6 6l12 12M6 18 18 6',
  up: 'm6 15 6-6 6 6',
  down: 'm6 9 6 6 6-6',
  grip: 'M9 5h.2M15 5h.2M9 12h.2M15 12h.2M9 19h.2M15 19h.2',
  reset: 'M4 11a8 8 0 1 1 2 7M4 4v7h7',
}
function icon(name) {
  return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${name === 'grip' ? 3.5 : 1.75}" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`
}
function link(target, label, styles = '') {
  const url = new URLSearchParams({
    design,
    screen: target,
    lang: locale,
    theme,
  })
  return `<a class="${styles}" data-go="${target}" href="?${url}" ${target === screen ? 'aria-current="page"' : ''}>${label}</a>`
}
function action(id, label, styles = '', extra = '') {
  return `<button type="button" class="${styles}" data-act="${id}" ${extra}>${label}</button>`
}
function title(section, name, sub = '') {
  return `<div class="crumb">${link('home', 'AlgoLab')} <span>/</span> ${section}</div><div class="screen-title"><h1>${name}</h1>${sub ? `<p>${sub}</p>` : ''}</div>`
}
function homeScreen() {
  const row = (target, symbol, name, description) =>
    link(
      target,
      `<span class="symbol">${icon(symbol)}</span><div><h3>${name}</h3><p>${description}</p></div><span class="arrow">${icon('arrow')}</span>`,
      'activity-row',
    )
  return (
    title(t.home, t.homeTitle, t.homeSub) +
    `<div class="home-grid"><section class="feature"><div class="feature-copy"><p class="kicker">${t.resume} · Assembly</p><h2>${t.trays}</h2><p>${t.challenge}</p>${link('build', t.resumeAction + icon('arrow'), 'primary')}</div>${trayDiagram()}</section><section class="activity-list"><h2>${t.activities}</h2>${row('academy', 'book', t.academy, t.missionSub)}${row('build', 'lab', t.lab, t.labSub)}</section></div>`
  )
}
function modes() {
  return `<nav class="modes" aria-label="${t.mode}">${link('build', t.build)}${link('execution', t.execution)}</nav>`
}
function head(name, aside = '') {
  return `<div class="panel-head"><h2>${name}</h2>${aside}</div>`
}
function labelOf(row) {
  return (
    operations[row[0]] + ' ' + row[1] + (row[0] === 'add' ? ' o ' + row[2] : '')
  )
}
function field(index, slot, value) {
  return `<select data-field="${slot}" data-index="${index}" aria-label="${t.line} ${index + 1} · ${slot === 1 ? t.operand : t.source}">${letters.map((v) => `<option ${v === value ? 'selected' : ''}>${v}</option>`).join('')}</select>`
}
function editorRow(row, index) {
  const label = t.line + ' ' + (index + 1)
  const tool = (name, symbol, disabled = false) =>
    action(
      name,
      icon(symbol),
      name,
      `data-index="${index}" aria-label="${t[name]} · ${label}" ${disabled ? 'disabled' : ''}`,
    )
  return `<li class="line" data-family="${row[0]}" data-index="${index}" data-selected="${index === selected}">${action('select-row', String(index + 1), 'line-no', `data-index="${index}" aria-label="${label}" aria-pressed="${index === selected}"`)}<span class="row-tools"><span class="grip" draggable="true" title="${t.move}">${icon('grip')}</span><span class="arrows">${tool('up', 'up', index === 0)}${tool('down', 'down', index === program.length - 1)}</span></span><span class="operation"><b>${operations[row[0]]}</b> ${field(index, 1, row[1])} ${row[0] === 'add' ? 'o ' + field(index, 2, row[2]) : ''}</span>${action('remove', icon('cross'), 'delete', `data-index="${index}" aria-label="${t.remove} · ${label}"`)}</li>`
}
function isExample() {
  return JSON.stringify(program) === JSON.stringify(original)
}
function buildScreen() {
  const insert = (op) =>
    action('add', icon('plus') + operations[op], 'insert', `data-op="${op}"`)
  return (
    title(t.lab, t.trays) +
    modes() +
    `<div class="work-grid"><details class="task" ${expanded ? 'open' : ''}><summary>${t.task}</summary><div class="task-body">${trayDiagram()}<p>${t.prompt}</p><div class="example"><strong>${t.example}</strong><dl><div><dt>${t.input}</dt><dd>4</dd></div><div><dt>${t.output}</dt><dd>12</dd></div></dl><small>${t.explanation}</small></div></div></details><section class="editor">${head(t.program, `<small>${t.draft}</small>`)}<div class="actions build-actions">${action('step', icon('step') + t.step, 'primary', isExample() ? '' : 'disabled')}${isExample() ? '' : action('restore', t.restore)}</div><ol class="program" data-assembly-editor>${program.map(editorRow).join('')}</ol>${program.length ? '' : `<p class="notice">${t.empty}</p>`}${isExample() ? '' : `<p class="notice" role="status">${t.modified}</p>`}</section><aside class="library">${head(t.library)}<div class="palette"><h3>${t.readGroup}</h3>${insert('read')}${insert('print')}<h3>${t.mathGroup}</h3>${insert('add')}</div></aside></div>`
  )
}
function executionScreen() {
  if (!isExample())
    return (
      title(t.lab, t.trays) +
      modes() +
      `<section class="observation"><p>${t.modified}</p>${action('restore', t.restore, 'primary')}</section>`
    )
  const [a, b] = numbers[step]
  const effect =
    step === 0
      ? t.ready
      : step === 5
        ? t.printed
        : step === 1
          ? 'A: 0 → 4'
          : 'B: ' + numbers[step - 1][1] + ' → ' + b
  const next =
    step === 5
      ? t.end
      : t.line + ' ' + (step + 1) + ' · ' + labelOf(original[step])
  const cells = letters
    .map((letter, i) => {
      const changed =
        (step === 1 && i === 0) || (step > 1 && step < 5 && i === 1)
      const cue =
        changed && design === 'workbench'
          ? `<span class="change-cue">${t.changed}</span>`
          : ''
      return `<div class="box" data-box="${letter}" data-changed="${changed}"><small>${letter}</small>${cue}<strong>${[a, b, 0, 0][i]}</strong></div>`
    })
    .join('')
  return (
    title(t.lab, t.trays) +
    modes() +
    `<div class="exec-grid"><section class="observation">${head(t.effect)}<div class="effect" aria-live="polite"><small>${step ? t.last + ' · ' + t.line + ' ' + step : t.before}</small>${step ? `<h3>${labelOf(original[step - 1])}</h3>` : ''}<strong>${effect}</strong></div><div class="next"><small>${t.next}</small><b>${next}</b></div><div class="actions">${action('step', icon('step') + t.step, 'primary', step === 5 ? 'disabled' : '')}${action('reset', icon('reset') + t.reset)}${link('build', t.back)}</div></section><section class="memory">${head(t.boxes)}<div class="boxes">${cells}</div><dl class="io"><div><dt>${t.input} · ${step ? t.consumed : t.unread}</dt><dd>4</dd></div><div><dt>${t.output}</dt><dd>${step === 5 ? '<code>12</code>' : t.emptyOut}</dd></div></dl></section><section class="listing">${head(t.trace)}<ol class="trace">${original.map((row, i) => `<li class="${i === step - 1 ? 'last' : i === step ? 'upcoming' : ''}" ${i === step ? 'aria-current="step"' : ''}><span class="line-no">${i + 1}</span><b>${labelOf(row)}</b><small>${i === step - 1 ? t.now : i === step ? t.then : ''}</small></li>`).join('')}</ol></section></div>`
  )
}
function academyScreen() {
  return (
    title(t.academy, t.mission) +
    `<div class="lesson-grid"><section class="lesson-figure">${trayDiagram(answer === 8 ? 2 : 1)}<p>${t.collected} <b>B = ${answer === 8 ? 8 : 4}</b></p></section><section class="question"><p class="kicker">${t.lesson} · ${t.trays}</p><h2>${t.choose}</h2><p>${t.prediction}</p><div class="choices">${[4, 8, 12].map((n) => action('answer', n, '', `data-value="${n}" aria-pressed="${answer === n}"`)).join('')}</div><p role="status" class="answer" data-correct="${answer === 8}">${answer === 8 ? t.right : answer ? t.wrong : ''}</p>${answer === 8 ? action('example-step', t.seeProgram + icon('arrow'), 'primary') : ''}<details><summary>${t.hint}</summary><p>${t.hintText}</p></details></section></div>`
  )
}
function render() {
  t = locale === 'pl' ? pl : en
  Object.assign(document.body.dataset, { design, theme, screen })
  document.documentElement.lang = locale
  document.title = 'AlgoLab · ' + t[screen] + ' · ' + design
  document.querySelector('.mast').innerHTML =
    link(
      'home',
      `<span class="brand-mark">${icon('layers')}</span>AlgoLab`,
      'brand',
    ) +
    `<nav class="site-nav" aria-label="${t.home}">${link('home', t.home)}${link('academy', t.academy)}${link(screen === 'execution' ? 'execution' : 'build', t.lab)}</nav><div class="prefs">${action('language', locale.toUpperCase(), 'pref', `aria-label="${locale.toUpperCase()} · ${t.language}"`)}${action('theme', icon(theme === 'light' ? 'moon' : 'sun'), 'pref', `aria-label="${t.theme}"`)}<details class="guest"><summary>${icon('user')}${t.guest}</summary><p>${t.guestInfo}</p></details></div>`
  page.innerHTML = {
    home: homeScreen,
    build: buildScreen,
    execution: executionScreen,
    academy: academyScreen,
  }[screen]()
  document.querySelector('.review').innerHTML =
    `<span>${t.sample} · ${{ workbench: 'A / Orbita', atlas: 'B / Atlas', studio: 'C / Studio' }[design]}</span><a href="index.html">${t.options} ↗</a>`
}
function updateUrl() {
  const url = new URL(location.href)
  url.search = new URLSearchParams({ design, screen, theme, lang: locale })
  if (location.protocol !== 'file:') history.replaceState(null, '', url)
}
function focusAfter(selector) {
  const el = document.querySelector(selector)
  if (el) el.focus()
}
function moveRow(from, to) {
  if (to < 0 || to >= program.length) return
  const [row] = program.splice(from, 1)
  program.splice(to, 0, row)
  selected = to
  step = 0
}
document.addEventListener(
  'toggle',
  (event) => {
    if (event.target.matches('details.task')) expanded = event.target.open
  },
  true,
)
document.addEventListener('change', (event) => {
  const field = event.target.closest('select[data-field]')
  if (!field) return
  selected = Number(field.dataset.index)
  program[selected][Number(field.dataset.field)] = field.value
  step = 0
  render()
  focusAfter(
    `select[data-index="${selected}"][data-field="${field.dataset.field}"]`,
  )
})
document.addEventListener('click', (event) => {
  const el = event.target.closest('[data-go],[data-act]')
  if (!el || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
    return
  event.preventDefault()
  const act = el.dataset.act
  let focus
  const prev = screen
  if (el.dataset.go) screen = el.dataset.go
  else if (act === 'select-row') {
    selected = Number(el.dataset.index)
    focus = `[data-act="select-row"][data-index="${selected}"]`
  } else if (act === 'theme') theme = theme === 'dark' ? 'light' : 'dark'
  else if (act === 'language') locale = locale === 'pl' ? 'en' : 'pl'
  else if (act === 'step') {
    screen = 'execution'
    step = Math.min(5, step + 1)
  } else if (act === 'reset') step = 0
  else if (act === 'restore' || act === 'example-step') {
    program = structuredClone(original)
    step = act === 'example-step' ? 3 : 0
    selected = 2
    if (act === 'example-step') screen = 'execution'
    else focus = '[data-act="step"]'
  } else if (act === 'answer') {
    answer = Number(el.dataset.value)
    focus = `[data-value="${answer}"]`
  } else if (act === 'up' || act === 'down') {
    moveRow(
      Number(el.dataset.index),
      Number(el.dataset.index) + (act === 'up' ? -1 : 1),
    )
    focus = `select[data-index="${selected}"]`
  } else if (act === 'remove') {
    program.splice(Number(el.dataset.index), 1)
    step = 0
    selected = Math.min(Number(el.dataset.index), program.length - 1)
    focus =
      selected < 0 ? '[data-act="add"]' : `select[data-index="${selected}"]`
  } else if (act === 'add') {
    selected = Math.min(selected + 1, program.length)
    const op = el.dataset.op
    program.splice(
      selected,
      0,
      op === 'add' ? ['add', 'B', 'A'] : [op, op === 'read' ? 'A' : 'B'],
    )
    step = 0
    focus = `select[data-index="${selected}"]`
  }
  render()
  updateUrl()
  if (prev !== screen) {
    window.scrollTo(0, 0)
    if (screen === 'build' && prev === 'execution')
      focus = program.length
        ? `select[data-index="${selected}"]`
        : '[data-act="add"]'
    else {
      page.querySelector('h1').tabIndex = -1
      focus = 'h1'
    }
  } else if (act === 'step' && step === 5) focus = '[data-act="reset"]'
  if (focus || act) focusAfter(focus || `[data-act="${act}"]`)
})
document.addEventListener('dragstart', (event) => {
  if (!event.target.matches('.grip')) return
  dragging = Number(event.target.closest('li').dataset.index)
  event.dataTransfer.setData('text/plain', String(dragging))
})
document.addEventListener('dragover', (event) => {
  if (dragging !== null && event.target.closest('.line')) event.preventDefault()
})
document.addEventListener('drop', (event) => {
  const row = event.target.closest('.line')
  if (!row || dragging === null) return
  event.preventDefault()
  moveRow(dragging, Number(row.dataset.index))
  dragging = null
  render()
  focusAfter(`select[data-index="${selected}"]`)
})
document.addEventListener('dragend', () => {
  dragging = null
})
render()
