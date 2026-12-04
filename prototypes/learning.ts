// Loaded before app.js. All persistent demo data stays on this device.
const tr = (pl: string, en: string) => (language === 'pl' ? pl : en)
type Pair = [string, string]
const pick = (pair: Pair) => tr(...pair)
const chapters: Pair[] = [
  ['Pierwszy program', 'First program'],
  ['Pudełka', 'Boxes'],
  ['Arytmetyka', 'Arithmetic'],
  ['Wejście i wyjście', 'Input and output'],
  ['Warunki', 'Conditions'],
  ['Skoki i pętle', 'Jumps and loops'],
  ['Wzory tekstowe', 'Text patterns'],
  ['Rozwiązywanie problemów', 'Problem solving'],
  ['Optymalizacja', 'Optimization'],
  ['Trening konkursowy', 'Contest preparation'],
]
type Card = { prompt: Pair; idea: Pair; answers: Pair[]; correct: number }
const cards: Card[] = [
  {
    idea: [
      'Konsola pokazuje to, co wypisze program.',
      'The console shows what the program prints.',
    ],
    prompt: [
      'Wypisz napis „Hej”. Co zobaczysz?',
      'Print the text “Hej”. What appears?',
    ],
    answers: [
      ['Hej', 'Hej'],
      ['0', '0'],
    ],
    correct: 0,
  },
  {
    idea: [
      'Kopia liczby zostaje w drugim pudełku.',
      'A copied number stays in the second box.',
    ],
    prompt: [
      'A = 2. Skopiuj A do B. Zwiększ A o 1. Ile jest w B?',
      'A = 2. Copy A to B. Increase A by 1. What is in B?',
    ],
    answers: [
      ['3', '3'],
      ['2', '2'],
    ],
    correct: 1,
  },
  {
    idea: [
      'Zwiększenie dodaje do liczby w pudełku.',
      'Increasing adds to the number in a box.',
    ],
    prompt: [
      'A = 4. Dodaj do A liczbę 3. Jaki jest wynik?',
      'A = 4. Add 3 to A. What is the result?',
    ],
    answers: [
      ['7', '7'],
      ['3', '3'],
    ],
    correct: 0,
  },
  {
    idea: [
      'Każdy odczyt bierze kolejną liczbę.',
      'Each read takes the next input.',
    ],
    prompt: [
      'Wejście: 8 3. Wczytaj dwa razy do A. Ile jest w A?',
      'Input: 8 3. Read into A twice. What is in A?',
    ],
    answers: [
      ['8', '8'],
      ['3', '3'],
    ],
    correct: 1,
  },
  {
    idea: ['Równe liczby spełniają warunek ≥.', 'Equal values satisfy ≥.'],
    prompt: ['Czy 4 ≥ 4?', 'Is 4 ≥ 4?'],
    answers: [
      ['Tak', 'Yes'],
      ['Nie', 'No'],
    ],
    correct: 0,
  },
  {
    idea: [
      'Skok wraca do wskazanej linii.',
      'A jump can revisit an earlier line.',
    ],
    prompt: [
      'W linii 3 jest „Skocz do 1”. Która linia będzie następna?',
      'Line 3 jumps to line 1. Which line is next?',
    ],
    answers: [
      ['4', '4'],
      ['1', '1'],
    ],
    correct: 1,
  },
  {
    idea: [
      'Nowa linia przenosi kolejny znak niżej.',
      'A newline moves the next character down.',
    ],
    prompt: [
      'Wypisz #, nową linię i #. Ile powstanie wierszy?',
      'Print #, a newline, then #. How many rows appear?',
    ],
    answers: [
      ['2', '2'],
      ['1', '1'],
    ],
    correct: 0,
  },
  {
    idea: [
      'Podziel zadanie na małe kroki.',
      'Split a problem into small steps.',
    ],
    prompt: [
      'Chcesz podwoić liczbę z wejścia. Co zrobisz najpierw?',
      'To double an input number, what comes first?',
    ],
    answers: [
      ['Wypiszę A', 'Print A'],
      ['Wczytam do A', 'Read into A'],
    ],
    correct: 1,
  },
  {
    idea: [
      'Najpierw sprawdź wynik, potem licz kroki.',
      'Check correctness before counting steps.',
    ],
    prompt: [
      'Który program szybciej ustawi A na 6 od zera?',
      'Which sets A to 6 from zero in fewer steps?',
    ],
    answers: [
      ['Ustaw A na 6', 'Set A to 6'],
      ['Dodaj po 1 sześć razy', 'Add 1 six times'],
    ],
    correct: 0,
  },
  {
    idea: ['Sprawdzaj też dane graniczne.', 'Try boundary inputs as well.'],
    prompt: [
      'Która liczba odróżnia A > 3 od A ≥ 3?',
      'Which input distinguishes A > 3 from A ≥ 3?',
    ],
    answers: [
      ['4', '4'],
      ['3', '3'],
    ],
    correct: 1,
  },
]
const sets: Pair[] = [
  ['Sygnały latarni', 'Lantern signals'],
  ['Tace z nasionami', 'Seed trays'],
  ['Szlaki paczek', 'Parcel routes'],
  ['Wzory na krośnie', 'Loom patterns'],
  ['Mechaniczny ogród', 'Clockwork garden'],
  ['Najkrótsza wyprawa', 'Shortest expedition'],
]
const samples: Draft[] = [
  {
    lines: [
      [0, 'A', ''],
      [4, 'A', ''],
    ],
    input: '8',
  },
  {
    lines: [
      [1, 'A', '2'],
      [1, 'B', 'A'],
      [2, 'A', '1'],
    ],
    input: '',
  },
  {
    lines: [
      [1, 'A', '4'],
      [2, 'A', '3'],
    ],
    input: '',
  },
  {
    lines: [
      [1, 'A', '5'],
      [3, 'A', '2'],
    ],
    input: '',
  },
  {
    lines: [
      [1, 'B', '7'],
      [4, 'B', ''],
    ],
    input: '',
  },
  { lines: [[5, 'A', 'Hej']], input: '' },
  {
    lines: [
      [5, 'A', '#'],
      [6, 'A', ''],
      [5, 'A', '#'],
    ],
    input: '',
  },
  {
    lines: [
      [7, 'A', '', { comparison: '=', yes: '3', no: 'end' }],
      [5, 'A', 'X'],
      [5, 'A', 'Y'],
    ],
    input: '',
  },
  {
    lines: [
      [1, 'A', '4'],
      [8, 'A', '4', { comparison: '≥', yes: 'next', no: 'end' }],
      [4, 'A', ''],
    ],
    input: '',
  },
]
const guide: Pair[] = [
  [
    'Weź następną liczbę z wejścia. Sprawdź, czy czeka tam liczba.',
    'Take the next input number. Check that one is waiting.',
  ],
  [
    'Wstaw liczbę lub kopię innego pudełka. Sprawdź kierunek kopiowania.',
    'Put a number or a copy into a box. Check which way you copy.',
  ],
  [
    'Dodaj liczbę lub wartość pudełka. Zmienia się tylko cel.',
    'Add a number or box value. Only the destination changes.',
  ],
  [
    'Odejmij wartość od wybranego pudełka. Kolejność ma znaczenie.',
    'Subtract from the selected box. Order matters.',
  ],
  [
    'Pokaż liczbę z pudełka. Sprawdź jego literę.',
    'Show the number inside a box. Check its letter.',
  ],
  [
    'Pokaż dokładnie wpisany tekst. Litera A w napisie to tekst.',
    'Show the literal text. A written inside a string is text.',
  ],
  [
    'Przenieś dalszy wydruk niżej. Spacja zostawia znak w tej samej linii.',
    'Move further output down. A space stays on the same line.',
  ],
  [
    'Wybierz kolejną linię lub koniec. Skok wstecz może trwać bez końca.',
    'Choose the next line or end. A backward jump may repeat forever.',
  ],
  [
    'Porównaj pudełko z liczbą lub pudełkiem. Sprawdź oba cele skoku.',
    'Compare a box with a number or box. Check both jump targets.',
  ],
]
type Material = {
  title: string
  prompt: string
  expected: string
  hint: string
  kind: string
  exampleInput?: string
  reference?: string
  author?: string
  license?: string
  id?: string
  revision?: string
  moreCases?: string
}
type Trial = {
  set: number
  items: number[]
  answers: (number | null)[]
  at: number
  deadline: number
  finished: boolean
}
type Notebook = {
  lessons: number[]
  attempts: number[]
  materials: Material[]
  trial: Trial | null
  scores: number[]
}
const emptyBook = (): Notebook => ({
  lessons: [],
  attempts: [],
  materials: [],
  trial: null,
  scores: [],
})
let book = emptyBook()
try {
  const data = localStorage.getItem('pudelkowo-learning-demo')
  if (data) book = JSON.parse(data)
} catch {}
function keep() {
  try {
    localStorage.setItem('pudelkowo-learning-demo', JSON.stringify(book))
  } catch {
    document.querySelector('#notice')!.textContent = tr(
      'Zapis dostępny tylko w karcie.',
      'Saved in this tab only.',
    )
  }
}
const link = (route: string, title: string) =>
  `<a class="action" href="#${route}">${esc(title)}</a>`
