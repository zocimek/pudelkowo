import { randomUUID } from 'node:crypto'
import { unlink } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import {
  main,
  heading,
  expectGuest,
  expectAccount,
  fillPassword,
  submitLogin,
  openAccess,
  requestMail,
  individualEnrollmentLink,
  findMail,
  openMail,
  completeMailChallenge,
} from './account-fixtures'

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
        individualEnrollmentLink,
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
        await expect(
          main(restored)
            .getByRole('region', { name: 'Account security' })
            .getByRole('status'),
        ).toHaveText('All other sessions were signed out.')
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
