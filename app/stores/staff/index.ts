import { defineStore } from 'pinia'
import axios, { type AxiosError } from 'axios'
import type {
  StaffUser,
  StaffPayload,
  StaffListResponse,
  StaffUserResponse,
} from '~/types/staff'

interface StaffState {
  users: StaffUser[]
  page: number
  lastPage: number
  total: number
  loading: boolean
  error: string | null

  saving: boolean
  resettingId: number | null
}

function errorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const e = err as AxiosError<{ message?: string }>
    return e.response?.data?.message ?? e.message ?? fallback
  }
  if (err instanceof Error) return err.message
  return fallback
}

export const useStaffStore = defineStore('staff', {
  state: (): StaffState => ({
    users: [],
    page: 1,
    lastPage: 1,
    total: 0,
    loading: false,
    error: null,

    saving: false,
    resettingId: null,
  }),

  actions: {
    async fetchUsers(page = 1) {
      this.loading = true
      this.error = null
      try {
        const api = useApi()
        const { data } = await api.get<StaffListResponse>('/customer/users', {
          params: { page },
          skipErrorToast: true,
        })
        const payload = data.data
        if (Array.isArray(payload)) {
          this.users = payload
          this.page = 1
          this.lastPage = 1
          this.total = payload.length
        }
        else {
          this.users = payload?.data ?? []
          this.page = payload?.current_page ?? page
          this.lastPage = payload?.last_page ?? 1
          this.total = payload?.total ?? this.users.length
        }
        return this.users
      }
      catch (err: unknown) {
        this.error = errorMessage(err, 'Unable to load staff')
        throw err
      }
      finally {
        this.loading = false
      }
    },

    async createUser(payload: StaffPayload) {
      this.saving = true
      try {
        const api = useApi()
        const { data } = await api.post<StaffUserResponse>('/customer/users', payload)
        await this.fetchUsers(this.page).catch(() => {})
        return data
      }
      finally {
        this.saving = false
      }
    },

    async updateUser(id: number, payload: StaffPayload) {
      this.saving = true
      try {
        const api = useApi()
        const { data } = await api.put<StaffUserResponse>(`/customer/users/${id}`, payload)
        await this.fetchUsers(this.page).catch(() => {})
        return data
      }
      finally {
        this.saving = false
      }
    },

    async resetPassword(id: number) {
      this.resettingId = id
      try {
        const api = useApi()
        const { data } = await api.post(`/customer/auth/users/${id}/reset-password`)
        return data
      }
      finally {
        this.resettingId = null
      }
    },
  },
})
