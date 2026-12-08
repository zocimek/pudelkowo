import { expect, test } from '@playwright/test'

test('the same-origin client includes or omits the synthetic cookie', async ({
  baseURL,
  context,
  page,
  request,
}) => {
  if (!baseURL) throw new Error('Missing fixture origin')

  await context.addCookies([
    {
      name: 'fixture_credentials',
      value: 'synthetic',
      url: baseURL,
      httpOnly: true,
    },
  ])
  expect((await page.goto('/'))?.status()).toBe(200)
  await page.waitForFunction(() => typeof window.postProbe === 'function')
  for (const credentials of ['include', 'omit'] as const) {
    const result = await page.evaluate(async (mode) => {
      const { response, data, error } = await window.postProbe(
        window.location.origin,
        1,
        { mode: 'sample', labels: ['x'] },
        mode,
      )
      return { status: response.status, data, error }
    }, credentials)
    expect(result).toEqual({
      status: 200,
      data: { probe: 1, mode: 'sample', labels: ['x'], countState: 'absent' },
      error: undefined,
    })
  }
  const observations = await request.get('/cookie-observations')
  expect(observations.ok()).toBe(true)
  expect(await observations.json()).toEqual([true, false])

  const wrongMethod = await request.get('/fixture/1')
  expect(wrongMethod.status()).toBe(405)
  expect(wrongMethod.headers().allow).toBe('OPTIONS, POST')
  expect(wrongMethod.headers()['content-type']).toBe('application/problem+json')
  expect(await wrongMethod.json()).toEqual({
    type: 'urn:pudelkowo:fixture:method-not-allowed',
    title: 'Method not allowed',
    status: 405,
    code: 'method_not_allowed',
  })
})
