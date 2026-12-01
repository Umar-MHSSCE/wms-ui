import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { apiSession, escapeRegExp, LIVE_UPDATE_MS, newPallet, signIn } from './support'
import type { ApiSession, NewPallet } from './support'

let api: ApiSession

test.beforeAll(async () => {
  api = await apiSession('technician')
  await api.cleanup() // leftovers from an earlier interrupted run
})

test.afterEach(async () => {
  await api.cleanup() // every test leaves the warehouse as it found it
})

test.afterAll(async () => {
  await api.dispose()
})

const occupiedCell = (page: Page, code: string, pallet: NewPallet) =>
  page.getByRole('button', {
    name: new RegExp(`^${code}, occupied, pallet ${escapeRegExp(pallet.pallet_number)}`),
  })

const freeCell = (page: Page, code: string) => page.getByRole('button', { name: new RegExp(`^${code}, free`) })

async function fillLoadForm(page: Page, pallet: NewPallet, location: string, overrides: Partial<Record<'quantity', string>> = {}) {
  const dialog = page.getByRole('dialog', { name: 'Load pallet' })
  await dialog.getByLabel('Pallet number').fill(pallet.pallet_number)
  await dialog.getByLabel('Barcode').fill(pallet.barcode)
  await dialog.getByLabel('Product name').fill(pallet.product_name)
  await dialog.getByLabel('Quantity').fill(overrides.quantity ?? String(pallet.quantity))
  await dialog.getByLabel('Destination location').selectOption(location)
  return dialog
}

test.describe('technician loads and unloads pallets', () => {
  test('loading a pallet shows it on the map with its details and stores it', async ({ page }) => {
    const pallet = newPallet()
    const location = await api.firstFreeLocation()

    await signIn(page, 'technician')
    await page.getByRole('button', { name: 'Load pallet' }).click()
    const dialog = await fillLoadForm(page, pallet, location)
    await dialog.getByRole('button', { name: 'Load pallet' }).click()

    // Success is communicated, the dialog closes, the map shows the new state.
    await expect(page.getByRole('alert').filter({ hasText: `Pallet ${pallet.pallet_number} loaded to ${location}.` })).toBeVisible()
    await expect(dialog).toBeHidden()
    await expect(occupiedCell(page, location, pallet)).toBeVisible()
    await expect(page.getByRole('heading', { name: `Pallet ${pallet.pallet_number}` })).toBeVisible()
    await expect(page.getByText(pallet.barcode)).toBeVisible()
    await expect(page.getByText(pallet.product_name)).toBeVisible()

    // And it is really in the database, not just on screen.
    const stored = (await api.locations()).find((l) => l.code === location)
    expect(stored?.occupied).toBe(true)
    expect(stored?.pallet?.pallet_number).toBe(pallet.pallet_number)
  })

  test('unloading a pallet frees the location and removes it from stock', async ({ page }) => {
    const pallet = newPallet()
    const location = await api.firstFreeLocation()
    await api.load(pallet, location)

    await signIn(page, 'technician')
    await occupiedCell(page, location, pallet).click()
    await page.getByRole('button', { name: 'Unload pallet' }).click()
    await page.getByRole('dialog', { name: /Unload pallet/ }).getByRole('button', { name: 'Unload pallet' }).click()

    await expect(page.getByRole('alert').filter({ hasText: `Pallet ${pallet.pallet_number} returned to A1` })).toBeVisible()
    await expect(freeCell(page, location)).toBeVisible()

    const stored = (await api.locations()).find((l) => l.code === location)
    expect(stored?.occupied).toBe(false)
  })

  test('a duplicate barcode is rejected next to the field and nothing is stored', async ({ page }) => {
    const existing = newPallet()
    const firstLocation = await api.firstFreeLocation()
    await api.load(existing, firstLocation)
    const secondLocation = await api.firstFreeLocation()

    await signIn(page, 'technician')
    await page.getByRole('button', { name: 'Load pallet' }).click()
    const attempt = { ...newPallet(), barcode: existing.barcode }
    const dialog = await fillLoadForm(page, attempt, secondLocation)
    await dialog.getByRole('button', { name: 'Load pallet' }).click()

    await expect(dialog.getByText('Barcode already in warehouse')).toBeVisible()
    await expect(dialog).toBeVisible() // the form keeps what was typed so it can be fixed

    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(freeCell(page, secondLocation)).toBeVisible()
  })

  test('an invalid quantity is caught in the form before anything is sent', async ({ page }) => {
    const pallet = newPallet()
    const location = await api.firstFreeLocation()

    await signIn(page, 'technician')
    await page.getByRole('button', { name: 'Load pallet' }).click()
    const dialog = await fillLoadForm(page, pallet, location, { quantity: '0' })
    await dialog.getByRole('button', { name: 'Load pallet' }).click()

    await expect(dialog.getByText('Quantity must be between 1 and 100,000.')).toBeVisible()
    expect((await api.locations()).find((l) => l.code === location)?.occupied).toBe(false)
  })

  test('if someone else fills the chosen slot while the dialog is open, the form says so', async ({ page }) => {
    const location = await api.firstFreeLocation()

    await signIn(page, 'technician')
    await page.getByRole('button', { name: 'Load pallet' }).click()
    const dialog = page.getByRole('dialog', { name: 'Load pallet' })
    await dialog.getByLabel('Destination location').selectOption(location)

    await api.load(newPallet(), location) // the "other session"

    await expect(dialog.getByText('That location was just taken. Choose another.')).toBeVisible({
      timeout: LIVE_UPDATE_MS + 1000,
    })
  })
})