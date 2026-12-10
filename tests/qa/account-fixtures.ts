import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, type BrowserContext, type Page } from '@playwright/test'

export const protectedRoute = '/#/access?returnTo=%23%2Fprogress'
export const mailbox = '.ai/qa/test-mail'
export const mail = {
  activate: 'Verify your QA account',
  reset: 'Reset your QA account password',
}

export const individualEnrollmentLink =
  /^Create (?:an individual|a test) account$/

export function main(page: Page) {
  return page.getByRole('main')
}

export function heading(page: Page, name: string | RegExp) {
  return main(page).getByRole('heading', { name, exact: true })
}

export async function expectGuest(page: Page) {
  await expect(heading(page, 'Sign in')).toBeVisible()
  await expect(
    main(page).getByRole('button', { name: 'Sign in' }),
  ).toBeVisible()
  await expect(
    main(page).getByRole('link', { name: 'Continue as a guest' }),
  ).toBeVisible()
  await expect(
    page.getByRole('navigation').getByRole('link', { name: 'Account' }),
  ).toHaveCount(0)
  await expect(
    main(page).getByRole('heading', { name: 'Account security' }),
  ).toHaveCount(0)
}

export async function expectAccount(page: Page) {
  await expect(heading(page, 'Account')).toBeVisible()
  await expect(
    page.getByRole('navigation').getByRole('link', { name: 'Account' }),
  ).toBeVisible()
  await expect(
    main(page).getByText('You are signed in to your individual account.', {
      exact: true,
    }),
  ).toBeVisible()
  await expect(heading(page, 'Account security')).toBeVisible()
}

export async function fillPassword(page: Page, label: string, value: string) {
  try {
    await main(page).getByLabel(label, { exact: true }).fill(value)
  } catch {
    throw new Error(`Could not fill the ${label} field`)
  }
}

export async function submitLogin(page: Page, email: string, password: string) {
  await main(page).getByLabel('Email address').fill(email)
  await fillPassword(page, 'Password', password)
  await main(page).getByRole('button', { name: 'Sign in', exact: true }).click()
}

export async function openAccess(context: BrowserContext) {
  const page = await context.newPage()
  await openProtectedRoute(page)
  return page
}

async function openProtectedRoute(page: Page) {
  await page.addInitScript(() => {
    if (!localStorage.getItem('pudelkowo-language')) {
      localStorage.setItem('pudelkowo-language', 'en')
    }
  })
  await page.goto(protectedRoute)
}

export async function requestMail(
  page: Page,
  email: string,
  link: string | RegExp,
  confirmation: string,
) {
  await main(page).getByRole('link', { name: link, exact: true }).click()
  await expect(heading(page, link)).toBeVisible()
  await main(page).getByLabel('Email address').fill(email)
  await main(page).getByRole('button', { name: 'Send email' }).click()
  await expect(main(page).getByRole('status')).toHaveText(confirmation)
}

export async function findMail(email: string, subject?: string) {
  const matches: { file: string; body: string }[] = []
  for (const entry of await readdir(mailbox, { withFileTypes: true })) {
    if (!entry.isFile() || !/^[a-f0-9]{64}\.json$/.test(entry.name)) continue
    const file = join(mailbox, entry.name)
    let message
    try {
      message = JSON.parse(await readFile(file, 'utf8'))
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue
      throw new Error('Could not read a completed QA mail message')
    }
    if (message?.to === email && (!subject || message.subject === subject)) {
      if (typeof message.body !== 'string')
        throw new Error('Invalid QA mail body')
      matches.push({ file, body: message.body })
    }
  }
  return matches
}

export async function openMail(
  page: Page,
  email: string,
  action: keyof typeof mail,
  title: string,
) {
  let body: string | undefined
  await expect
    .poll(
      async () => {
        const matches = await findMail(email, mail[action])
        body = matches[0]?.body
        return matches.length
      },
      { message: `Delivered ${action} mail for the synthetic recipient` },
    )
    .toBe(1)

  try {
    const url = new URL(body ?? '')
    const [route, query] = url.hash.split('?')
    if (
      url.origin !== new URL(page.url()).origin ||
      url.pathname !== '/' ||
      url.username ||
      url.password ||
      url.search ||
      route !== `#/access/${action}` ||
      !new URLSearchParams(query).get('token')
    ) {
      throw new Error('Invalid QA mail destination')
    }
    await page.goto(url.href)
  } catch {
    throw new Error(`Could not open the local ${action} link`)
  }
  await expect(heading(page, title)).toBeVisible()
  if (action === 'activate') {
    const kind = main(page).getByRole('combobox', { name: 'Account type' })
    if (await kind.count()) await expect(kind).toHaveText('Individual')
  }
  await expect
    .poll(() => page.evaluate(() => !window.location.hash.includes('token=')))
    .toBe(true)
  await expect(
    page.getByRole('navigation').getByRole('link', { name: 'Sign in' }),
  ).toBeVisible()
}

export async function completeMailChallenge(
  page: Page,
  title: string,
  password: string,
  confirmation: string,
) {
  await fillPassword(page, 'New password', password)
  await fillPassword(page, 'Repeat new password', password)
  await main(page).getByRole('button', { name: title, exact: true }).click()
  await expect(main(page).getByRole('status')).toHaveText(confirmation)
  await expectGuest(page)
}

export async function registerAccount(
  page: Page,
  email: string,
  password: string,
) {
  await openProtectedRoute(page)
  // The individual-only shell and the family-aware shell label enrollment
  // differently; both activate an individual account by default.
  await requestMail(
    page,
    email,
    individualEnrollmentLink,
    'If this address can be used, an activation link will be sent.',
  )
  const action = 'Activate your account'
  await openMail(page, email, 'activate', action)
  await completeMailChallenge(
    page,
    action,
    password,
    'Your account is ready. Sign in with the password you just chose.',
  )
}
