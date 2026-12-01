import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { apiSession, escapeRegExp, LIVE_UPDATE_MS, newPallet, signIn } from './support'
import type { ApiSession } from './support'

let technician: ApiSession
let auditor: ApiSession

test.beforeAll(async () => {
  technician = await apiSession('technician')
  auditor = await apiSession('auditor')
  await technician.cleanup()
})

test.afterEach(async () => {
  await technician.cleanup()
})

test.afterAll(async () => {
  await technician.dispose()
  await auditor.dispose()
})

const cell = (page: Page, code: string, state: 'free' | 'occupied') =>
  page.getByRole('button', { name: new RegExp(`^${escapeRegExp(code)}, ${state}`) })

test.describe('auditor', () => {
  test('can inspect pallets on the map but has no stock controls', async ({ page }) => {
    const pallet = newPallet()
    const location = await technician.firstFreeLocation()
    await technician.load(pallet, location)

    await signIn(page, 'auditor')
    await expect(page.getByRole('button', { name: 'Load pallet' })).toHaveCount(0)
    // Free cells are plain labels for an auditor, not buttons.
    await expect(page.getByRole('button', { name: /, free/ })).toHaveCount(0)

    await cell(page, location, 'occupied').click()
    await expect(page.getByText(pallet.product_name)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Unload pallet' })).toHaveCount(0)
  })

  test('dashboard figures match the API and the pallet table is searchable', async ({ page }) => {
    const pallet = newPallet()
    await technician.load(pallet, await technician.firstFreeLocation())

    await signIn(page, 'auditor')
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Dashboard' }).click()
    await expect(page.getByRole('heading', { name: 'Auditor dashboard' })).toBeVisible()

    // Compare the tiles with what the API itself reports.
    const { current } = await auditor.get<{ current: { occupied: number; free: number } }>('/api/dashboard/')
    await expect(page.getByTestId('stat-occupied')).toHaveText(new RegExp(`^Occupied\\s*${current.occupied}\\s*of 24`))
    await expect(page.getByTestId('stat-free')).toHaveText(new RegExp(`^Free\\s*${current.free}\\s*available now`))
    expect(current.occupied + current.free).toBe(24)

    // Seven-day chart, plus the same numbers as a table for screen readers.
    await expect(page.getByTestId('occupancy-chart')).toBeVisible()
    const history = page.getByRole('table', { name: 'Daily occupancy values' })
    await expect(history).toBeVisible()

    const palletTable = page.getByRole('table', { name: 'Pallets in the warehouse' })
    await expect(palletTable.getByText(pallet.pallet_number)).toBeVisible()
    await page.getByLabel('Search pallets').fill(pallet.pallet_number)
    await expect(palletTable.getByRole('row')).toHaveCount(2) // header + the one match
  })
})

test.describe('changes made in another session', () => {
  test('appear on an open map within five seconds, without reloading', async ({ page }) => {
    const pallet = newPallet()
    const location = await technician.firstFreeLocation()

    await signIn(page, 'auditor')
    await expect(page.getByRole('heading', { name: 'Warehouse map' })).toBeVisible()

    await technician.load(pallet, location)
    await expect(cell(page, location, 'occupied')).toBeVisible({ timeout: LIVE_UPDATE_MS })

    await technician.unload(location)
    await expect(page.getByRole('img', { name: new RegExp(`^${location}, free`) })).toBeVisible({
      timeout: LIVE_UPDATE_MS,
    })
  })
})

test.describe('on a phone-sized screen', () => {
  test.use({ viewport: { width: 375, height: 760 } })

  test('the whole 5x5 floor fits without sideways scrolling', async ({ page }) => {
    await signIn(page, 'technician')

    const floor = page.getByRole('list', { name: /Warehouse floor/ })
    await expect(floor.getByRole('listitem')).toHaveCount(25)

    const scrollsSideways = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    )
    expect(scrollsSideways).toBe(false)
  })
})