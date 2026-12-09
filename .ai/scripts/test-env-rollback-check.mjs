// Run in a dedicated checkout with QA stopped and Chromium installed.
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readdir, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { chromium, expect } from '@playwright/test'
import requireBrowserAccess from '../../tools/browser-preflight.mjs'

requireBrowserAccess()

const exec = promisify(execFile)
const descriptorPath = '.ai/qa/test-env.json'
const ownerPath = '.ai/qa/test-env-owner.json'
const mailbox = '.ai/qa/test-mail'
const familyAPI = '/api/v1/family-access'
const individualAPI = '/api/v1/access'
const accessScreen = '/#/access'

const readDescriptor = async () =>
  JSON.parse(await readFile(descriptorPath, 'utf8'))
const status = (action) =>
  exec('sh', ['.ai/scripts/test-env-' + action + '.sh'])

async function start(familyAccess, familyEnrollment) {
  const env = {
    ...process.env,
    PUDELKOWO_QA_FAMILY_ENROLLMENT: familyEnrollment,
  }
  delete env.VITE_INDIVIDUAL_ACCESS
  if (familyAccess === undefined) delete env.VITE_FAMILY_ACCESS
  else env.VITE_FAMILY_ACCESS = familyAccess
  const { stdout } = await exec(
    'sh',
    ['.ai/scripts/test-env-up.sh', '--accounts'],
    { env },
  )
  const descriptor = await readDescriptor()
  assert.match(descriptor.baseUrl, /^https:\/\/127\.0\.0\.1:[1-9]\d*$/)
  assert.equal(descriptor.accounts, true)
  assert.equal(descriptor.mailbox, mailbox)
  return { descriptor, stdout }
}

function matches(path, method, statusCode) {
  return (response) =>
    new URL(response.url()).pathname === path &&
    response.request().method() === method &&
    response.status() === statusCode
}

async function seedIndividual(context, baseUrl, email, password, mailPaths) {
  const headers = { Origin: baseUrl, 'X-Access-Request': 'same-origin' }
  const enrolled = await context.request.post(individualAPI + '/enrollment', {
    headers,
    data: { email },
  })
  assert.equal(enrolled.status(), 202)

  let proof
  for (const name of await readdir(mailbox)) {
    if (!/^[a-f0-9]{64}\.json$/.test(name)) continue
    const path = join(mailbox, name)
    const mail = JSON.parse(await readFile(path, 'utf8'))
    if (mail.to !== email) continue
    mailPaths.push(path)
    const link = new URL(mail.body)
    assert.equal(link.origin, baseUrl)
    const [route, query] = link.hash.split('?')
    assert.equal(route, '#/access/activate')
    proof = new URLSearchParams(query).get('token')
    break
  }
  assert.ok(proof, 'Individual fixture received local activation mail')
  const activated = await context.request.post(
    individualAPI + '/enrollment/activate',
    { headers, data: { challengeProof: proof, newPassword: password } },
  )
  assert.equal(activated.status(), 204)
}

const initial = await status('status')
assert.match(initial.stdout, /TEST_ENV_STATUS=stopped/)
await assert.rejects(readFile(ownerPath), { code: 'ENOENT' })
const browser = await chromium.launch()
const mailPaths = []
try {
  const family = await start(undefined, '0')
  const sameFamily = await start('true', '0')
  assert.match(sameFamily.stdout, /TEST_ENV_REUSED=1/)
  assert.equal(sameFamily.descriptor.runId, family.descriptor.runId)
  const familyContext = await browser.newContext({
    baseURL: family.descriptor.baseUrl,
    ignoreHTTPSErrors: true,
  })
  try {
    const page = await familyContext.newPage()
    await Promise.all([
      page.waitForResponse(matches(familyAPI + '/session', 'GET', 401)),
      page.goto(accessScreen),
    ])
  } finally {
    await familyContext.close()
  }

  const legacy = await start('false', '0')
  assert.match(legacy.stdout, /TEST_ENV_REUSED=0/)
  assert.notEqual(legacy.descriptor.runId, family.descriptor.runId)
  const repeated = await start('false', '0')
  assert.match(repeated.stdout, /TEST_ENV_REUSED=1/)
  assert.equal(repeated.descriptor.runId, legacy.descriptor.runId)

  const legacyContext = await browser.newContext({
    baseURL: legacy.descriptor.baseUrl,
    ignoreHTTPSErrors: true,
  })
  try {
    const familyDiscovery = await legacyContext.request.get(
      familyAPI + '/session',
    )
    assert.equal(familyDiscovery.status(), 401)
    assert.deepEqual(await familyDiscovery.json(), { code: 'session_required' })

    const page = await legacyContext.newPage()
    const requests = []
    page.on('request', (request) => {
      const path = new URL(request.url()).pathname
      if (path.startsWith('/api/v1/')) requests.push(path)
    })
    await Promise.all([
      page.waitForResponse(matches(individualAPI + '/session', 'GET', 401)),
      page.goto(accessScreen),
    ])
    assert.equal(
      requests.some((path) => path.startsWith(familyAPI)),
      false,
      'The individual-only shell must use #31 discovery',
    )

    const email = 'rollback-' + randomUUID() + '@classroom.test'
    const password = 'Synthetic individual rollback password 1!'
    await seedIndividual(
      legacyContext,
      legacy.descriptor.baseUrl,
      email,
      password,
      mailPaths,
    )
    await page.getByRole('button', { name: 'EN', exact: true }).click()
    const main = page.getByRole('main')
    await main.getByLabel('Email address', { exact: true }).fill(email)
    await main.getByLabel('Password', { exact: true }).fill(password)
    const [signedIn] = await Promise.all([
      page.waitForResponse(matches(individualAPI + '/login', 'POST', 200)),
      main.getByRole('button', { name: 'Sign in', exact: true }).click(),
    ])
    const session = (await signedIn.json()).session
    assert.ok(session.profileId)
    await expect(
      main.getByRole('heading', { name: 'Account', exact: true }),
    ).toBeVisible()
    const [discovered] = await Promise.all([
      page.waitForResponse(matches(individualAPI + '/session', 'GET', 200)),
      page.reload(),
    ])
    assert.equal((await discovered.json()).profileId, session.profileId)
    await expect(
      main.getByRole('heading', { name: 'Account', exact: true }),
    ).toBeVisible()
    assert.equal(
      requests.some((path) => path.startsWith(familyAPI)),
      false,
    )
  } finally {
    await legacyContext.close()
  }
  console.log(
    'The checkout switched to #31 sign-in and discovery while retaining family API compatibility.',
  )
} finally {
  try {
    await browser.close()
  } finally {
    await status('down')
    await Promise.all(mailPaths.map((path) => rm(path, { force: true })))
  }
}
