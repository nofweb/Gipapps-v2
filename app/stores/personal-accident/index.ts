import { defineStore } from 'pinia'
import axios from 'axios'
import type {
  PersonalAccidentPlan,
  PersonalAccidentPlansResponse,
  PersonalAccidentDashboardData,
  PersonalAccidentDashboardResponse,
  PersonalAccidentDashboardParams,
  PersonalAccidentPolicy,
  PersonalAccidentPoliciesParams,
  PersonalAccidentPoliciesResponse,
  PersonalAccidentPolicyResponse,
} from '~/types/personal-accident'
import { lowestPremium } from '~/utils/personal-accident'

// The backend marks a live plan with the string "1".
const ACTIVE_STATUS = '1'

interface PersonalAccidentState {
  plans: PersonalAccidentPlan[]
  plansLoaded: boolean
  plansLoading: boolean
  plansError: string | null

  certificateLoading: boolean

  dashboard: PersonalAccidentDashboardData | null
  dashboardLoading: boolean
  dashboardError: string | null

  policies: PersonalAccidentPolicy[]
  policiesLoading: boolean
  policiesError: string | null
  policiesLoaded: boolean

  policyById: Record<number, PersonalAccidentPolicy>
  policyDetailLoading: boolean
  policyDetailError: string | null
}

