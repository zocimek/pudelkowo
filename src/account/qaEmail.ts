// Match the QA mailbox grammar in backend/internal/identity/handler.go
// (identity.NormalizeEmail). The service still validates every request.
const qaMailbox =
  /^[a-zA-Z0-9_+-]+(?:\.[a-zA-Z0-9_+-]+)*@(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[tT][eE][sS][tT]$/

export function normalizeQaEmail(value: string) {
  const email = value.replace(/^ +| +$/g, '')
  if (email.length > 254 || email.indexOf('@') > 64 || !qaMailbox.test(email)) {
    return null
  }
  return email.toLowerCase()
}
