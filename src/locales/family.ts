import type { FamilyFailure } from '../api/family-access/client'
import { accountCopy } from './account'

const en = {
  enroll: 'Create a test account',
  kind: 'Account type',
  individual: 'Individual',
  family: 'Test family',
  eligibility: 'Family activation requires an authorized test mailbox.',
  trustHint:
    'Anyone using this browser may reopen this account and its last selected learner until you sign out or the session expires.',
  picker: 'Choose a learner',
  empty:
    'This family has no learner profiles yet. Add an alias to get started.',
  locked: 'Confirm the family password to see learner profiles.',
  loading: 'Loading learner profiles…',
  alias: 'Learner alias',
  aliasHint: 'Use up to 40 visible characters.',
  add: 'Add learner',
  added: 'Learner added. Choose a learner to continue.',
  enter: 'Continue with this learner',
  resume: 'Continue learning',
  switch: 'Switch learner',
  switchQuestion: 'Open the family picker?',
  switchDescription:
    'The current learner stays selected until the family password is verified.',
  openPicker: 'Open the family picker',
  securityQuestion: 'Open family account security?',
  securityDescription:
    'Verifying the family password clears the current selection and opens account security.',
  back: 'Back to family access',
  failure: {
    ...accountCopy.en.failure,
    closed: 'Activation is currently closed for this account type.',
    unauthorized:
      'Family activation is unavailable for this test account. You can still choose Individual.',
    denied: 'This learner could not be selected. Choose an available learner.',
    proof: 'Family access expired. Confirm the password to continue.',
    conflict: 'This alias could not be saved with the previous request.',
  } satisfies Record<FamilyFailure, string>,
}

export const familyCopy = {
  en,
  pl: {
    enroll: 'Utwórz konto testowe',
    kind: 'Rodzaj konta',
    individual: 'Indywidualne',
    family: 'Rodzinne testowe',
    eligibility:
      'Aktywacja konta rodzinnego wymaga uprawnionego testowego adresu e-mail.',
    trustHint:
      'Każda osoba używająca tej przeglądarki może otworzyć to konto i ostatni wybrany profil ucznia do czasu wylogowania lub wygaśnięcia sesji.',
    picker: 'Wybierz ucznia',
    empty:
      'Ta rodzina nie ma jeszcze profili uczniów. Dodaj pseudonim, aby zacząć.',
    locked: 'Potwierdź hasło rodziny, aby zobaczyć profile uczniów.',
    loading: 'Wczytywanie profili uczniów…',
    alias: 'Pseudonim ucznia',
    aliasHint: 'Użyj maksymalnie 40 widocznych znaków.',
    add: 'Dodaj ucznia',
    added: 'Dodano ucznia. Wybierz profil, aby kontynuować.',
    enter: 'Przejdź do profilu ucznia',
    resume: 'Wróć do nauki',
    switch: 'Zmień ucznia',
    switchQuestion: 'Otworzyć wybór ucznia?',
    switchDescription:
      'Obecny profil pozostaje wybrany do czasu potwierdzenia hasła rodziny.',
    openPicker: 'Otwórz wybór ucznia',
    securityQuestion: 'Otworzyć ustawienia bezpieczeństwa konta rodzinnego?',
    securityDescription:
      'Potwierdzenie hasła rodziny zamknie obecny profil i otworzy ustawienia bezpieczeństwa konta.',
    back: 'Wróć do dostępu rodzinnego',
    failure: {
      ...accountCopy.pl.failure,
      closed: 'Aktywacja tego rodzaju konta jest obecnie zamknięta.',
      unauthorized:
        'To konto testowe nie ma dostępu do aktywacji rodzinnej. Nadal możesz wybrać konto indywidualne.',
      denied: 'Nie udało się wybrać tego ucznia. Wybierz dostępny profil.',
      proof: 'Dostęp rodzinny wygasł. Potwierdź hasło, aby kontynuować.',
      conflict:
        'Nie udało się zapisać pseudonimu przy użyciu poprzedniego żądania.',
    },
  },
} satisfies Record<'pl' | 'en', typeof en>
