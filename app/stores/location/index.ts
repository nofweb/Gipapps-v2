import { defineStore } from 'pinia'
import axios, { type AxiosError } from 'axios'

export interface StateOption {
  id: number
  name: string
}

export interface LocalGovernmentOption {
  id: number
  name: string
  state_id: number
}

interface ApiEnvelope<T> {
  status?: string
  message?: string
  data?: T
}

interface LocationState {
  states: StateOption[]
  statesLoading: boolean
  statesError: string | null

  /** LGAs keyed by state ID, filled on demand from `GET /state/{id}`. */
  lgasByState: Record<number, LocalGovernmentOption[]>
  lgasLoading: boolean
  lgasError: string | null
}

function errorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const e = err as AxiosError<{ message?: string }>
    return e.response?.data?.message ?? e.message ?? fallback
  }
  return err instanceof Error ? err.message : fallback
}

export const useLocationStore = defineStore('location', {
  state: (): LocationState => ({
    states: [],
    statesLoading: false,
    statesError: null,

    lgasByState: {},
    lgasLoading: false,
    lgasError: null,
  }),

  getters: {
    stateName: state => (id: number | null) => state.states.find(s => s.id === id)?.name ?? '',
    lgaName: state => (stateId: number | null, lgaId: number | null) =>
      (stateId ? state.lgasByState[stateId] : undefined)?.find(l => l.id === lgaId)?.name ?? '',
  },

  actions: {
    async fetchStates() {
      if (this.states.length > 0) return this.states
      this.statesLoading = true
      this.statesError = null
      try {
        const api = useApi()
        // This endpoint also nests each state's LGAs; only the state itself is kept here.
        const { data } = await api.get<ApiEnvelope<StateOption[]>>('/state/all/info', { skipErrorToast: true })
        this.states = (data?.data ?? []).map(({ id, name }) => ({ id, name }))
        return this.states
      }
      catch (err: unknown) {
        this.statesError = errorMessage(err, 'Failed to load states')
        throw err
      }
      finally {
        this.statesLoading = false
      }
    },

    async fetchLgas(stateId: number) {
      if (this.lgasByState[stateId]) return this.lgasByState[stateId]
      this.lgasLoading = true
      this.lgasError = null
      try {
        const api = useApi()
        const { data } = await api.get<ApiEnvelope<LocalGovernmentOption[]>>(`/state/${stateId}`, { skipErrorToast: true })
        this.lgasByState[stateId] = data?.data ?? []
        return this.lgasByState[stateId]
      }
      catch (err: unknown) {
        this.lgasError = errorMessage(err, 'Failed to load local governments')
        throw err
      }
      finally {
        this.lgasLoading = false
      }
    },
  },
})
