export const learnerEmail = 'ola@example.test'
export const parentEmail = 'opiekun@example.test'
export const newEmail = 'nowe@example.test'
export const examplePassword = 'Orbita7'
export type AccountKind = 'individual' | 'family'

export function accountKindFor(email: string, registeredKind?: AccountKind) {
  switch (email) {
    case learnerEmail:
      return 'individual'
    case parentEmail:
      return 'family'
    case newEmail:
      return registeredKind
    default:
      return undefined
  }
}

// Reset accepts only a supplied rehearsal value. Application state contains no user secrets.
export function resetExample(password: string) {
  return password === 'Orbita8' ? 'Orbita9' : 'Orbita8'
}
