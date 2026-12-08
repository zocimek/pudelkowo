import createClient from 'openapi-fetch'
import type { components, paths } from './generated/schema'

export type ProbeRequest = components['schemas']['ProbeRequest']
export type ProbeResult = components['schemas']['ProbeResult']
export type Problem = components['schemas']['Problem']

export function postProbe(
  baseUrl: string,
  probe: number,
  body: ProbeRequest,
  credentials?: RequestCredentials,
) {
  return createClient<paths>({ baseUrl }).POST('/fixture/{probe}', {
    params: { path: { probe } },
    body,
    credentials,
  })
}
