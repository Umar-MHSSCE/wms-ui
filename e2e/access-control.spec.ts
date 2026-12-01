import { randomBytes } from 'node:crypto'
import { expect, test } from '@playwright/test'
import type { APIRequestContext } from '@playwright/test'
import { apiBaseUrl, credentials, ROLES, signIn, signInWith, signOut, usernameFor } from './support'
import type { RoleName } from './support'

test.describe('signing in', () => {
    test('a wrong password is rejected and the user stays on the login page', async ({ page }) => {
        await page.goto('/login')
        await page.getByLabel('Username').fill(usernameFor('technician'))
        await page.getByLabel('Password').fill('definitely-not-the-password')
        await page.getByRole('button', { name: 'Sign in' }).click()

        await expect(page.getByRole('alert')).toContainText('Username or password is incorrect.')
        await expect(page).toHaveURL(/\/login$/)
    })

    test('opening a protected page while signed out redirects to login', async ({ page }) => {
        await page.goto('/warehouse')
        await expect(page).toHaveURL(/\/login$/)
    })

    test('signing out ends the session', async ({ page }) => {
        await signIn(page, 'technician')
        await signOut(page)
        await page.goto('/warehouse')
        await expect(page).toHaveURL(/\/login$/)
    })
})

// What each role is allowed to open, as shown in the navigation.
const NAVIGATION: Record<RoleName, { dashboard: boolean; users: boolean }> = {
    admin: { dashboard: true, users: true },
    auditor: { dashboard: true, users: false },
    technician: { dashboard: false, users: false },
}

test.describe('role based navigation (UI)', () => {
    for (const role of ROLES) {
        test(`${role} sees only the sections that role may use`, async ({ page }) => {
            await signIn(page, role)
            const nav = page.getByRole('navigation', { name: 'Main' })

            await expect(nav.getByRole('link', { name: 'Warehouse map' })).toBeVisible()
            await expect(nav.getByRole('link', { name: 'Shuttle' })).toBeVisible()
            await expect(nav.getByRole('link', { name: 'Dashboard' })).toHaveCount(NAVIGATION[role].dashboard ? 1 : 0)
            await expect(nav.getByRole('link', { name: 'Users' })).toHaveCount(NAVIGATION[role].users ? 1 : 0)
        })
    }

    test('a technician typing the dashboard URL gets an access message, not the dashboard', async ({ page }) => {
        await signIn(page, 'technician')
        await page.goto('/dashboard')
        await expect(page.getByRole('heading', { name: /have access to this page/ })).toBeVisible()
        await expect(page.getByRole('heading', { name: 'Auditor dashboard' })).toHaveCount(0)
    })
})

// The API must enforce the rules itself. Hiding a link proves nothing.
test.describe('role enforcement in the API', () => {
    async function token(request: APIRequestContext, role: RoleName) {
        const response = await request.post(`${apiBaseUrl}/api/auth/login/`, { data: credentials(role) })
        expect(response.ok(), `login as ${role}`).toBeTruthy()
        return { Authorization: `Bearer ${(await response.json()).access}` }
    }

    test('requests without a token are rejected', async ({ request }) => {
        const response = await request.get(`${apiBaseUrl}/api/locations/`)
        expect(response.status()).toBe(401)
    })

    test('a technician cannot read the dashboard or the user list', async ({ request }) => {
        const headers = await token(request, 'technician')
        expect((await request.get(`${apiBaseUrl}/api/dashboard/`, { headers })).status()).toBe(403)
        expect((await request.get(`${apiBaseUrl}/api/users/`, { headers })).status()).toBe(403)
    })

    test('an auditor is read-only: dashboard yes, load/unload/users no', async ({ request }) => {
        const headers = await token(request, 'auditor')
        expect((await request.get(`${apiBaseUrl}/api/dashboard/`, { headers })).status()).toBe(200)
        expect((await request.get(`${apiBaseUrl}/api/users/`, { headers })).status()).toBe(403)

        const load = await request.post(`${apiBaseUrl}/api/pallets/load/`, {
            headers,
            data: { pallet_number: 'E2E-DENIED', barcode: 'E2E-DENIED', product_name: 'x', quantity: 1, location: 'E4' },
        })
        expect(load.status()).toBe(403)
        expect((await request.post(`${apiBaseUrl}/api/locations/B2/unload/`, { headers })).status()).toBe(403)
    })

    test('an admin can read the user list', async ({ request }) => {
        const headers = await token(request, 'admin')
        expect((await request.get(`${apiBaseUrl}/api/users/`, { headers })).status()).toBe(200)
    })
})

test.describe('user administration', () => {
    test('an admin creates an auditor who can sign in, then removes their access', async ({ page }) => {
        // Throw-away account: random name and password, nothing reusable in the repo.
        const username = `e2e-${randomBytes(4).toString('hex')}`
        const password = randomBytes(12).toString('base64url')

        await signIn(page, 'admin')
        await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Users' }).click()
        await page.getByRole('button', { name: 'Add user' }).click()

        const dialog = page.getByRole('dialog', { name: 'Add user' })
        await dialog.getByLabel('Username').fill(username)
        await dialog.getByLabel('Password').fill(password)
        await dialog.getByLabel('Role').selectOption('auditor')
        await dialog.getByRole('button', { name: 'Create user' }).click()

        await expect(page.getByRole('alert').filter({ hasText: `User ${username} created.` })).toBeVisible()
        const row = page.getByTestId(`user-row-${username}`)
        await expect(row).toContainText('Auditor')

        // The new account really works, with the role that was chosen.
        await signOut(page)
        await signInWith(page, username, password)
        const nav = page.getByRole('navigation', { name: 'Main' })
        await expect(nav.getByRole('link', { name: 'Dashboard' })).toBeVisible()
        await expect(nav.getByRole('link', { name: 'Users' })).toHaveCount(0)
        await signOut(page)

        // Removing access blocks the next sign-in.
        await signIn(page, 'admin')
        await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Users' }).click()
        await page.getByTestId(`user-row-${username}`).getByRole('button', { name: 'Remove' }).click()
        await page.getByRole('dialog', { name: 'Remove access?' }).getByRole('button', { name: 'Remove access' }).click()
        await expect(page.getByRole('alert').filter({ hasText: `Access removed for ${username}.` })).toBeVisible()
        await expect(page.getByTestId(`user-row-${username}`)).toContainText('Removed')
        await signOut(page)

        await page.getByLabel('Username').fill(username)
        await page.getByLabel('Password').fill(password)
        await page.getByRole('button', { name: 'Sign in' }).click()
        await expect(
            page.getByRole('alert').filter({ hasText: 'Username or password is incorrect.' }),
        ).toBeVisible()
    })
})