import type { AccessFailure } from '../api/individual-access/client'

const en = {
  account: 'Account',
  checking: 'Checking your session…',
  retry: 'Try again',
  email: 'Email address',
  qaEmail: 'Use a test address such as learner+qa@example.test.',
  emailBounds:
    'Enter a .test address of up to 254 characters. Before @, use up to 64 characters. Use letters A–Z, digits, underscores, plus signs or hyphens, with single dots between groups. After @, use labels of 1–63 letters A–Z, digits or hyphens, each starting and ending with a letter or digit.',
  password: 'Password',
  newPassword: 'New password',
  repeatPassword: 'Repeat new password',
  passwordBounds: 'Use 15 to 128 characters.',
  currentBounds: 'Enter a password of 1 to 256 characters.',
  mismatch: 'Enter the same password in both fields.',
  enroll: 'Create an individual account',
  resend: 'Resend activation email',
  recover: 'Reset your password',
  send: 'Send email',
  enrollmentSent:
    'If this address can be used, an activation link will be sent.',
  recoverySent:
    'If this address can be used, a password reset link will be sent.',
  activate: 'Activate your account',
  reset: 'Choose a new password',
  activated: 'Your account is ready. Sign in with the password you just chose.',
  resetDone: 'Your password was changed. Sign in with your new password.',
  shared:
    'On a shared device, sign out before handing it over. Closing the browser may keep you signed in.',
  trust: 'Keep me signed in on this device',
  trustHint:
    'Anyone using this browser may reopen your account until you sign out or your session expires.',
  trusted: 'This browser has a remembered session.',
  noProfile: 'No learner profile is available in this session.',
  signedIn: 'You are signed in to your individual account.',
  resumeLearning: 'Return to learning',
  deviceSession: 'Session on this device',
  familyAccess: 'Family access',
  security: 'Account security',
  currentPassword: 'Current password',
  confirm: 'Confirm password',
  revoke: 'Sign out other sessions',
  revoked: 'All other sessions were signed out.',
  revokeHint: 'This session will stay signed in.',
  logout: 'Sign out',
  logoutQuestion: 'Sign out on this device?',
  logoutDescription: 'You’ll return to your guest work.',
  cancel: 'Cancel',
  exitPending:
    'Sign-out is pending. You can continue as a guest while this device finishes signing out.',
  exitIncomplete:
    'Device sign-out is incomplete. Reconnect and retry before handing over this device.',
  exitRestoreRisk:
    'Reopening this page may restore your account before the session expires.',
  exitRestoreRiskTrusted:
    'Reopening this page may restore your account for the longer lifetime of this remembered session.',
  exitRestoreRiskUntrusted:
    'Reopening this page may restore your account until the session expires after 30 minutes of inactivity or 8 hours from sign-in, whichever comes first.',
  sending: 'Submitting…',
  failure: {
    unavailable: 'The account service is unavailable. Try again.',
    closed: 'Individual enrollment is currently closed.',
    credentials: 'The email or password could not be verified.',
    challenge: 'This link is invalid or has expired. Request a new email.',
    password: 'Choose a different new password.',
    throttled: 'Too many attempts. Wait a little and try again.',
    changed: 'Your session changed. Try again from your account.',
    expired: 'Sign in to continue.',
    proof: 'Confirm your password to open account security.',
  } satisfies Record<AccessFailure, string>,
}

