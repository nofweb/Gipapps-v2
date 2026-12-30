/** Fleet product key used in the fleet endpoints (e.g. /motor/fleet/template/ezdrive). */
export type FleetProduct = 'ezdrive'

/** document_type for a record upload: NIN for individuals, CAC for corporates. */
export type FleetDocumentType = 'nin' | 'cac'

export type FleetMatchStatus = 'matched' | 'suggested' | 'unmatched' | string

export interface FleetUploadResult {
  fleet_batch_id: string
  batch_uuid?: string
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
  /** Used to open the batch: GET /motor/fleet/batches/{batch_uuid}. */
  fleet_batch_id?: string
  batch_uuid?: string
  id?: string | number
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
  type?: string
  original_filename?: string
  mime_type?: string
  status?: string
  expires_at?: string | null
  review_note?: string | null
  name?: string
  file_name?: string
  document_type?: string
  url?: string
  file_url?: string
  [key: string]: unknown
}

export interface FleetRecord {
  record_id: string
  row_number: number
  /** Only present when built from the single-record response. */
  holder_type?: string | null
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
  batch_uuid?: string
  product: string
  status: string
  summary: FleetBatchSummary
  /** Present once a credit note has been uploaded for the batch. */
  credit_note?: FleetCreditNote | null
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
/** Body of PUT /motor/fleet/batches/{fleet_batch_id}/records/{record_id}, sent as `{ data: FleetRecordUpdate }`. */
export interface FleetRecordUpdate {
  holder_type: string
  id_number: string
  identification: string
  owner_name: string
  phone_number: string
  email: string
  contact_address: string
  vehicle_make: string
  vehicle_model: string
  registration_number: string
  chasis_number: string
  engine_number: string
  vehicle_color: string
  year_of_make: string
  vehicle_type: string
  variance: string
  car_value: number
  premium_type: string
  policy_type: string
  sector: string
}

/** The uploaded row's full data, as returned by the single-record endpoint. */
export interface FleetRecordData {
  holder_type?: string | null
  first_name?: string | null
  surname?: string | null
  company_name?: string | null
  email?: string | null
  phone_number?: string | null
  contact_address?: string | null
  identification?: string | null
  id_number?: string | null
  registration_number?: string | null
  vehicle_make?: string | null
  vehicle_model?: string | null
  chasis_number?: string | null
  engine_number?: string | null
  vehicle_color?: string | null
  vehicle_type?: string | null
  year_of_make?: string | null
  car_value?: string | number | null
  variance?: string | null
  policy_type?: string | null
  premium_type?: string | null
  vehicle_purpose?: string | null
  engine_capacity?: string | null
  vehicle_color_id?: number | null
  state_id?: number | null
  local_government_id?: number | null
  sector?: string | null
  channel?: string | null
  vehicle_make_id?: number | null
  vehicle_make_match_status?: FleetMatchStatus | null
  vehicle_make_suggestion?: string | null
  vehicle_model_id?: number | null
  vehicle_model_match_status?: FleetMatchStatus | null
  vehicle_model_suggestion?: string | null
  [key: string]: unknown
}

/** GET /motor/fleet/batches/{batch_uuid}/records/{record_id} */
export interface FleetRecordDetail {
  fleet_batch_id: string
  product: string
  record_id: string
  row_number: number
  data: FleetRecordData
  owner_name: string | null
  status: string
  document_status: string
  nin_status: string
  errors: (string | Record<string, unknown>)[]
  generation_error: string | null
  documents: FleetDocument[]
}

/** Row in GET /motor/fleet/documents */
export interface FleetDocumentRow {
  document_id: number
  fleet_batch_id: string
  record_id: string
  owner_name: string | null
  registration_number: string | null
  chasis_number: string | null
  document_type: string
  status: string
  expires_at: string | null
  /** Path relative to the API host, e.g. /api/motor/admin/fleet/documents/1/file */
  download_url: string | null
}

export interface FleetDocumentsPage {
  current_page: number
  data: FleetDocumentRow[]
  last_page: number
  per_page?: number
  total: number
}

/** Body of PUT /motor/fleet/documents/{document_id}/review */
export interface FleetDocumentReview {
  status: 'accepted'
  note: string
}

export interface FleetDocumentReviewResult {
  document_id: number
  record_id: string
  status: string
}

/** Response of POST /motor/fleet/batches/{fleet_batch_id}/examine */
export interface FleetExamineResult {
  fleet_batch_id: string
  status: string
  summary: FleetBatchSummary
}

export interface FleetCreditNote {
  number: string
  premium: number
  issue_date: string
  due_date?: string | null
  paid_at?: string | null
  paid?: boolean
  download_url?: string | null
}

/** Response of POST /motor/fleet/batches/{fleet_batch_id}/credit-note */
export interface FleetCreditNoteResult {
  fleet_batch_id: string
  credit_note: FleetCreditNote
}

/** Form-data body of POST /motor/fleet/batches/{fleet_batch_id}/credit-note */
export interface FleetCreditNoteUpload {
  file: File
  number: string
  issueDate: string
  premium: number
}