const button = (id: string, title: string) =>
  `<button data-demo="${id}">${esc(title)}</button>`
const header = (title: string, body = '') =>
  `<div class="hero"><div><h1>${esc(title)}</h1>${body ? `<p>${esc(body)}</p>` : ''}</div></div>`
const section = (body: string) => `<section>${body}</section>`
function controls(card: Card, action: string, selected: number | null = null) {
  return card.answers
    .map(
      (v, i) =>
        `<button data-demo="${action}-${i}" aria-pressed="${selected === i}">${esc(pick(v))}</button>`,
    )
    .join(' ')
}
function feedback() {
  return '<p id="feedback" role="status"></p>'
}
function tell(text: string) {
  const el = document.querySelector('#feedback')
  if (el) el.textContent = text
}
function routePart() {
  return Number(key.split('-').at(-1))
}
let material: Material = {
  title: '',
  prompt: '',
  expected: '',
  hint: '',
  kind: 'number',
}
let timer: number | undefined
function score(trial: Trial) {
  return trial.items.filter((n, i) => trial.answers[i] === cards[n].correct)
    .length
}
function finish(trial: Trial) {
  if (trial.finished) return
  trial.finished = true
  book.scores.push(score(trial))
  keep()
}
const formats: Pair[] = [
  ['Napisz program', 'Write a program'],
  ['Przewidź wydruk', 'Predict output'],
  ['Przewidź pudełko', 'Predict a box'],
  ['Napraw błąd', 'Fix a bug'],
  ['Uzupełnij lukę', 'Fill a gap'],
  ['Ułóż kolejność', 'Order instructions'],
  ['Wybierz program', 'Choose a program'],
  ['Skróć program', 'Optimize'],
  ['Narysuj wzór', 'Print a pattern'],
  ['Zagadka', 'Logic puzzle'],
]
const demos: Pair[] = [
  ['Wypisz liczbę z wejścia.', 'Print the input number.'],
  [
    'Wypisz napis X, następnie Y. Co pokaże konsola?',
    'Print X then Y. What appears?',
  ],
  [
    'A = 2. B dostaje kopię A. Zwiększ A. Ile jest w B?',
    'A is 2. Copy A to B. Increase A. What is in B?',
  ],
  [
    'Program ma wypisać 4. Popraw ostatnią linię.',
    'The program should print 4. Fix the last line.',
  ],
  [
    'Ustaw A na 6. ___ A. Konsola ma pokazać 6.',
    'Set A to 6. ___ A. The console should show 6.',
  ],
  [
    'Wczytaj liczbę, potem ją wypisz. Ułóż dwa kroki.',
    'Read a number, then print it. Order the two steps.',
  ],
  [
    'Który program wypisze 2 dla dowolnego wejścia?',
    'Which program always prints 2?',
  ],
  [
    'Zmień dwa zwiększenia A o 1 na jeden krok dający ten sam wynik.',
    'Replace two increases by one equivalent instruction.',
  ],
  [
    'Narysuj dwie kropki, każdą w osobnej linii.',
    'Draw two dots, one per line.',
  ],
  [
    'Lis idzie przed sową, sowa przed jeżem. Kto jest drugi?',
    'Fox leads owl, owl leads hedgehog. Who is second?',
  ],
]
let ordered = false
const expectedFor = (n: number) =>
  ['', 'XY', '2', 'B', 'print', 'order', 'fixed', '2', '.\n.', 'owl'][n]
