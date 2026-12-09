import type { Client } from 'openapi-fetch'
import type { paths } from '../../../src/api/individual-access/generated/schema'

export async function checkIndividualAccessClient(client: Client<paths>) {
  const ID = '30000000-0000-4000-8000-000000000001'
  const { data } = await client.GET('/api/v1/access/session')
  if (!data) return

  const header = {
    'X-Session-Instance': data.sessionInstanceId,
    'X-Context-Version': data.contextVersion,
    'X-CSRF-Token': data.csrfToken,
    'X-Management-Proof': 'fixture-proof',
  }
  await client.POST('/api/v1/access/session/revoke-others', {
    params: { header },
    body: { currentPassword: 'fixture-password' },
  })
  await client.POST('/api/v1/access/session/revoke-others', {
    params: { header },
    // @ts-expect-error A management proof alone cannot revoke sessions.
    body: {},
  })
  await client.POST('/api/v1/access/session/logout', {
    params: {
      header: { 'X-Session-Instance': ID, 'X-Access-Request': 'same-origin' },
    },
  })
}
