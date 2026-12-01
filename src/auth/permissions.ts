import type { Role } from '../api/types'

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Admin',
  auditor: 'Auditor',
  technician: 'Technician',
}

// These mirror the API's permission classes (wms-api/warehouse/permissions.py).
// They only decide what the UI shows. The API enforces every rule itself,
// so hiding a button here is a convenience, never the security boundary.
export const canOperateStock = (role: Role): boolean =>
  role === 'admin' || role === 'technician'

export const canViewDashboard = (role: Role): boolean =>
  role === 'admin' || role === 'auditor'

export const canManageUsers = (role: Role): boolean => role === 'admin'