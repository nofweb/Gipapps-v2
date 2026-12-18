import type { FleetProduct, FleetBatch, FleetDocument, FleetRecord, FleetRecordDetail, FleetDocumentType } from '~/types/fleet'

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
  if (['generated', 'eligible', 'verified', 'uploaded', 'matched', 'completed', 'success', 'passed', 'accepted', 'approved'].includes(s))
    return 'bg-primary-50 text-primary-700'
  if (['pending', 'processing', 'generating', 'not_uploaded', 'uploaded_pending_review', 'pending_review', 'suggested', 'pending_documents', 'nin_pending'].includes(s))
    return 'bg-warning/15 text-warning'
  if (['failed', 'error', 'data_error', 'duplicate', 'unmatched', 'nin_failed', 'generation_failed', 'rejected', 'declined'].includes(s))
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

/**
 * The batch_uuid passed to GET /motor/fleet/batches/{batch_uuid} to open a batch.
 * (The batch content calls the same value `fleet_batch_id`.)
 */
export function batchIdOf(b: FleetBatch): string | null {
  const id = b.batch_uuid ?? b.fleet_batch_id
  if (id != null && id !== '') return String(id)
  if (import.meta.dev) console.warn('[fleet] batch row has no id field; keys:', Object.keys(b))
  return null
}

/** A record error may be a string or an object; return readable text. */
export function fleetErrorText(e: string | Record<string, unknown>): string {
  if (typeof e === 'string') return e
  if (typeof e.message === 'string') return e.message
  return Object.values(e).map(String).join(' ')
}

export function fleetDocName(d: FleetDocument, i: number): string {
  const type = d.document_type ?? d.type
  return d.original_filename ?? d.name ?? d.file_name ?? (type ? humanize(type) : `Document ${i + 1}`)
}

export function fleetDocUrl(d: FleetDocument): string | undefined {
  return d.file_url ?? d.url
}

/** Flatten a single-record response into the shape the edit dialog uses. */
export function fleetRecordFromDetail(d: FleetRecordDetail): FleetRecord {
  return {
    record_id: d.record_id,
    row_number: d.row_number,
    holder_type: d.data?.holder_type ?? null,
    owner_name: d.owner_name,
    vehicle_make: d.data?.vehicle_make ?? null,
    vehicle_make_id: d.data?.vehicle_make_id ?? null,
    vehicle_make_match_status: d.data?.vehicle_make_match_status ?? null,
    vehicle_make_suggestion: d.data?.vehicle_make_suggestion ?? null,
    vehicle_model: d.data?.vehicle_model ?? null,
    vehicle_model_id: d.data?.vehicle_model_id ?? null,
    vehicle_model_match_status: d.data?.vehicle_model_match_status ?? null,
    vehicle_model_suggestion: d.data?.vehicle_model_suggestion ?? null,
    registration_number: d.data?.registration_number ?? null,
    chasis_number: d.data?.chasis_number ?? null,
    status: d.status,
    document_status: d.document_status,
    nin_status: d.nin_status,
    errors: d.errors ?? [],
    generation_error: d.generation_error,
    documents: d.documents ?? [],
  }
}

/** Individuals upload an NIN document; corporates upload a CAC document. */
export function documentTypeForHolder(holderType: string | null | undefined): FleetDocumentType | null {
  const h = (holderType ?? '').toLowerCase()
  if (h === 'individual') return 'nin'
  if (h === 'corporate') return 'cac'
  return null
}
