export type StaffRole = 'broker_admin' | 'supervisor' | 'sales' | 'accounts'

export const STAFF_ROLES: { value: StaffRole; label: string }[] = [
  { value: 'broker_admin', label: 'Broker admin' },
  { value: 'supervisor', label: 'Supervisor' },
  { value: 'sales', label: 'Sales' },
  { value: 'accounts', label: 'Accounts' },
]

export interface StaffUser {
  id: number
  first_name: string | null
  last_name: string | null
  email: string | null
  phone_number: string | null
  role: StaffRole | string | null
  status?: string | null
  created_at?: string | null
  [key: string]: unknown
}

export interface StaffPayload {
  first_name: string
  last_name: string
  email: string
  phone_number: string
  role: StaffRole
}

/** List response: tolerates either a Laravel paginator or a plain array under `data`. */
export interface StaffListResponse {
  status?: string
  message?: string
  data:
    | StaffUser[]
    | {
      data: StaffUser[]
      current_page?: number
      last_page?: number
      total?: number
    }
}

export interface StaffUserResponse {
  status?: string
  message?: string
  data?: StaffUser
}
