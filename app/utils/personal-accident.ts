import type { PersonalAccidentPlan, PersonalAccidentPlanBenefit, PersonalAccidentPolicy } from '~/types/personal-accident'

export type PersonalAccidentCoverStatus = 'Active' | 'Expired' | 'Upcoming'

// The API's `status` is a numeric flag (0 on every issued policy), so the label
// is derived from the cover period instead.
export function coverStatus(p: Pick<PersonalAccidentPolicy, 'effective_cover_date' | 'expiration_date'>): PersonalAccidentCoverStatus | null {
  const parse = (v?: string | null) => (v ? new Date(v.replace(' ', 'T')).getTime() : Number.NaN)
  const start = parse(p.effective_cover_date)
  const end = parse(p.expiration_date)
  if (Number.isNaN(end)) return null
  const t = Date.now()
  if (t > end) return 'Expired'
  if (!Number.isNaN(start) && t < start) return 'Upcoming'
  return 'Active'
}

export function coverStatusClass(status: PersonalAccidentCoverStatus) {
  if (status === 'Active') return 'bg-primary-50 text-primary-700'
  if (status === 'Upcoming') return 'bg-warning/15 text-warning'
  return 'bg-tertiary-50 text-tertiary-600'
}

export function insuredName(p: Pick<PersonalAccidentPolicy, 'first_name' | 'other_names' | 'last_name'>) {
  return [p.first_name, p.other_names, p.last_name].filter(Boolean).join(' ') || '—'
}

// Fuller wording for plans whose API name is short, keyed by `policy_code`: the backend renamed
// PAG to "Corporate Plans" but kept its code.
const PLAN_DESCRIPTIONS: Record<string, string> = {
  PAG: 'Group, Associations, Cooperatives, Companies Plans',
}

/** What the plan covers, e.g. "Corporate Plans" → "Group, Associations, …". Falls back to the plan name. */
export function planDescription(plan: Pick<PersonalAccidentPlan, 'name' | 'policy_code'>): string {
  return PLAN_DESCRIPTIONS[plan.policy_code?.trim().toUpperCase() ?? ''] ?? plan.name
}

/** Cheapest tier premium of a plan, for "from ₦X" labels. */
export function lowestPremium(plan: Pick<PersonalAccidentPlan, 'tiers'>): number {
  return plan.tiers.length ? Math.min(...plan.tiers.map(t => t.premium)) : 0
}

/** Each benefit once, at the highest amount any tier offers, in the order the API lists them. */
export function topBenefits(plan: Pick<PersonalAccidentPlan, 'tiers'>): PersonalAccidentPlanBenefit[] {
  const byKey = new Map<string, PersonalAccidentPlanBenefit>()
  for (const tier of plan.tiers) {
    for (const b of tier.benefits) {
      const seen = byKey.get(b.key)
      if (!seen || b.amount > seen.amount) byKey.set(b.key, b)
    }
  }
  return [...byKey.values()]
}

export function ageLimitLabel(plan: Pick<PersonalAccidentPlan, 'age_limit'>): string {
  return plan.age_limit ? `Ages up to ${plan.age_limit}` : 'No age limit'
}
