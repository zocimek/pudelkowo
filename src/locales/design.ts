import { assemblyCopy } from './assembly'
import type { Locale } from './index'

const en = {
  standard: 'Standard controls',
  compact: 'Compact controls',
  reset: 'Reset',
  box: 'Box',
  previous: 'Previously',
  compare: 'Memory boxes',
  flat: 'Flat',
  physical: 'Subtle relief',
  synthetic: 'Synthetic example',
  step: 'Step',
  input: 'Starting input',
  invalid: 'Enter a number in Starting input and try again.',
  instruction: 'Instruction',
  longOption:
    assemblyCopy.en.operations.read +
    ' — read the next input number into box A',
  hint: 'Show hint',
  clue: 'Read the first number.',
}
export const designCopy: Record<Locale, typeof en> = {
  en,
  pl: {
    standard: 'Zwykłe kontrolki',
    compact: 'Kompaktowe kontrolki',
    reset: 'Przywróć',
    box: 'Pudełko',
    previous: 'Poprzednio',
    compare: 'Pudełka pamięci',
    flat: 'Płaskie',
    physical: 'Subtelnie wypukłe',
    synthetic: 'Przykład demonstracyjny',
    step: 'Krok',
    input: 'Dane początkowe',
    invalid: 'Wpisz liczbę w polu Dane początkowe i spróbuj ponownie.',
    instruction: 'Instrukcja',
    longOption:
      assemblyCopy.pl.operations.read +
      ' — wczytaj kolejną liczbę z danych do pudełka A',
    hint: 'Pokaż podpowiedź',
    clue: 'Odczytaj pierwszą liczbę.',
  },
}
