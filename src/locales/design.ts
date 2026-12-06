import type { Locale } from './index'

const en = {
  synthetic: 'Synthetic example',
  step: 'Step',
  input: 'Starting input',
  invalid: 'Enter a number in Starting input and try again.',
  instruction: 'Instruction',
  longOption: 'Wczytaj do — read the next input number into box A',
  hint: 'Show hint',
  clue: 'Read the first number.',
}
export const designCopy: Record<Locale, typeof en> = {
  en,
  pl: {
    synthetic: 'Przykład demonstracyjny',
    step: 'Krok',
    input: 'Dane początkowe',
    invalid: 'Wpisz liczbę w polu Dane początkowe i spróbuj ponownie.',
    instruction: 'Instrukcja',
    longOption: 'Wczytaj do — wczytaj kolejną liczbę z danych do pudełka A',
    hint: 'Pokaż podpowiedź',
    clue: 'Odczytaj pierwszą liczbę.',
  },
}
