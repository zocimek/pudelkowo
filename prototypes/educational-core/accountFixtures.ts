export const learnerEmail = 'ola@example.test'
export const parentEmail = 'opiekun@example.test'
export const newEmail = 'nowe@example.test'
export const examplePassword = 'Orbita7'
export type AccountKind = 'individual' | 'family'

// A rehearsal identity can only use the reserved example domain.
export function exampleAddress(value: string) {
  const address = value.trim().toLowerCase()
  return /^[a-z0-9]+(?:[._+-][a-z0-9]+)*@example\.test$/.test(address)
    ? address
    : undefined
}

export function accountKindFor(
  email: string,
  registered: ReadonlyMap<string, AccountKind>,
) {
  if (email === learnerEmail) return 'individual'
  if (email === parentEmail) return 'family'
  return registered.get(email)
}

// Reset accepts only a supplied rehearsal value. Application state contains no user secrets.
export function resetExample(password: string) {
  return password === 'Orbita8' ? 'Orbita9' : 'Orbita8'
}
