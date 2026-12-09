import { randomUUID } from 'node:crypto'
import { readdir, readFile, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, test, type BrowserContext, type Page } from '@playwright/test'

const protectedRoute = '/#/access?returnTo=%23%2Fprogress'
const mailbox = '.ai/qa/test-mail'
const mail = {
  activate: 'Verify your QA account',
  reset: 'Reset your QA account password',
}

function main(page: Page) {
  return page.getByRole('main')
}

function heading(page: Page, name: string) {
  return main(page).getByRole('heading', { name, exact: true })
}

async function expectGuest(page: Page) {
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

async function expectAccount(page: Page) {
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

async function fillPassword(page: Page, label: string, value: string) {
  try {
    await main(page).getByLabel(label, { exact: true }).fill(value)
  } catch {
    throw new Error(`Could not fill the ${label} field`)
  }
}

async function submitLogin(page: Page, email: string, password: string) {
  await main(page).getByLabel('Email address').fill(email)
  await fillPassword(page, 'Password', password)
  await main(page).getByRole('button', { name: 'Sign in', exact: true }).click()
}

async function openAccess(context: BrowserContext) {
  const page = await context.newPage()
  await page.goto(protectedRoute)
  await page.getByRole('button', { name: 'EN', exact: true }).click()
  return page
}

async function requestMail(
  page: Page,
  email: string,
  link: string,
  confirmation: string,
) {
  await main(page).getByRole('link', { name: link, exact: true }).click()
  await expect(heading(page, link)).toBeVisible()
  await main(page).getByLabel('Email address').fill(email)
  await main(page).getByRole('button', { name: 'Send email' }).click()
  await expect(main(page).getByRole('status')).toHaveText(confirmation)
}

async function findMail(email: string, subject?: string) {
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

async function openMail(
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
  await expect
    .poll(() => page.evaluate(() => !window.location.hash.includes('token=')))
    .toBe(true)
  await expect(
    page.getByRole('navigation').getByRole('link', { name: 'Sign in' }),
  ).toBeVisible()
}

async function completeMailChallenge(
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

test('individual access against the checkout-owned account service', async ({
  browser,
  page,
  context,
}) => {
  const email = `access-${randomUUID()}@classroom.test`
  const firstPassword = randomUUID()
  const newPassword = randomUUID()
  const otherDevice = await browser.newContext()
  try {
    await test.step('Public guest learning and optional account entry', async () => {
      await page.goto('/#/exercise/qa-sample')
      await page.getByRole('button', { name: 'EN', exact: true }).click()
      await expect(heading(page, 'Exercise')).toBeVisible()
      await page.getByRole('link', { name: 'Progress' }).click()
      await expect(heading(page, 'Progress')).toBeVisible()
      await page.getByRole('link', { name: 'Sign in' }).click()
      await expectGuest(page)
      await main(page)
        .getByRole('link', { name: 'Continue as a guest' })
        .click()
      await expect(heading(page, 'Progress')).toBeVisible()
      await page.getByRole('link', { name: 'Sign in' }).click()
    })

    await test.step('Request QA signup and explicitly activate using local mail', async () => {
      await requestMail(
        page,
        email,
        'Create an individual account',
        'If this address can be used, an activation link will be sent.',
      )
      const action = 'Activate your account'
      await openMail(page, email, 'activate', action)
      await completeMailChallenge(
        page,
        action,
        firstPassword,
        'Your account is ready. Sign in with the password you just chose.',
      )
    })

    const restored =
      await test.step('Explicit sign-in and protected identity in a fresh page', async () => {
        await submitLogin(page, email, firstPassword)
        await expectAccount(page)
        const restored = await openAccess(context)
        await expectAccount(restored)
        await expect(
          main(restored).getByRole('button', { name: 'Confirm password' }),
        ).toBeVisible()
        return restored
      })

    const other =
      await test.step('Revoke the other browser session and retain this session', async () => {
        const other = await openAccess(otherDevice)
        await expectGuest(other)
        await submitLogin(other, email, firstPassword)
        await expectAccount(other)
        await fillPassword(restored, 'Current password', firstPassword)
        await main(restored)
          .getByRole('button', { name: 'Confirm password' })
          .click()
        await expect(
          main(restored).getByRole('button', {
            name: 'Sign out other sessions',
          }),
        ).toBeVisible()
        await fillPassword(restored, 'Current password', firstPassword)
        await main(restored)
          .getByRole('button', { name: 'Sign out other sessions' })
          .click()
        await expect(main(restored).getByRole('status')).toHaveText(
          'All other sessions were signed out.',
        )
        await expectGuest(await openAccess(otherDevice))
        await expectAccount(await openAccess(context))
        return other
      })

    await test.step('Recover from a guest context and deny the old session and password', async () => {
      await other.reload()
      await expectGuest(other)
      await requestMail(
        other,
        email,
        'Reset your password',
        'If this address can be used, a password reset link will be sent.',
      )
      const action = 'Choose a new password'
      await openMail(other, email, 'reset', action)
      await expectAccount(await openAccess(context))
      await completeMailChallenge(
        other,
        action,
        newPassword,
        'Your password was changed. Sign in with your new password.',
      )
      await expectGuest(await openAccess(context))
      await submitLogin(other, email, firstPassword)
      await expect(main(other).getByRole('alert')).toHaveText(
        'The email or password could not be verified.',
      )
      await expectGuest(other)
    })

    await test.step('Sign in with the new password, then sign out to guest learning', async () => {
      await other.getByRole('link', { name: 'Progress' }).click()
      await expect(heading(other, 'Progress')).toBeVisible()
      await other.getByRole('link', { name: 'Sign in' }).click()
      await submitLogin(other, email, newPassword)
      await expectAccount(other)
      await main(other)
        .getByRole('button', { name: 'Sign out', exact: true })
        .click()
      const dialog = other.getByRole('alertdialog', {
        name: 'Sign out on this device?',
      })
      await expect(dialog).toBeVisible()
      const [logout] = await Promise.all([
        other.waitForResponse(
          (response) =>
            new URL(response.url()).pathname ===
              '/api/v1/access/session/logout' &&
            response.request().method() === 'POST',
        ),
        dialog.getByRole('button', { name: 'Sign out', exact: true }).click(),
      ])
      expect(logout.status()).toBe(204)
      await expect(heading(other, 'Progress')).toBeVisible()
      await expect(
        other.getByRole('navigation').getByRole('link', { name: 'Sign in' }),
      ).toBeVisible()
      await expectGuest(await openAccess(otherDevice))
    })
  } finally {
    await otherDevice.close()
    for (const { file } of await findMail(email)) await unlink(file)
  }
})
