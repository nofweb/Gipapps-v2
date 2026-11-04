import { defineStore } from 'pinia'
import axios, { type AxiosError } from 'axios'

export interface StateOption {
  id: number
  name: string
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
  }),

  getters: {
    stateName: state => (id: number | null) => state.states.find(s => s.id === id)?.name ?? '',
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
  },
})
