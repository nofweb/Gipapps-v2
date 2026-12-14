import type { FleetProduct } from '~/types/fleet'

export const FLEET_PRODUCT: FleetProduct = 'ezdrive'

/** "not_uploaded" → "Not uploaded" */
export function humanize(value: string | null | undefined): string {
  if (!value) return '—'
  const s = value.replace(/[_-]+/g, ' ').trim()
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** Pill colours for batch / record / document / NIN statuses. */
export function fleetStatusClass(status: string | null | undefined): string {
  const s = (status ?? '').toLowerCase()
  if (['generated', 'eligible', 'verified', 'uploaded', 'matched', 'completed', 'success', 'passed'].includes(s))
    return 'bg-primary-50 text-primary-700'
  if (['pending', 'processing', 'generating', 'not_uploaded', 'suggested', 'pending_documents', 'nin_pending'].includes(s))
    return 'bg-warning/15 text-warning'
  if (['failed', 'error', 'data_error', 'duplicate', 'unmatched', 'nin_failed', 'generation_failed', 'rejected'].includes(s))
    return 'bg-tertiary-50 text-tertiary-600'
  return 'bg-secondary-100 text-secondary-700'
}

/** Read a filename from a Content-Disposition header, if any. */
export function filenameFromDisposition(header: string | undefined | null): string | null {
  if (!header) return null
  const star = /filename\*=(?:UTF-8'')?([^;]+)/i.exec(header)
  if (star?.[1]) return decodeURIComponent(star[1].trim().replace(/^"|"$/g, ''))
  const plain = /filename="?([^";]+)"?/i.exec(header)
  return plain?.[1]?.trim() ?? null
}

export function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
