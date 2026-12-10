import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const mailbox = resolve('.ai/qa/test-mail')
const setup =
  'Start this checkout with sh .ai/scripts/test-env-up.sh --accounts'

// Returns the running account QA descriptor of this checkout, or throws the setup hint.
export function readAccountDescriptor(): Record<string, unknown> {
  try {
    const descriptor = JSON.parse(readFileSync('.ai/qa/test-env.json', 'utf8'))
    if (
      descriptor.status === 'running' &&
      descriptor.startedByThisRepo === true &&
      descriptor.accounts === true &&
      typeof descriptor.mailbox === 'string' &&
      resolve(descriptor.mailbox) === mailbox &&
      typeof descriptor.baseUrl === 'string'
    ) {
      return descriptor
    }
  } catch {
    throw new Error(setup)
  }
  throw new Error(setup)
}

export function accountPreview(): string {
  const url = new URL(String(readAccountDescriptor().baseUrl))
  if (
    url.protocol === 'https:' &&
    url.hostname === '127.0.0.1' &&
    url.port &&
    url.href === `${url.origin}/`
  ) {
    return url.href
  }
  throw new Error(setup)
}
