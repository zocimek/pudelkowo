import type { Locale } from './index'

const pl = {
  operations: {
    read: 'Wczytaj do',
    set: 'Ustaw',
    add: 'Zwiększ',
    subtract: 'Zmniejsz',
    print: 'Wypisz pudełko',
    text: 'Wypisz napis',
    newline: 'Przejdź do nowej linii',
    jump: 'Skocz do',
    condition: 'Jeżeli',
  },
  by: 'o',
  to: 'na',
  thenJump: 'skocz do',
  otherwiseJump: 'inaczej skocz do',
  end: 'końca',
  line: 'linia',
  missing: 'Brak linii',
  comparisons: {
    '=': 'Równe',
    '≠': 'Różne od',
    '<': 'Mniejsze niż',
    '>': 'Większe niż',
    '≤': 'Mniejsze lub równe',
    '≥': 'Większe lub równe',
  },
}

export type Op = keyof typeof pl.operations
export const assemblyCopy: Record<Locale, typeof pl> = {
  pl,
  en: {
    operations: {
      read: 'Read into',
      set: 'Set',
      add: 'Increase',
      subtract: 'Decrease',
      print: 'Print box',
      text: 'Print text',
      newline: 'Start a new line',
      jump: 'Jump to',
      condition: 'If',
    },
    by: 'by',
    to: 'to',
    thenJump: 'then jump to',
    otherwiseJump: 'otherwise jump to',
    end: 'the end',
    line: 'line',
    missing: 'Missing line',
    comparisons: {
      '=': 'Equal to',
      '≠': 'Not equal to',
      '<': 'Less than',
      '>': 'Greater than',
      '≤': 'Less than or equal to',
      '≥': 'Greater than or equal to',
    },
  },
}
