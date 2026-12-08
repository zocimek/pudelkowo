import type { Problem, ProbeRequest, ProbeResult, postProbe } from './client'

export const absent: ProbeRequest = { mode: 'sample', labels: ['x'] }
export const explicitNull: ProbeRequest = {
  mode: 'sample',
  labels: ['x'],
  count: null,
}
export const integer: ProbeRequest = { mode: 'sample', labels: ['x'], count: 7 }

// @ts-expect-error The body requires labels.
export const missing: ProbeRequest = { mode: 'sample' }
// @ts-expect-error The mode must be an enum member.
export const invalidMode: ProbeRequest = { mode: 'unknown', labels: ['x'] }
export const misspelled: ProbeRequest = {
  mode: 'sample',
  labels: ['x'],
  // @ts-expect-error The generated object has no string index signature.
  Count: 7,
}

export function checkResponse(result: Awaited<ReturnType<typeof postProbe>>) {
  const data: ProbeResult | undefined = result.data
  const error: Problem | undefined = result.error
  return { data, error, response: result.response }
}
