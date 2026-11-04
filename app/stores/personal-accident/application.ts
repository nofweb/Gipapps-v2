import { defineStore } from 'pinia'
import axios, { type AxiosError } from 'axios'
import type {
  PersonalAccidentGender,
  PersonalAccidentPaymentMethod,
  PersonalAccidentPlan,
  PersonalAccidentPlanTier,
  PersonalAccidentPolicy,
  PersonalAccidentPurchasePayload,
  PersonalAccidentPurchaseResponse,
} from '~/types/personal-accident'

// Sales made from this portal are by marketing staff (matches the backend's own example payload).
const CHANNEL = 'marketing staff'

// NIN is the only means of identification accepted for now.
export const PERSONAL_ACCIDENT_ID_TYPES = [{ value: 'NIN', label: 'National Identification Number (NIN)' }] as const

export const PERSONAL_ACCIDENT_STEPS = [
  { number: 1, label: 'Plan' },
  { number: 2, label: 'Details' },
  { number: 3, label: 'Identification' },
  { number: 4, label: 'Summary' },
  { number: 5, label: 'Payment' },
]

/** A file already uploaded through /upload-file. Only the URL goes to the backend. */
export interface UploadedFile {
  url: string
  name: string
  type: string
}

interface ApplicationState {
  step: number
  plan: PersonalAccidentPlan | null
  /** A tier of `plan`; it sets the premium. */
  tier: PersonalAccidentPlanTier | null
  /** Plan was picked from the dashboard: the plan step shows it alone until "Change plan". */
  planHeld: boolean

  firstName: string
  lastName: string
  otherNames: string
  email: string
  phoneNumber: string
  gender: PersonalAccidentGender | ''
  /** `YYYY-MM-DD` */
  dateOfBirth: string
  nin: string
  contactAddress: string
  stateId: number | null
  occupation: string
  sector: string

  identification: string
  idNumber: string
  identificationDocument: UploadedFile | null
  currentPhotograph: UploadedFile | null

  paymentMethod: PersonalAccidentPaymentMethod | null

  /** Whether the NIN above has been verified. */
  verified: boolean
  verifying: boolean
  verifyError: string | null

  submitting: boolean
  submitError: string | null
  /** Set once the purchase succeeds; the buy page then shows the confirmation. */
  createdPolicy: PersonalAccidentPolicy | null
}

function errorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const e = err as AxiosError<{ message?: string }>
    return e.response?.data?.message ?? e.message ?? fallback
  }
  return err instanceof Error ? err.message : fallback
}

/** NIN records carry dates as `YYYY-MM-DD…` or `DD-MM-YYYY` / `DD/MM/YYYY`; anything else is dropped. */
function toIsoDate(raw: string | null | undefined): string {
  const v = (raw ?? '').trim()
  const iso = v.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`
  const dmy = v.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/)
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`
  return ''
}

function toGender(raw: string | null | undefined): PersonalAccidentGender | '' {
  const v = (raw ?? '').trim().toLowerCase()
  if (v === 'm' || v === 'male') return 'male'
  if (v === 'f' || v === 'female') return 'female'
  return ''
}

const initialState = (): ApplicationState => ({
  step: 1,
  plan: null,
  tier: null,
  planHeld: false,

  firstName: '',
  lastName: '',
  otherNames: '',
  email: '',
  phoneNumber: '',
  gender: '',
  dateOfBirth: '',
  nin: '',
  contactAddress: '',
  stateId: null,
  occupation: '',
  sector: '',

  identification: PERSONAL_ACCIDENT_ID_TYPES[0].value,
  idNumber: '',
  identificationDocument: null,
  currentPhotograph: null,

  paymentMethod: null,

  verified: false,
  verifying: false,
  verifyError: null,

  submitting: false,
  submitError: null,
  createdPolicy: null,
})

