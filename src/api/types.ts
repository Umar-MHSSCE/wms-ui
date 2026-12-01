// Shapes returned by the Django API (see wms-api/warehouse/serializers.py).

export const ROLES = ['admin', 'auditor', 'technician'] as const
export type Role = (typeof ROLES)[number]

export interface TokenPair {
  access: string
  refresh: string
}

export interface CurrentUser {
  id: number
  username: string
  role: Role
}

/** A row in the admin user list. Removed users stay listed with is_active=false. */
export interface ManagedUser {
  id: number
  username: string
  role: Role
  is_active: boolean
}

export interface Pallet {
  pallet_number: string
  barcode: string
  product_name: string
  quantity: number
  location: string // location code, e.g. "B2"
  loaded_at: string // ISO timestamp
  loaded_by: string | null // username
}

export interface WarehouseLocation {
  code: string
  is_transfer_point: boolean
  occupied: boolean
  pallet: Pallet | null
}

export interface Shuttle {
  identifier: string
  status: string
  battery_percent: number
}

export interface OccupancyPoint {
  date: string // YYYY-MM-DD
  occupied: number
  free: number
}

export interface Dashboard {
  current: { occupied: number; free: number; total_storage: number }
  total_units: number
  history: OccupancyPoint[]
  pallets: Pallet[]
}

export interface LoadPalletRequest {
  pallet_number: string
  barcode: string
  product_name: string
  quantity: number
  location: string
}

export interface UnloadResponse {
  detail: string
  pallet: Pallet
}

export interface CreateUserRequest {
  username: string
  password: string
  role: Exclude<Role, 'admin'>
}

export interface UpdateUserRequest {
  role?: Exclude<Role, 'admin'>
  password?: string
}