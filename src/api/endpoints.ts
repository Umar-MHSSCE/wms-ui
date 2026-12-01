import { request } from './client'
import type {
  CreateUserRequest,
  CurrentUser,
  Dashboard,
  LoadPalletRequest,
  ManagedUser,
  Pallet,
  Shuttle,
  TokenPair,
  UnloadResponse,
  UpdateUserRequest,
  WarehouseLocation,
} from './types'

/** One typed function per backend route. Components never build URLs. */
export const api = {
  login: (username: string, password: string) =>
    request<TokenPair>('/api/auth/login/', {
      method: 'POST',
      body: { username, password },
      auth: false,
    }),

  me: () => request<CurrentUser>('/api/me/'),

  locations: (signal?: AbortSignal) =>
    request<WarehouseLocation[]>('/api/locations/', { signal }),

  loadPallet: (payload: LoadPalletRequest) =>
    request<Pallet>('/api/pallets/load/', { method: 'POST', body: payload }),

  unloadLocation: (code: string) =>
    request<UnloadResponse>(`/api/locations/${encodeURIComponent(code)}/unload/`, {
      method: 'POST',
    }),

  shuttle: (signal?: AbortSignal) => request<Shuttle>('/api/shuttle/', { signal }),

  dashboard: (signal?: AbortSignal) => request<Dashboard>('/api/dashboard/', { signal }),

  users: {
    list: () => request<ManagedUser[]>('/api/users/'),
    create: (payload: CreateUserRequest) =>
      request<ManagedUser>('/api/users/', { method: 'POST', body: payload }),
    update: (id: number, payload: UpdateUserRequest) =>
      request<ManagedUser>(`/api/users/${id}/`, { method: 'PATCH', body: payload }),
    remove: (id: number) => request<void>(`/api/users/${id}/`, { method: 'DELETE' }),
  },
}