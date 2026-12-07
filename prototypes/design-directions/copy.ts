import type { Locale } from '../../src/locales'

// Learner-facing strings for the two visual proposals. Official Assembly
// instruction names stay Polish in both languages.
const labels = {
  homeHeading: ['Co się zmieni?', 'What will change?'],
  homeStep: ['Wykonaj krok', 'Take one step'],
  openWorkshop: ['Otwórz pracownię', 'Open the workshop'],
  more: ['Więcej', 'More'],
  trays: ['Zagadka z tackami', 'Tray puzzle'],
  library: ['Biblioteka ćwiczeń', 'Exercise library'],
  lessons: ['Nauka krok po kroku', 'Step-by-step lessons'],
  practice: ['Trening na czas', 'Timed practice'],
  progress: ['Moje zadania', 'My work'],
  account: ['Konto dla dorosłego', 'Adult account'],
  workshop: ['Pracownia', 'Workshop'],
  program: ['Program', 'Program'],
  boxes: ['Pudełka', 'Boxes'],
  palette: ['Instrukcje', 'Instructions'],
  add: ['Dodaj instrukcję', 'Add instruction'],
  step: ['Krok', 'Step'],
  reset: ['Od początku', 'Start over'],
  next: ['Następna', 'Next'],
  done: ['Wykonana', 'Done'],
  finished: ['Koniec programu', 'End of program'],
  printed: ['Wypisano {v}', 'Printed {v}'],
  goTo: ['dalej linia {n}', 'then line {n}'],
  line: ['Linia {n}', 'Line {n}'],
  points: ['linia {n}', 'line {n}'],
  lineUp: ['Przenieś linię {n} wyżej', 'Move line {n} up'],
  lineDown: ['Przenieś linię {n} niżej', 'Move line {n} down'],
  remove: ['Usuń linię {n}', 'Remove line {n}'],
  grip: ['Przeciągnij linię', 'Drag the line'],
  opField: ['Instrukcja, linia {n}', 'Instruction, line {n}'],
  boxField: ['Pudełko, linia {n}', 'Box, line {n}'],
  numberField: ['Liczba, linia {n}', 'Number, line {n}'],
  oneLess: ['O 1 mniej', 'One less'],
  oneMore: ['O 1 więcej', 'One more'],
  confirm: ['Gotowe', 'Done'],
  toValue: ['na', 'to'],
  byValue: ['o', 'by'],
  then: ['przejdź do', 'go to'],
  otherwise: ['W przeciwnym razie', 'Otherwise'],
  end: ['końca', 'the end'],
  // Palette specimen
  rolesTitle: ['Paleta w użyciu', 'Palette in use'],
  role: ['Rola', 'Role'],
  sample: ['Przykład', 'Sample'],
  colors: ['Kolory', 'Colors'],
  ratio: ['Kontrast', 'Contrast'],
  roleCanvas: ['Tło', 'Background'],
  roleText: ['Tekst', 'Text'],
  roleSecondary: ['Tekst pomocniczy', 'Secondary text'],
  roleAction: ['Główna akcja', 'Main action'],
  roleEditable: ['Edytowalny parametr', 'Editable parameter'],
  roleSelected: ['Zaznaczenie do edycji', 'Selected for editing'],
  roleExecuted: ['Wykonana instrukcja', 'Executed instruction'],
  roleNext: ['Następny krok', 'Next step'],
  roleChanged: ['Zmieniona wartość', 'Changed value'],
  roleSuccess: ['Informacja: dobrze', 'Feedback: correct'],
  roleError: ['Informacja: błąd', 'Feedback: error'],
  roleBoundary: ['Granica kontrolki', 'Control boundary'],
  roleFocus: ['Fokus klawiatury', 'Keyboard focus'],
  success: ['✓ Wszystkie przykłady działają', '✓ Every example works'],
  error: ['✗ Linia 3: brak pudełka', '✗ Line 3: missing box'],
} satisfies Record<string, readonly [string, string]>

export type Key = keyof typeof labels
export type Translate = (
  key: Key,
  values?: Record<string, string | number>,
) => string

export function copy(locale: Locale): Translate {
  return (key, values = {}) =>
    Object.entries(values).reduce(
      (text, [name, value]) => text.replace('{' + name + '}', String(value)),
      labels[key][locale === 'pl' ? 0 : 1],
    )
}
