/** One benefit line of a tier, e.g. "Medical Expenses" up to ₦90,000. */
export interface PersonalAccidentPlanBenefit {
  key: string
  label: string
  amount: number
}

/** A priced level of a plan. Its `code` (A, B, C…) is sent to purchase as `sub_plan`. */
export interface PersonalAccidentPlanTier {
  id: number
  code: string
  premium: number
  benefits: PersonalAccidentPlanBenefit[]
}

/** A plan as returned by GET /personal-accident/plans. */
export interface PersonalAccidentPlan {
  id: number
  name: string
  policy_code: string
  /** Oldest age the plan covers, inclusive; `null` means no limit. */
  age_limit: number | null
  /** "1" when the plan is live. */
  status: string
  tiers: PersonalAccidentPlanTier[]
}

export interface PersonalAccidentPlansResponse {
  status: string
  message: string
  data: PersonalAccidentPlan[]
}

export type PersonalAccidentGender = 'male' | 'female'
export type PersonalAccidentPaymentMethod = 'WALLET' | 'PAYSTACK'

/** Payload for POST /personal-accident/purchase. */
export interface PersonalAccidentPurchasePayload {
  first_name: string
  last_name: string
  other_names: string
  phone_number: string
  email: string
  gender: PersonalAccidentGender | ''
  date_of_birth: string
  nin: string
  contact_address: string
  state_id: number | null
  occupation: string
  identification: string
  id_number: string
  current_photograph: string
  identification_document: string
  plan: string
  /** The tier code (A, B, C…). */
  sub_plan: string
  sector: string
  channel: string
  payment_method: PersonalAccidentPaymentMethod
  transaction_reference?: string
}

/** The created policy, returned flat in `data` by the purchase endpoint. */
export interface PersonalAccidentPolicy {
  id: number
  user_id?: number
  first_name: string
  last_name: string
  other_names?: string | null
  phone_number: string
  email: string
  gender?: string | null
  date_of_birth?: string | null
  contact_address?: string | null
  occupation?: string | null
  current_photograph?: string | null
  identification?: string | null
  identification_document?: string | null
  id_number?: string | null
  plan: string
  /** Numeric string on list responses, e.g. "1000". */
  policy_amount: number | string
  payment_method?: string | null
  sector?: string | null
  channel?: string | null
  effective_cover_date?: string | null
  expiration_date?: string | null
  policy_number: string
  certificate_number?: string | null
  customer_id?: number
  state_id?: number | null
  is_paid?: number
  /** Numeric flag from the backend (0 on every issued policy so far), not a label. */
  status?: number | string | null
  is_claimed?: number
  customer?: PersonalAccidentCustomer | null
  /** Pre-formatted on list responses, e.g. "31 October 2026". */
  created_at?: string
  updated_at?: string
}

export interface PersonalAccidentPurchaseResponse {
  status: string
  message: string
  data: PersonalAccidentPolicy | null
}

/** Recent policy row on the dashboard; fields beyond the policy number are optional. */
export interface PersonalAccidentRecentPolicy {
  id: number
  policy_number: string
  first_name?: string | null
  last_name?: string | null
  plan?: string | null
  policy_amount?: number | string | null
  status?: number | string | null
  effective_cover_date?: string | null
  expiration_date?: string | null
  created_at?: string
}

export interface PersonalAccidentDashboardData {
  wallet_balance?: number
  policy_count?: number
  active_policy_count?: number
  expired_policy_count?: number
  total_premium?: number
  recent_policies?: PersonalAccidentRecentPolicy[]
}

export interface PersonalAccidentDashboardResponse {
  status: string
  message: string
  data: PersonalAccidentDashboardData
}

export interface PersonalAccidentDashboardParams {
  from_date?: string
  to_date?: string
  filter?: 'week' | 'month' | 'year'
  month?: number
  year?: number
}

export interface PersonalAccidentCustomer {
  id: number
  first_name: string
  last_name: string
  email: string
  wallet_balance?: number
}

/** GET /personal-accident/view-policy/{id} */
export interface PersonalAccidentPolicyResponse {
  status: string
  message: string
  data: PersonalAccidentPolicy | PersonalAccidentPolicy[] | null
}

export interface PersonalAccidentPoliciesParams {
  from_date?: string
  to_date?: string
}

/** GET /personal-accident/my-policies — a plain, unpaginated list. */
export interface PersonalAccidentPoliciesResponse {
  status: string
  message: string
  data: PersonalAccidentPolicy[] | null
}