export const accountCopy = {
  en,
  pl: {
    account: 'Konto',
    checking: 'Sprawdzanie sesji…',
    retry: 'Spróbuj ponownie',
    email: 'Adres e-mail',
    qaEmail: 'Użyj adresu testowego, np. learner+qa@example.test.',
    emailBounds:
      'Wpisz adres z końcówką .test o długości do 254 znaków. Przed @ użyj do 64 znaków. Dozwolone są litery A–Z, cyfry, podkreślenia, plusy i łączniki, z pojedynczymi kropkami między grupami. Po @ użyj członów o długości 1–63 znaków z liter A–Z, cyfr lub łączników. Każdy człon zacznij i zakończ literą lub cyfrą.',
    password: 'Hasło',
    newPassword: 'Nowe hasło',
    repeatPassword: 'Powtórz nowe hasło',
    passwordBounds: 'Użyj od 15 do 128 znaków.',
    currentBounds: 'Wpisz hasło o długości od 1 do 256 znaków.',
    mismatch: 'Wpisz to samo hasło w obu polach.',
    enroll: 'Utwórz konto indywidualne',
    resend: 'Wyślij ponownie link aktywacyjny',
    recover: 'Zresetuj hasło',
    send: 'Wyślij e-mail',
    enrollmentSent:
      'Jeśli można użyć tego adresu, wyślemy na niego link aktywacyjny.',
    recoverySent:
      'Jeśli można użyć tego adresu, wyślemy na niego link do zmiany hasła.',
    activate: 'Aktywuj konto',
    reset: 'Ustaw nowe hasło',
    activated: 'Konto jest gotowe. Zaloguj się przy użyciu ustawionego hasła.',
    resetDone: 'Hasło zostało zmienione. Zaloguj się przy użyciu nowego hasła.',
    shared:
      'Na współdzielonym urządzeniu wyloguj się przed przekazaniem go innej osobie. Zamknięcie przeglądarki może nie zakończyć sesji.',
    trust: 'Zapamiętaj logowanie na tym urządzeniu',
    trustHint:
      'Każda osoba używająca tej przeglądarki może otworzyć Twoje konto do czasu wylogowania lub wygaśnięcia sesji.',
    trusted: 'Ta przeglądarka pamięta sesję.',
    noProfile: 'W tej sesji nie ma dostępnego profilu ucznia.',
    signedIn: 'Korzystasz z konta indywidualnego.',
    resumeLearning: 'Wróć do nauki',
    deviceSession: 'Sesja na tym urządzeniu',
    familyAccess: 'Dostęp rodzinny',
    security: 'Bezpieczeństwo konta',
    currentPassword: 'Aktualne hasło',
    confirm: 'Potwierdź hasło',
    revoke: 'Zakończ inne sesje',
    revoked: 'Wszystkie pozostałe sesje zostały zakończone.',
    revokeHint: 'Ta sesja pozostanie aktywna.',
    logout: 'Wyloguj się',
    logoutQuestion: 'Wylogować się na tym urządzeniu?',
    logoutDescription: 'Wrócisz do swojej pracy w trybie gościa.',
    cancel: 'Anuluj',
    exitPending:
      'Wylogowanie oczekuje na potwierdzenie. Możesz w tym czasie korzystać z trybu gościa.',
    exitIncomplete:
      'Wylogowanie na tym urządzeniu nie jest zakończone. Połącz się z siecią i spróbuj ponownie przed przekazaniem urządzenia.',
    exitRestoreRisk:
      'Ponowne otwarcie tej strony może przywrócić dostęp do konta przed wygaśnięciem sesji.',
    exitRestoreRiskTrusted:
      'Ponowne otwarcie tej strony może przywrócić dostęp do konta przez dłuższy okres ważności tej zapamiętanej sesji.',
    exitRestoreRiskUntrusted:
      'Ponowne otwarcie tej strony może przywrócić dostęp do konta. Sesja wygasa po 30 minutach bezczynności lub po 8 godzinach od zalogowania, zależnie od tego, co nastąpi wcześniej.',
    sending: 'Wysyłanie…',
    failure: {
      unavailable: 'Usługa kont jest niedostępna. Spróbuj ponownie.',
      closed: 'Rejestracja kont indywidualnych jest obecnie zamknięta.',
      credentials: 'Nie udało się potwierdzić adresu e-mail lub hasła.',
      challenge: 'Link jest nieprawidłowy lub wygasł. Poproś o nowy e-mail.',
      password: 'Wybierz inne nowe hasło.',
      throttled: 'Zbyt wiele prób. Odczekaj chwilę i spróbuj ponownie.',
      changed: 'Sesja się zmieniła. Spróbuj ponownie z poziomu konta.',
      expired: 'Zaloguj się, aby kontynuować.',
      proof: 'Potwierdź hasło, aby otworzyć ustawienia bezpieczeństwa.',
    },
  },
} satisfies Record<'pl' | 'en', typeof en>