function activityView(n: number) {
  const choices: Record<number, [string, Pair][]> = {
    3: [
      ['A', ['Wypisz A', 'Print A']],
      ['B', ['Wypisz B', 'Print B']],
    ],
    4: [
      ['read', ['Wczytaj do', 'Read into']],
      ['print', ['Wypisz pudełko', 'Print box']],
    ],
    6: [
      ['input', ['Wczytaj A → Wypisz A', 'Read A → Print A']],
      ['fixed', ['Ustaw A na 2 → Wypisz A', 'Set A to 2 → Print A']],
    ],
    9: [
      ['fox', ['Lis', 'Fox']],
      ['owl', ['Sowa', 'Owl']],
      ['hedgehog', ['Jeż', 'Hedgehog']],
    ],
  }
  const response =
    n === 5
      ? button(
          'swap',
          ordered
            ? tr('1. Wczytaj → 2. Wypisz ⇅', '1. Read → 2. Print ⇅')
            : tr('1. Wypisz → 2. Wczytaj ⇅', '1. Print → 2. Read ⇅'),
        )
      : choices[n]
        ? `<select id="response"><option value="">—</option>${choices[n].map(([value, label]) => `<option value="${value}">${pick(label)}</option>`).join('')}</select>`
        : n === 8
          ? '<textarea id="response" rows="3"></textarea>'
          : '<input id="response">'
  return (
    header(pick(formats[n]), pick(demos[n])) +
    section(
      (n === 3 ? '<pre>B = 4\n' + tr('Wypisz A', 'Print A') + '</pre>' : '') +
        (n === 5
          ? response
          : `<label>${tr('Twoja odpowiedź', 'Your answer')} ${response}</label>`) +
        button('grade', tr('Sprawdź', 'Check')) +
        feedback() +
        link('zadania', tr('Katalog', 'Catalog')),
    )
  )
}
let offlinePreview = false
function renderLearning() {
  clearInterval(timer)
  const i = routePart()
  if (key === 'witness') {
    app.innerHTML =
      header(
        tr('Znajdź kontrprzykład', 'Find a counterexample'),
        tr(
          'Brama ma wypisać 1 dla liczb od 4 wzwyż, a 0 dla mniejszych.',
          'The gate should print 1 for numbers at least 4, and 0 for smaller ones.',
        ),
      ) +
      section(
        '<pre>' +
          esc(
            tr(
              '1. Wczytaj do A\n2. Jeżeli A > 4: skocz do 4, inaczej do 3\n3. Wypisz napis 0\n4. Jeżeli A > 4: skocz do 5, inaczej do końca\n5. Wypisz napis 1',
              '1. Read into A\n2. If A > 4: jump to 4, else 3\n3. Print text 0\n4. If A > 4: jump to 5, else end\n5. Print text 1',
            ),
          ) +
          '</pre><label>' +
          tr(
            'Wybierz jedną liczbę od 0 do 9',
            'Choose one integer from 0 to 9',
          ) +
          ' <input id="witness-input" inputmode="numeric"></label>' +
          button('witness', tr('Porównaj wyniki', 'Compare outputs')) +
          feedback(),
      )
  } else if (/^activity-[1-9]$/.test(key)) {
    app.innerHTML = activityView(i)
  } else if (key === 'offline') {
    app.innerHTML =
      header(tr('Pakiet offline · symulacja', 'Offline pack · simulation')) +
      section(
        offlinePreview
          ? tr(
              'Pakiet gotowy: pracownia i pierwsza lekcja.',
              'Pack ready: playground and first lesson.',
            ) + link('lesson-0', pick(chapters[0]))
          : button(
              'prepare',
              tr('Wypróbuj przygotowanie pakietu', 'Preview pack preparation'),
            ),
      )
  } else if (key === 'academy') {
    app.innerHTML =
      header(
        tr('Akademia', 'Academy'),
        tr('Wybierz jedną krótką lekcję.', 'Pick one short lesson.'),
      ) +
      '<div class="cards">' +
      chapters
        .map(
          (c, n) =>
            `<a class="story" href="#lesson-${n}"><small>${book.lessons.includes(n) ? '✓ ' : ''}${n + 1} / 10</small><h2>${esc(pick(c))}</h2></a>`,
        )
        .join('') +
      '</div>' +
      link('offline', tr('Pakiet offline', 'Offline pack'))
  } else if (/^lesson-[0-9]$/.test(key)) {
    const c = cards[i]
    app.innerHTML =
      header(pick(chapters[i]), pick(c.idea)) +
      section(
        `<h2>${pick(c.prompt)}</h2>${controls(c, 'learn')}${feedback()}`,
      ) +
      link(
        'guide-' + [5, 1, 2, 0, 8, 7, 6, 0, 2, 8][i],
        tr('Zobacz instrukcję', 'Explore instruction'),
      ) +
      link('academy', tr('Rozdziały', 'Chapters'))
  } else if (key === 'guide' || /^guide-[0-8]$/.test(key)) {
    const n = key === 'guide' ? 1 : i
    app.innerHTML =
      header(tr('Instrukcje Assembly', 'Assembly guide')) +
      '<div class="pills">' +
      names.map((op, j) => link('guide-' + j, t(op))).join('') +
      '</div>' +
      section(
        `<h2>${t(names[n])}</h2><p>${pick(guide[n])}</p><pre>${samples[n].lines.map(([op, b, v, branch], l) => esc([l + 1, t(names[op]), ...(op < 5 || op === 8 ? [b] : []), v, branch?.comparison, branch?.yes, branch?.no].filter(Boolean).join(' '))).join('\n')}</pre>${button('sample-' + n, tr('Otwórz przykład w pracowni', 'Open example in playground'))}${link('lesson-' + [3, 1, 2, 2, 3, 0, 6, 5, 4][n], tr('Powiązana lekcja', 'Related lesson'))}`,
      )
  } else if (key === 'contests') {
    app.innerHTML =
      header(
        tr('Próbne konkursy', 'Practice contests'),
        tr(
          'Każda makieta zestawu ma dwa pytania.',
          'Each sample set has two questions.',
        ),
      ) +
      section(
        `<label>${tr('Limit czasu', 'Time limit')} <select id="minutes"><option value="5">5 min</option><option value="10">10 min</option><option value="0">${tr('Bez limitu', 'Untimed')}</option></select></label>`,
      ) +
      (book.trial ? link('trial', tr('Ostatnia próba', 'Last attempt')) : '') +
      '<div class="cards">' +
      sets
        .map((c, n) =>
          section(
            '<h2>' +
              pick(c) +
              '</h2>' +
              button('begin-' + n, tr('Zacznij', 'Start')),
          ),
        )
        .join('') +
      '</div>'
  } else if (key === 'trial' && book.trial) {
    const r = book.trial
    if (r.deadline && Date.now() >= r.deadline) finish(r)
    if (r.finished) {
      app.innerHTML =
        header(
          pick(sets[r.set]),
          tr('Wynik', 'Score') + ' ' + score(r) + ' / ' + r.items.length,
        ) +
        r.items
          .map((n, j) =>
            section(
              `<h2>${pick(cards[n].prompt)}</h2><p>${r.answers[j] === cards[n].correct ? '✓' : '×'} · ${tr('Poprawna odpowiedź', 'Correct answer')}: ${pick(cards[n].answers[cards[n].correct])}</p>${link('lesson-' + n, tr('Przećwicz ponownie', 'Retry in learning mode'))}`,
            ),
          )
          .join('') +
        link('contests', tr('Wybierz zestaw', 'Choose a set'))
    } else {
      const c = cards[r.items[r.at]]
      app.innerHTML =
        header(pick(sets[r.set])) +
        section(
          `<p>${r.at + 1} / ${r.items.length} <span id="clock"></span></p><h2>${pick(c.prompt)}</h2>${controls(c, 'answer', r.answers[r.at])}<p>${r.items.map((_, j) => button('goto-' + j, (r.answers[j] === null ? '' : '✓ ') + String(j + 1))).join(' ')}</p><details><summary>${tr('Zakończ próbę', 'Finish attempt')}</summary>${button('submit', tr('Potwierdź i zobacz wynik', 'Confirm and see score'))}</details>`,
        )
      if (r.deadline) {
        const tick = () => {
          const left = Math.ceil((r.deadline - Date.now()) / 1000)
          if (left <= 0) {
            finish(r)
            render()
          } else
            document.querySelector('#clock')!.textContent =
              ' · ' +
              Math.floor(left / 60) +
              ':' +
              String(left % 60).padStart(2, '0')
        }
        tick()
        if (!r.finished) timer = window.setInterval(tick, 1000)
      }
    }
  } else if (key === 'creator') {
    const field = (id: string, label: string) =>
      `<label>${label}<input required name="${id}" value="${esc(material[id as keyof Material])}"></label>`
    app.innerHTML =
      header(tr('Kreator materiałów', 'Material studio')) +
      section(
        `<form id="author"><details><summary>${tr('Autorstwo i wersja', 'Credits and revision')}</summary><label>ID <input name="id" pattern="[a-z0-9]+(-[a-z0-9]+)*" value="${esc(material.id ?? '')}"></label><label>${tr('Wersja', 'Revision')} <input name="revision" type="number" min="1" value="${esc(material.revision ?? '1')}"></label><label>${tr('Podpis autora', 'Author credit')} <input name="author" value="${esc(material.author ?? '')}"></label><label>${tr('Licencja', 'License')} <select name="license"><option value="private">${tr('Prywatny szkic', 'Private draft')}</option><option ${material.license === 'CC BY 4.0' ? 'selected' : ''}>CC BY 4.0</option></select></label></details><label>${tr('Rodzaj odpowiedzi', 'Answer type')}<select name="kind"><option value="number">${tr('Liczba', 'Number')}</option><option value="text" ${material.kind === 'text' ? 'selected' : ''}>${tr('Tekst', 'Text')}</option></select></label>${field('title', tr('Nazwa', 'Title'))}${field('prompt', tr('Polecenie', 'Prompt'))}<label>${tr('Dane przykładowe', 'Example input')} <input name="exampleInput" value="${esc(material.exampleInput ?? '')}"></label>${field('expected', tr('Odpowiedź wzorcowa', 'Reference answer'))}${field('hint', tr('Podpowiedź', 'Hint'))}<details><summary>${tr('Dodatkowe przypadki', 'Additional cases')}</summary><label>${tr('Pary [wejście, wynik] jako JSON', 'JSON pairs [input, expected]')}<textarea name="moreCases" placeholder='[["4","8"]]'>${esc(material.moreCases ?? '')}</textarea></label></details><label>${tr('Sprawdź program wzorcowy', 'Verify reference program')} <select name="reference"><option value="">${tr('Odpowiedź wpisana ręcznie', 'Manual answer')}</option><option value="echo" ${material.reference === 'echo' ? 'selected' : ''}>${tr('Wczytaj A → wypisz A', 'Read A → print A')}</option><option value="plus" ${material.reference === 'plus' ? 'selected' : ''}>${tr('Wczytaj A → dodaj 2 → wypisz A', 'Read A → add 2 → print A')}</option></select></label><button>${tr('Podgląd ucznia', 'Learner preview')}</button></form>`,
      ) +
      section(
        `<h2>${tr('Mój zestaw', 'My set')} (${book.materials.length})</h2><ol>${book.materials.map((m, i) => '<li>' + button('openmaterial-' + i, m.title) + (i ? button('raise-' + i, tr('W górę', 'Move up')) : '') + '</li>').join('')}</ol>${transfer('pack')}`,
      ) +
      feedback()
  } else if (key === 'preview') {
    app.innerHTML =
      header(material.title || tr('Podgląd', 'Preview')) +
      section(
        `<small>${esc(material.id ?? '')} · ${esc(material.revision ?? '1')} · ${esc(material.author ?? '')} · ${esc(material.license ?? tr('Prywatny szkic', 'Private draft'))}</small><p>${esc(material.prompt)}</p><details><summary>${tr('Podpowiedź', 'Hint')}</summary>${esc(material.hint)}</details><label>${tr('Przypadek testowy', 'Test case')} <select id="case">${exampleCases(
          material,
        )
          .map(([v], i) => `<option value="${i}">${i + 1} · ${esc(v)}</option>`)
          .join(
            '',
          )}</select></label> <label>${tr('Twoja odpowiedź', 'Your answer')} <input id="try"></label>${button('try', tr('Sprawdź', 'Check'))}${feedback()}${button('store', tr('Dodaj do zestawu', 'Add to set'))}${link('creator', tr('Edytuj', 'Edit'))}`,
      )
  } else return false
  return true
}
function exampleCases(m: Material): string[][] {
  const extra = m.moreCases?.trim() ? JSON.parse(m.moreCases) : []
  if (
    !Array.isArray(extra) ||
    extra.length > 12 ||
    extra.some(
      (row) =>
        !Array.isArray(row) ||
        row.length !== 2 ||
        row.some((v) => typeof v !== 'string'),
    )
  )
    throw Error()
  return [[m.exampleInput ?? '', m.expected], ...extra]
}
function materialError(m: Material): string {
  const seen = new Map<string, string>()
  for (const [input, expected] of exampleCases(m)) {
    if (seen.has(input) && seen.get(input) !== expected)
      return (
        tr(
          'Sprzeczne wyniki dla wejścia: ',
          'Conflicting outputs for input: ',
        ) + input
      )
    seen.set(input, expected)
    if (m.reference) {
      if (!['echo', 'plus'].includes(m.reference))
        return tr('Nieznany wzorzec.', 'Unknown reference.')
      const machine = fresh(),
        program: Line[] = [[0, 'A', '']]
      if (m.reference === 'plus') program.push([2, 'A', '2'])
      program.push([4, 'A', ''])
      if (!execute(machine, input, false, program) || machine.out !== expected)
        return (
          tr('Wzorzec nie przechodzi przypadku: ', 'Reference fails case: ') +
          input
        )
    }
  }
  if (m.license === 'CC BY 4.0' && (!m.id || !m.author?.trim()))
    return tr(
      'Do otwartego materiału dodaj ID i podpis autora.',
      'Add an ID and author credit for open material.',
    )
  return ''
}
function transfer(kind: string) {
  return `<details><summary>${tr('Import i eksport', 'Import and export')}</summary><p>${tr('Przekaż plik osobie, która otworzy go w swojej makiecie.', 'Send the file to someone to open in their own prototype.')}</p>${button('export-' + kind, tr('Pobierz plik', 'Download file'))} <label>${tr('Wczytaj kopię', 'Import a copy')} <input type="file" accept=".json,application/json" data-import="${kind}"></label></details>`
}
function learningClick(id: string) {
  const [action, arg] = id.split('-'),
    n = Number(arg)
  if (action === 'rewind') {
    const previous = snapshots.pop()
    if (!previous) return
    stopDemo()
    paused = true
    state = previous
    historyRows.pop()
    monitor()
    document.querySelector('#history')!.textContent = historyRows.join('\n')
    return
  }
  if (action === 'witness') {
    const input = document
      .querySelector<HTMLInputElement>('#witness-input')!
      .value.trim()
    if (!/^\d$/.test(input)) {
      tell(tr('Wpisz jedną cyfrę od 0 do 9.', 'Enter one digit from 0 to 9.'))
      return
    }
    const machine = fresh()
    const candidate: Line[] = [
      [0, 'A', ''],
      [8, 'A', '4', { comparison: '>', yes: '4', no: '3' }],
      [5, 'A', '0'],
      [8, 'A', '4', { comparison: '>', yes: '5', no: 'end' }],
      [5, 'A', '1'],
    ]
    execute(machine, input, false, candidate)
    const expected = Number(input) >= 4 ? '1' : '0'
    tell(
      tr('Program: ', 'Program: ') +
        machine.out +
        tr(' · Oczekiwano: ', ' · Expected: ') +
        expected +
        ' · ' +
        (expected === machine.out
          ? tr(
              'Wyniki zgodne. Wypróbuj inną liczbę.',
              'Outputs match. Try another input.',
            )
          : tr(
              '✓ Kontrprzykład! Warunek > pomija wartość równą 4.',
              '✓ Witness! The strict comparison skips equality at 4.',
            )),
    )
    return
  }
  if (action === 'replay' && task) {
    draft.input = String(task.tests[n][0])
    ;(document.querySelector('#input') as HTMLInputElement).value = draft.input
    reset()
    document.querySelector<HTMLButtonElement>('#step')?.focus()
  } else if (action === 'prepare') {
    offlinePreview = true
    render()
  } else if (action === 'swap') {
    ordered = !ordered
    render()
  } else if (action === 'grade') {
    const i = routePart(),
      actual =
        i === 5
          ? ordered
            ? 'order'
            : ''
          : (document.querySelector('#response') as HTMLInputElement).value
    const expected = expectedFor(i),
      ok = expected === actual
    const shown = (value: string) => {
      const select =
        document.querySelector<HTMLSelectElement>('select#response')
      return select
        ? Array.from(select.options).find((o) => o.value === value)
            ?.textContent || '—'
        : value
    }
    tell(
      ok
        ? tr('✓ Wynik się zgadza', '✓ Answer matches')
        : tr('Sprawdź ponownie. ', 'Check again. ') +
            (i === 5
              ? tr('Najpierw pobierz liczbę.', 'Read the number first.')
              : tr('Oczekiwano: ', 'Expected: ') + shown(expected)),
    )
  } else if (action === 'shelve') {
    const title = (
      document.querySelector('#programName') as HTMLInputElement
    ).value.trim()
    if (!title) {
      tell(tr('Podaj nazwę programu.', 'Enter a program name.'))
      return
    }
    if (
      Object.hasOwn(saved.drafts, 'shelf-' + encodeURIComponent(title)) &&
      !confirm(tr('Zastąpić poprzednią kopię?', 'Replace the saved copy?'))
    )
      return
    saved.drafts['shelf-' + encodeURIComponent(title)] = structuredClone(draft)
    save()
    render()
  } else if (action === 'learn') {
    const i = routePart(),
      ok = cards[i].correct === n
    book.attempts.push(i)
    if (ok && !book.lessons.includes(i)) book.lessons.push(i)
    keep()
    tell(
      ok
        ? tr('✓ Udało się! Lekcja zapisana.', '✓ Correct! Lesson saved.')
        : tr('Spróbuj jeszcze raz. ', 'Try again. ') + pick(cards[i].idea),
    )
  } else if (action === 'sample') {
    location.hash = 'example-' + n
  } else if (action === 'begin') {
    if (
      book.trial &&
      !book.trial.finished &&
      !confirm(
        tr('Zastąpić niedokończoną próbę?', 'Replace your unfinished attempt?'),
      )
    )
      return
    const minutes = Number(
      (document.querySelector('#minutes') as HTMLSelectElement).value,
    )
    book.trial = {
      set: n,
      items: [n, (n + 4) % 10],
      at: 0,
      answers: [null, null],
      deadline: minutes ? Date.now() + minutes * 60000 : 0,
      finished: false,
    }
    keep()
    location.hash = 'trial'
  } else if (book.trial && ['goto', 'answer', 'submit'].includes(action)) {
    const r = book.trial
    if (!r.finished) {
      if (action === 'submit' || (r.deadline && Date.now() >= r.deadline))
        finish(r)
      else if (action === 'goto') r.at = n
      else r.answers[r.at] = n
      keep()
    }
    render()
  } else if (action === 'raise') {
    const [item] = book.materials.splice(n, 1)
    book.materials.splice(n - 1, 0, item)
    keep()
    render()
  } else if (action === 'openmaterial') {
    material = { ...book.materials[n] }
    location.hash = 'preview'
  } else if (action === 'try') {
    const answer = (document.querySelector('#try') as HTMLInputElement).value
    const expected =
      exampleCases(material)[
        Number((document.querySelector('#case') as HTMLSelectElement).value)
      ][1]
    tell(
      answer === expected
        ? tr('✓ Wynik się zgadza', '✓ Answer matches')
        : tr('Porównaj z odpowiedzią: ', 'Compare with: ') + expected,
    )
  } else if (action === 'store') {
    book.materials.push({ ...material })
    keep()
    location.hash = 'creator'
  } else if (action === 'export') {
    const payload =
      arg === 'pack'
        ? book.materials
        : arg === 'program'
          ? draft
          : {
              lessons: book.lessons,
              attempts: book.attempts,
              scores: book.scores,
              done: Object.keys(saved.done),
            }
    const url = URL.createObjectURL(
      new Blob([JSON.stringify({ version: 1, kind: arg, payload }, null, 2)], {
        type: 'application/json',
      }),
    )
    const a = document.createElement('a')
    a.href = url
    a.download = 'pudelkowo-' + arg + '.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  } else if (action === 'resetprogress') {
    book.lessons = []
    book.attempts = []
    book.scores = []
    book.trial = null
    saved.done = {}
    keep()
    save()
    render()
  }
}
appEvents()
function appEvents() {
  document.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-demo]')
    if (el) learningClick(el.dataset.demo!)
  })
  document.addEventListener('submit', (e) => {
    const form = e.target as HTMLFormElement
    if (form.getAttribute('id') !== 'author') return
    e.preventDefault()
    material = Object.fromEntries(new FormData(form)) as Material
    try {
      const problem = materialError(material)
      if (problem) {
        tell(problem)
        return
      }
    } catch {
      tell(
        tr(
          'Podaj pary tekstów, np. [["4","8"]].',
          'Enter text pairs such as [["4","8"]].',
        ),
      )
      return
    }
    if (
      material.kind === 'number' &&
      exampleCases(material).some(([, v]) => !/^[+-]?\d+$/.test(v))
    ) {
      tell(tr('Wpisz liczbę całkowitą.', 'Enter a whole number.'))
      return
    }
    location.hash = 'preview'
  })
  document.addEventListener('change', async (e) => {
    const el = e.target as HTMLInputElement
    if (!el.dataset.import || !el.files?.[0]) return
    try {
      const f = el.files[0]
      if (f.size > 100000) throw Error()
      const { version, kind, payload: p } = JSON.parse(await f.text())
      if (version !== 1 || kind !== el.dataset.import) throw Error()
      if (kind === 'pack') {
        if (
          !Array.isArray(p) ||
          p.length > 100 ||
          p.some(
            (m) =>
              !m ||
              !['number', 'text'].includes(m.kind) ||
              ['title', 'prompt', 'hint', 'expected'].some(
                (k) => typeof m[k] !== 'string' || !m[k].length,
              ),
          )
        )
          throw Error()
        for (const m of p) if (materialError(m)) throw Error()
        if (
          !confirm(
            tr('Dodać do zestawu: ', 'Add to the set: ') +
              p.map((m) => m.title).join(', '),
          )
        )
          return
        book.materials.push(...p)
        if (p[0]) material = { ...p[0] }
        keep()
      } else if (kind === 'program') {
        if (
          typeof p?.input !== 'string' ||
          !Array.isArray(p.lines) ||
          p.lines.length > 128 ||
          p.lines.some(
            (l: Line) =>
              !Array.isArray(l) ||
              !Number.isInteger(l[0]) ||
              l[0] < 0 ||
              l[0] > 8 ||
              !letters.includes(l[1]) ||
              typeof l[2] !== 'string' ||
              (l[3] &&
                (!['<', '≤', '=', '≠', '>', '≥'].includes(l[3].comparison) ||
                  [l[3].yes, l[3].no].some(
                    (v) =>
                      !['next', 'end'].includes(v) &&
                      !(/^[1-9]\d*$/.test(v) && Number(v) <= p.lines.length),
                  ))),
          )
        )
          throw Error()
        if (
          !confirm(
            tr(
              'Otworzyć importowaną kopię? Liczba instrukcji: ',
              'Open an imported copy? Instructions: ',
            ) + p.lines.length,
          )
        )
          return
        saved.drafts.imported = p
        save()
        location.hash = 'imported'
      } else {
        for (const k of ['lessons', 'attempts', 'scores'])
          if (
            !Array.isArray(p[k]) ||
            p[k].some(
              (v: number) =>
                !Number.isInteger(v) || v < 0 || v > (k === 'scores' ? 2 : 9),
            )
          )
            throw Error()
        if (
          !Array.isArray(p.done) ||
          p.done.some((v: string) => !/^zadanie-[0-2]$/.test(v))
        )
          throw Error()
        if (
          !confirm(
            tr(
              'Połączyć zaliczenia i przywrócić historię z pliku? Liczba prób: ',
              'Merge completions and restore history from file? Attempts: ',
            ) + p.attempts.length,
          )
        )
          return
        book.lessons = [...new Set<number>([...book.lessons, ...p.lessons])]
        book.attempts = p.attempts
        book.scores = p.scores
        for (const id of p.done) saved.done[id] = true
        keep()
        save()
      }
      render()
      tell(tr('Wczytano plik.', 'File imported.'))
    } catch {
      const msg = tr(
        'Nie udało się wczytać pliku. Sprawdź typ i wersję.',
        'Import failed. Check file type and version.',
      )
      document.querySelector('#notice')!.textContent = msg
    }
  })
}
let running: number | undefined
let debugKey = ''
let breaks = new Set<number>()
let historyRows: string[] = []
let snapshots: ReturnType<typeof fresh>[] = []
let runSteps = 0
let paused = false
function stopDemo() {
  clearInterval(running)
  running = undefined
}
function clearDebug() {
  stopDemo()
  snapshots = []
  historyRows = []
  runSteps = 0
  paused = false
}
function debugStep() {
  const previous = structuredClone(state),
    line = state.pc
  const ok = execute(state, draft.input, true)
  if (ok) {
    snapshots.push(previous)
    snapshots = snapshots.slice(-24)
    const parts = [
      String(state.steps) +
        '. ' +
        t(names[draft.lines[line][0]]) +
        ' · ' +
        (line + 1) +
        ' → ' +
        (state.pc === draft.lines.length ? t('End') : state.pc + 1),
    ]
    if (state.condition !== null)
      parts.push(state.condition ? tr('tak', 'true') : tr('nie', 'false'))
    if (state.used > previous.used)
      parts.push(
        tr('wejście ', 'read ') +
          draft.input.trim().split(/\s+/)[previous.used],
      )
    for (const box of letters)
      if (previous.boxes[box] !== state.boxes[box])
        parts.push(box + ': ' + previous.boxes[box] + ' → ' + state.boxes[box])
    if (state.out.length > previous.out.length)
      parts.push(
        tr('wydruk ', 'print ') +
          JSON.stringify(state.out.slice(previous.out.length)),
      )
    historyRows.push(parts.join(' · '))
    historyRows = historyRows.slice(-24)
    runSteps++
  }
  monitor()
  const log = document.querySelector('#history')
  if (log) log.textContent = historyRows.join('\n')
  return ok
}
function startDemo() {
  if (running !== undefined) return
  if (!paused) {
    state = fresh()
    runSteps = 0
    snapshots = []
    historyRows = []
  }
  const skip = paused ? state.pc : -1
  paused = false
  let first = true
  running = window.setInterval(() => {
    if (breaks.has(state.pc) && (!first || state.pc !== skip)) {
      stopDemo()
      paused = true
      state.message = tr('Punkt przerwania', 'Breakpoint')
      monitor()
      return
    }
    first = false
    if (runSteps >= 1000) {
      stopDemo()
      state.message = t('Paused after 1000 steps. Check the jumps or use Step.')
      monitor()
      return
    }
    if (!debugStep() || state.pc >= draft.lines.length) stopDemo()
  }, 60)
}
function decorateEditor() {
  app.querySelectorAll<HTMLElement>('.row').forEach((row, i) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = '●'
    b.title = tr('Punkt przerwania', 'Breakpoint')
    b.setAttribute('aria-label', b.title + ' ' + (i + 1))
    b.setAttribute('aria-pressed', String(breaks.has(i)))
    b.onclick = () => {
      if (breaks.has(i)) breaks.delete(i)
      else breaks.add(i)
      b.setAttribute('aria-pressed', String(breaks.has(i)))
    }
    row.prepend(b)
  })
}
function decoratePage() {
  if (key === 'postepy') {
    const next = chapters.findIndex((_, i) => !book.lessons.includes(i))
    app.insertAdjacentHTML(
      'beforeend',
      section(
        `<h2>${tr('Twoja nauka', 'Your learning')}</h2><p>${tr('Rozdziały', 'Chapters')}: ${book.lessons.length}/10 · ${tr('Próby', 'Attempts')}: ${book.attempts.length}</p><p>${book.lessons.map((i) => pick(chapters[i])).join(' · ')}</p><p>${
          book.attempts.length
            ? tr('Ostatnie próby', 'Recent attempts') +
              ': ' +
              book.attempts
                .slice(-5)
                .map((i) => pick(chapters[i]))
                .join(' → ')
            : ''
        }</p><p>${book.lessons.length ? tr('✓ Pierwsza samodzielna odpowiedź', '✓ First independent answer') : ''}</p><p>${tr('Wyniki treningów', 'Training scores')}: ${book.scores.map((n) => n + '/2').join(', ') || '—'}</p>${next >= 0 ? link('lesson-' + next, tr('Dalej: ', 'Next: ') + pick(chapters[next])) : ''}${transfer('progress')}<details><summary>${tr('Wyzeruj postępy', 'Reset progress')}</summary><p>${tr('Usuniesz lokalne zaliczenia i wyniki treningów.', 'Local completions and practice results will be cleared.')}</p>${button('resetprogress', tr('Potwierdź usunięcie', 'Confirm reset'))}</details>${feedback()}`,
      ),
    )
  } else if (key === 'zadania') {
    const ui = document.createElement('section')
    ui.innerHTML = `<label>${tr('Szukaj', 'Search')} <input type="search"></label> <label>${tr('Rodzaj', 'Type')} <select><option value="">${tr('Wszystkie', 'All')}</option><option value="code">Assembly</option><option value="predict">${tr('Przewidywanie', 'Prediction')}</option></select></label>`
    const list = app.querySelector('.cards')!
    list.before(ui)
    list.insertAdjacentHTML(
      'beforebegin',
      section(
        link('witness', tr('Znajdź kontrprzykład', 'Find a counterexample')) +
          link(
            'quality-1',
            tr('Wyzwanie: mniej kroków', 'Challenge: fewer steps'),
          ),
      ),
    )
    list.insertAdjacentHTML(
      'beforeend',
      cards
        .map(
          (c, i) =>
            `<a class="story" href="#lesson-${i}"><small>${tr('Przewidywanie', 'Prediction')}</small><h2>${pick(chapters[i])}</h2>${pick(c.prompt)}</a>`,
        )
        .join(''),
    )
    list.insertAdjacentHTML(
      'beforeend',
      formats
        .slice(1)
        .map(
          (f, i) =>
            `<a class="story" href="#activity-${i + 1}"><small>${pick(f)}</small><h2>${pick(demos[i + 1])}</h2></a>`,
        )
        .join(''),
    )
    ui.querySelector('select')!.insertAdjacentHTML(
      'beforeend',
      formats
        .slice(1)
        .map((f, i) => `<option value="format-${i + 1}">${pick(f)}</option>`)
        .join(''),
    )
    const levels = [
      tr('Pierwsze kroki', 'First steps'),
      tr('Ćwiczenia', 'Developing'),
      tr('Wyzwania', 'Independent'),
    ]
    const topics = [
      tr('Pudełka i liczby', 'Boxes and numbers'),
      tr('Wejście i tekst', 'Input and text'),
      tr('Rozumowanie', 'Reasoning'),
    ]
    const skills = [
      1, 0, 1, 1, 0, 0, 1, 2, 2, 1, 2, 0, 2, 1, 0, 0, 1, 2, 2, 0, 1, 2,
    ]
    const difficulty = [
      0, 1, 2, 0, 0, 0, 1, 1, 2, 1, 2, 2, 2, 0, 0, 1, 1, 1, 1, 2, 2, 2,
    ]
    for (const [id, title, labels] of [
      ['level', tr('Poziom', 'Level'), levels],
      ['topic', tr('Temat', 'Topic'), topics],
    ] as const)
      ui.insertAdjacentHTML(
        'beforeend',
        ` <label>${title} <select id="${id}"><option value="">${tr('Wszystkie', 'All')}</option>${labels.map((v, i) => `<option value="${i}">${v}</option>`).join('')}</select></label>`,
      )
    const filter = () => {
      let count = 0
      list.querySelectorAll<HTMLElement>('.story').forEach((el, i) => {
        const type = ui.querySelector('select')!.value
        const level = ui.querySelector<HTMLSelectElement>('#level')!.value,
          topic = ui.querySelector<HTMLSelectElement>('#topic')!.value
        el.hidden = !(
          (!level || Number(level) === difficulty[i]) &&
          (!topic || Number(topic) === skills[i]) &&
          el
            .textContent!.toLowerCase()
            .includes(ui.querySelector('input')!.value.toLowerCase()) &&
          (!type ||
            type ===
              (i < 3 ? 'code' : i < 13 ? 'predict' : 'format-' + (i - 12)))
        )
        if (!el.hidden) count++
      })
      tell(
        count
          ? ''
          : tr('Brak wyników. Zmień filtr.', 'No matches. Change the filter.'),
      )
    }
    list.insertAdjacentHTML('afterend', feedback())
    ui.oninput = filter
  } else if (app.querySelector('#rows')) {
    decorateEditor()
    if (task) {
      const n = routePart()
      const steps: Line[][] = [
        [
          [0, 'A', ''],
          [4, 'A', ''],
        ],
        [
          [0, 'A', ''],
          [2, 'A', '2'],
          [4, 'A', ''],
        ],
        [
          [5, 'A', 'Okaz'],
          [6, 'A', ''],
          [0, 'A', ''],
          [4, 'A', ''],
        ],
      ]
      const reasoning: Pair[] = [
        [
          'Wypisujemy to samo pudełko, do którego wczytaliśmy numer.',
          'Print the same box that received the ticket number.',
        ],
        [
          'Zmieniamy wczytaną liczbę przed jej wypisaniem.',
          'Add the extra seeds before printing the total.',
        ],
        [
          'Osobna instrukcja przenosi numer do drugiego wiersza.',
          'A newline puts the number on the second line.',
        ],
      ]
      app.insertAdjacentHTML(
        'beforeend',
        `<details><summary>${tr('Rozwiązanie i omówienie', 'Reference solution and explanation')}</summary><p>${pick(reasoning[n])}</p><pre>${steps[n].map(([op, b, v]) => esc([t(names[op]), op < 5 ? b : '', v].filter(Boolean).join(' '))).join('\n')}</pre></details>`,
      )
    }
    document
      .querySelector('#restart')!
      .insertAdjacentHTML(
        'beforebegin',
        `<button id="stop">${tr('Stop', 'Stop')}</button>`,
      )
    document
      .querySelector('#console')!
      .insertAdjacentHTML(
        'afterend',
        `<details><summary> ${tr('Ślad wykonania', 'Execution trace')}</summary>${tr('Kroki', 'Steps')}: <b id="trace-steps">${state.steps}</b> · ${tr('Ostatnie 24 kroki', 'Last 24 steps')} ${button('rewind', tr('Cofnij krok', 'Step back'))}<pre id="history">${esc(historyRows.join('\n'))}</pre></details>`,
      )
    app.insertAdjacentHTML(
      'beforeend',
      section(
        `<details><summary>${tr('Moje programy', 'My programs')}</summary><label>${tr('Nazwa kopii', 'Copy name')} <input id="programName" maxlength="60"></label>${button('shelve', tr('Zapisz kopię', 'Save copy'))}<p>${Object.keys(
          saved.drafts,
        )
          .filter((k) => k.startsWith('shelf-'))
          .map((k) => link(k, decodeURIComponent(k.slice(6))))
          .join(' ')}</p></details>` +
          transfer('program') +
          feedback() +
          (key.startsWith('example-')
            ? link(
                'guide-' + routePart(),
                tr('Wróć do instrukcji', 'Back to instruction'),
              )
            : ''),
      ),
    )
  }
}

function qualitySummary(lines: Line[], peak: number) {
  const boxes = new Set<string>()
  for (const [op, b, v] of lines) {
    if (op <= 4 || op === 8) boxes.add(b)
    if ([1, 2, 3, 8].includes(op) && letters.includes(v)) boxes.add(v)
  }
  const metrics: [string, number, number][] = [
    [tr('Instrukcje', 'Instructions'), lines.length, 3],
    [tr('Kroki (maks.)', 'Steps (peak)'), peak, 3],
    [tr('Pudełka', 'Boxes'), boxes.size, 1],
  ]
  return section(
    '<h2>' +
      tr('Cele dodatkowe', 'Optional goals') +
      '</h2>' +
      metrics
        .map(
          ([label, value, target]) =>
            '<p>' +
            label +
            ': ' +
            value +
            ' / ' +
            target +
            ' ' +
            (value <= target ? '✓' : tr('· do poprawy', '· room to improve')) +
            '</p>',
        )
        .join(''),
  )
}
