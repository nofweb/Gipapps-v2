import type { PersonalAccidentPolicy } from '~/types/personal-accident'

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