export const usePersonalAccidentApplicationStore = defineStore('personal-accident-application', {
  state: initialState,

  getters: {
    premium(state): number {
      return state.tier?.premium ?? 0
    },
    holderName(state): string {
      return [state.firstName, state.otherNames, state.lastName].map(s => s.trim()).filter(Boolean).join(' ')
    },
  },

  actions: {
    next() {
      if (this.step < PERSONAL_ACCIDENT_STEPS.length) this.step++
    },
    prev() {
      if (this.step > 1) this.step--
    },
    goTo(step: number) {
      if (step >= 1 && step <= PERSONAL_ACCIDENT_STEPS.length) this.step = step
    },
    reset() {
      this.$patch(initialState())
    },

    /** A different plan clears the tier, since tiers belong to their plan. */
    setPlan(plan: PersonalAccidentPlan) {
      if (this.plan?.id !== plan.id) this.tier = null
      this.plan = plan
    },

    setTier(tier: PersonalAccidentPlanTier) {
      this.tier = tier
    },

    /** Starts a fresh application with this plan held, for the dashboard's plan buttons. */
    holdPlan(plan: PersonalAccidentPlan) {
      this.reset()
      this.setPlan(plan)
      this.planHeld = true
    },

    clearVerification() {
      this.verified = false
      this.verifyError = null
    },

    /**
     * Same NIN lookup as Homeshield. Fills only fields the record actually has, so a
     * sparse record never blanks what's been typed.
     */
    async verifyNin(nin: string) {
      this.verifying = true
      this.verifyError = null
      try {
        const api = useApi()
        const { data } = await api.post<{
          data?: {
            first_name?: string | null
            last_name?: string | null
            middle_name?: string | null
            phone_number?: string | null
            date_of_birth?: string | null
            gender?: string | null
            address?: string | null
          }
        }>('/home-shield/verify-nin', { nin, holder_type: 'individual' }, { skipErrorToast: true })

        const v = data.data ?? {}
        if (v.first_name?.trim()) this.firstName = v.first_name.trim()
        if (v.last_name?.trim()) this.lastName = v.last_name.trim()
        if (v.middle_name?.trim()) this.otherNames = v.middle_name.trim()
        const phone = (v.phone_number ?? '').replace(/\D/g, '')
        if (/^0\d{10}$/.test(phone)) this.phoneNumber = phone
        if (v.address?.trim()) this.contactAddress = v.address.trim()
        const dob = toIsoDate(v.date_of_birth)
        if (dob) this.dateOfBirth = dob
        const gender = toGender(v.gender)
        if (gender) this.gender = gender

        this.nin = nin
        // The NIN doubles as the ID number while NIN is the only ID type.
        if (this.identification === 'NIN') this.idNumber = nin
        this.verified = true
        return v
      }
      catch (err: unknown) {
        this.verifyError = errorMessage(err, 'NIN verification failed')
        this.verified = false
        throw err
      }
      finally {
        this.verifying = false
      }
    },

    buildPayload(transactionReference?: string): PersonalAccidentPurchasePayload {
      const payload: PersonalAccidentPurchasePayload = {
        first_name: this.firstName.trim(),
        last_name: this.lastName.trim(),
        other_names: this.otherNames.trim(),
        phone_number: this.phoneNumber.trim(),
        email: this.email.trim(),
        gender: this.gender,
        date_of_birth: this.dateOfBirth,
        nin: this.nin.trim(),
        contact_address: this.contactAddress.trim(),
        state_id: this.stateId,
        occupation: this.occupation.trim(),
        identification: this.identification,
        id_number: this.idNumber.trim(),
        current_photograph: this.currentPhotograph?.url ?? '',
        identification_document: this.identificationDocument?.url ?? '',
        plan: this.plan?.name ?? '',
        sub_plan: this.tier?.code ?? '',
        sector: this.sector,
        channel: CHANNEL,
        payment_method: this.paymentMethod ?? 'WALLET',
      }
      if (transactionReference) payload.transaction_reference = transactionReference
      return payload
    },

    async purchase(transactionReference?: string) {
      this.submitting = true
      this.submitError = null
      try {
        const api = useApi()
        const { data } = await api.post<PersonalAccidentPurchaseResponse>(
          '/personal-accident/purchase',
          this.buildPayload(transactionReference),
          // The payment step shows its own error inline and as a toast.
          { skipErrorToast: true },
        )
        this.createdPolicy = data.data ?? null
        return this.createdPolicy
      }
      catch (err: unknown) {
        this.submitError = errorMessage(err, 'Unable to complete purchase')
        throw err
      }
      finally {
        this.submitting = false
      }
    },
  },

  persist: {
    pick: [
      'step',
      'plan',
      'tier',
      'planHeld',
      'firstName',
      'lastName',
      'otherNames',
      'email',
      'phoneNumber',
      'gender',
      'dateOfBirth',
      'nin',
      'contactAddress',
      'stateId',
      'occupation',
      'sector',
      'identification',
      'idNumber',
      'identificationDocument',
      'currentPhotograph',
      'paymentMethod',
      'verified',
      'createdPolicy',
    ],
  },
})
