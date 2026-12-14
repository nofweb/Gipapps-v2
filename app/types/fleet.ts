/** Fleet product key used in the fleet endpoints (e.g. /motor/fleet/template/ezdrive). */
export type FleetProduct = 'ezdrive'

export type FleetMatchStatus = 'matched' | 'suggested' | 'unmatched' | string

export interface FleetUploadResult {
  fleet_batch_id: string
  product: FleetProduct | string
  record_count: number
  status: string
}

export interface FleetUploadResponse {
  status?: string
  message?: string
  data: FleetUploadResult
}

/** Row in GET /motor/fleet/batches/{product}. */
export interface FleetBatch {
  fleet_batch_id: string
  product?: string
  status: string
  record_count?: number
  total_records?: number
  created_at?: string | null
  updated_at?: string | null
  [key: string]: unknown
}

export interface FleetBatchListResponse {
  status?: string
  message?: string
  data?:
    | FleetBatch[]
    | { data: FleetBatch[]; current_page?: number; last_page?: number; total?: number }
}

export interface FleetBatchSummary {
  total_records: number
  eligible: number
  pending_documents: number
  nin_pending: number
  nin_failed: number
  data_errors: number
  duplicates: number
  generation_failed: number
  generated: number
}

export interface FleetDocument {
  id?: string | number
  name?: string
  file_name?: string
  type?: string
  document_type?: string
  url?: string
  file_url?: string
  [key: string]: unknown
}

export interface FleetRecord {
  record_id: string
  row_number: number
  owner_name: string | null
  vehicle_make: string | null
  vehicle_make_id: number | null
  vehicle_make_match_status: FleetMatchStatus | null
  vehicle_make_suggestion: string | null
  vehicle_model: string | null
  vehicle_model_id: number | null
  vehicle_model_match_status: FleetMatchStatus | null
  vehicle_model_suggestion: string | null
  registration_number: string | null
  chasis_number: string | null
  status: string
  document_status: string
  nin_status: string
  errors: (string | Record<string, unknown>)[]
  generation_error: string | null
  documents: FleetDocument[]
}

export interface FleetBatchDetail {
  fleet_batch_id: string
  product: string
  status: string
  summary: FleetBatchSummary
  records: {
    current_page: number
    data: FleetRecord[]
    last_page: number
    per_page: number
    total: number
    from?: number | null
    to?: number | null
  }
}

/** Body of PUT /motor/fleet/batches/{batch}/records/{record}, wrapped in `data`. */
export interface FleetRecordUpdate {
  owner_name: string
  vehicle_make: string
  vehicle_make_id: number | null
  vehicle_make_match_status: FleetMatchStatus
  vehicle_model: string
  vehicle_model_id: number | null
  vehicle_model_match_status: FleetMatchStatus
  registration_number: string
  chasis_number: string
  document_status: string
  documents: FleetDocument[]
}