export const usePersonalAccidentStore = defineStore('personal-accident', {
  state: (): PersonalAccidentState => ({
    plans: [],
    plansLoaded: false,
    plansLoading: false,
    plansError: null,

    certificateLoading: false,

    dashboard: null,
    dashboardLoading: false,
    dashboardError: null,

    policies: [],
    policiesLoading: false,
    policiesError: null,
    policiesLoaded: false,

    policyById: {},
    policyDetailLoading: false,
    policyDetailError: null,
  }),

  getters: {
    lowestPremium(state): number | null {
      return state.plans.length ? Math.min(...state.plans.map(lowestPremium)) : null
    },
  },

  actions: {
    /** Loads the live plans once; pass `force` to refetch (e.g. a Retry button). */
    async fetchPlans(force = false) {
      if ((this.plansLoaded && !force) || this.plansLoading) return this.plans
      this.plansLoading = true
      this.plansError = null
      try {
        const api = useApi()
        const { data } = await api.get<PersonalAccidentPlansResponse>('/personal-accident/plans', {
          skipErrorToast: true,
        })
        this.plans = (data?.data ?? [])
          .filter(p => String(p.status) === ACTIVE_STATUS)
          .map(p => ({
            ...p,
            age_limit: p.age_limit == null ? null : Number(p.age_limit),
            tiers: (p.tiers ?? []).map(t => ({
              ...t,
              premium: Number(t.premium),
              benefits: (t.benefits ?? []).map(b => ({ ...b, amount: Number(b.amount) })),
            })),
          }))
          // A plan without tiers has no price, so it can't be bought.
          .filter(p => p.tiers.length > 0)
        this.plansLoaded = true
        return this.plans
      }
      catch (err: unknown) {
        this.plansError = axios.isAxiosError(err)
          ? (err.response?.data as { message?: string } | undefined)?.message ?? err.message
          : 'Unable to load plans'
        throw err
      }
      finally {
        this.plansLoading = false
      }
    },

    /** GET /personal-accident/customer-dashboard — counts, premium and recent policies. */
    async fetchDashboard(params: PersonalAccidentDashboardParams = {}) {
      this.dashboardLoading = true
      this.dashboardError = null
      try {
        const api = useApi()
        const cleaned: Record<string, string | number> = {}
        for (const [k, v] of Object.entries(params)) {
          if (v !== undefined && v !== null && v !== '') cleaned[k] = v as string | number
        }
        const { data } = await api.get<PersonalAccidentDashboardResponse>('/personal-accident/customer-dashboard', {
          params: cleaned,
          skipErrorToast: true,
        })
        this.dashboard = data?.data ?? null
        return this.dashboard
      }
      catch (err: unknown) {
        this.dashboardError = axios.isAxiosError(err)
          ? (err.response?.data as { message?: string } | undefined)?.message ?? err.message
          : 'Unable to load dashboard'
        throw err
      }
      finally {
        this.dashboardLoading = false
      }
    },

    /** GET /personal-accident/my-policies?from_date=…&to_date=… */
    async fetchPolicies(params: PersonalAccidentPoliciesParams = {}) {
      this.policiesLoading = true
      this.policiesError = null
      try {
        const api = useApi()
        const cleaned: Record<string, string | number> = {}
        for (const [k, v] of Object.entries(params)) {
          if (v !== undefined && v !== null && v !== '') cleaned[k] = v as string | number
        }
        const { data } = await api.get<PersonalAccidentPoliciesResponse>('/personal-accident/my-policies', {
          params: cleaned,
          skipErrorToast: true,
        })
        this.policies = data?.data ?? []
        this.policiesLoaded = true
        return this.policies
      }
      catch (err: unknown) {
        this.policiesError = axios.isAxiosError(err)
          ? (err.response?.data as { message?: string } | undefined)?.message ?? err.message
          : 'Unable to load policies'
        throw err
      }
      finally {
        this.policiesLoading = false
      }
    },

    /** GET /personal-accident/view-policy/{id} */
    async fetchPolicy(id: number | string) {
      this.policyDetailLoading = true
      this.policyDetailError = null
      try {
        const api = useApi()
        const { data } = await api.get<PersonalAccidentPolicyResponse>(`/personal-accident/view-policy/${id}`, {
          skipErrorToast: true,
        })
        // Tolerate the policy coming back wrapped in a one-item list.
        const policy = Array.isArray(data?.data) ? data.data[0] : data?.data
        if (!policy) throw new Error('Policy not found')
        this.policyById[policy.id] = policy
        return policy
      }
      catch (err: unknown) {
        this.policyDetailError = axios.isAxiosError(err)
          ? (err.response?.data as { message?: string } | undefined)?.message ?? err.message
          : err instanceof Error ? err.message : 'Unable to load policy'
        throw err
      }
      finally {
        this.policyDetailLoading = false
      }
    },

    /**
     * GET /personal-accident/print-certificate?policy_number=… — returns the PDF.
     * With `responseType: 'blob'`, an error body arrives as a Blob too, so its
     * message is read out here; 5xx messages are server internals and replaced.
     */
    async fetchCertificateBlob(policyNumber: string): Promise<Blob> {
      const api = useApi()
      try {
        const { data } = await api.get<Blob>('/personal-accident/print-certificate', {
          params: { policy_number: policyNumber },
          responseType: 'blob',
          skipErrorToast: true,
        })
        if (data.type.includes('json')) {
          const body = JSON.parse(await data.text()) as { message?: string }
          throw new Error(body.message || 'Could not load the certificate.')
        }
        return data.type && data.type !== 'application/octet-stream' ? data : new Blob([data], { type: 'application/pdf' })
      }
      catch (err: unknown) {
        if (!axios.isAxiosError(err)) throw err
        if ((err.response?.status ?? 0) >= 500) {
          throw new Error('The certificate could not be generated right now. Please try again later.')
        }
        const body = err.response?.data
        if (body instanceof Blob && body.type.includes('json')) {
          const parsed = JSON.parse(await body.text()) as { message?: string }
          if (parsed.message) throw new Error(parsed.message)
        }
        throw err
      }
    },

    async downloadCertificate(policyNumber: string) {
      this.certificateLoading = true
      try {
        const blob = await this.fetchCertificateBlob(policyNumber)
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        // Policy numbers contain slashes (GIP/PAL/…), which aren't valid in filenames.
        a.download = `${policyNumber.replace(/[\\/]+/g, '-')}.pdf`
        a.rel = 'noopener'
        document.body.appendChild(a)
        a.click()
        a.remove()
        setTimeout(() => URL.revokeObjectURL(url), 5_000)
      }
      finally {
        this.certificateLoading = false
      }
    },
  },
})
