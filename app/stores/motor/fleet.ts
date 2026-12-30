import { defineStore } from 'pinia'
import axios, { type AxiosError } from 'axios'
import type {
  FleetProduct,
  FleetUploadResponse,
  FleetUploadResult,
  FleetBatch,
  FleetBatchListResponse,
  FleetBatchDetail,
  FleetRecordUpdate,
  FleetRecordDetail,
  FleetDocumentType,
  FleetDocumentRow,
  FleetDocumentsPage,
  FleetDocumentReview,
  FleetDocumentReviewResult,
  FleetExamineResult,
  FleetCreditNote,
  FleetCreditNoteResult,
  FleetCreditNoteUpload,
} from '~/types/fleet'
import { FLEET_PRODUCT, filenameFromDisposition, triggerDownload } from '~/utils/fleet'

interface FleetState {
  templateLoading: boolean

  uploading: boolean
  lastUpload: FleetUploadResult | null

  batches: FleetBatch[]
  batchesPage: number
  batchesLastPage: number
  batchesTotal: number
  batchesLoading: boolean
  batchesError: string | null

  batch: FleetBatchDetail | null
  /** The batch list row's record_id the current batch was loaded with. */
  batchKey: string | null
  batchLoading: boolean
  batchError: string | null

  record: FleetRecordDetail | null
  recordLoading: boolean
  recordError: string | null

  documents: FleetDocumentRow[]
  documentsPage: number
  documentsLastPage: number
  documentsTotal: number
  documentsLoading: boolean
  documentsError: string | null
  downloadingDocumentId: number | null
  reviewingDocumentId: number | null

  savingRecordId: string | null
  uploadingDocsRecordId: string | null
  generating: boolean
  examining: boolean
  downloadingCertificates: boolean
  uploadingCreditNote: boolean
  downloadingCreditNote: boolean
  /** Last uploaded credit note, and the batch it belongs to. */
  creditNote: FleetCreditNote | null
  creditNoteBatchId: string | null
  examineResult: FleetExamineResult | null
}

function pickMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const e = err as AxiosError<{ message?: string }>
    return e.response?.data?.message ?? e.message ?? fallback
  }
  if (err instanceof Error) return err.message
  return fallback
}

export const useFleetStore = defineStore('motor-fleet', {
  state: (): FleetState => ({
    templateLoading: false,

    uploading: false,
    lastUpload: null,

    batches: [],
    batchesPage: 1,
    batchesLastPage: 1,
    batchesTotal: 0,
    batchesLoading: false,
    batchesError: null,

    batch: null,
    batchKey: null,
    batchLoading: false,
    batchError: null,

    record: null,
    recordLoading: false,
    recordError: null,

    documents: [],
    documentsPage: 1,
    documentsLastPage: 1,
    documentsTotal: 0,
    documentsLoading: false,
    documentsError: null,
    downloadingDocumentId: null,
    reviewingDocumentId: null,

    savingRecordId: null,
    uploadingDocsRecordId: null,
    generating: false,
    examining: false,
    downloadingCertificates: false,
    uploadingCreditNote: false,
    downloadingCreditNote: false,
    creditNote: null,
    creditNoteBatchId: null,
    examineResult: null,
  }),

  actions: {
    /** GET /motor/fleet/template/{product} — downloads the sample fleet file. */
    async downloadTemplate(product: FleetProduct = FLEET_PRODUCT) {
      this.templateLoading = true
      try {
        const api = useApi()
        const res = await api.get<Blob>(`/motor/fleet/template/${product}`, { responseType: 'blob' })
        const blob = res.data

        // Some backends answer with JSON carrying a file URL instead of the file itself.
        if (blob.type.includes('application/json')) {
          const json = JSON.parse(await blob.text()) as { data?: { url?: string; file_url?: string }; url?: string; file_url?: string }
          const url = json.data?.file_url ?? json.data?.url ?? json.file_url ?? json.url
          if (!url) throw new Error('Sample file is not available right now.')
          window.open(url, '_blank', 'noopener')
          return
        }

        const name = filenameFromDisposition(res.headers['content-disposition'] as string | undefined)
          ?? `fleet-template-${product}.xlsx`
        triggerDownload(blob, name)
      }
      finally {
        this.templateLoading = false
      }
    },

    /** POST /motor/fleet/batches — multipart upload of a filled fleet schedule. */
    async uploadFleet(file: File, product: FleetProduct = FLEET_PRODUCT) {
      this.uploading = true
      try {
        const api = useApi()
        const form = new FormData()
        form.append('file', file)
        form.append('product', product)
        const { data } = await api.post<FleetUploadResponse>('/motor/fleet/batches', form, {
          headers: { 'Content-Type': 'multipart/form-data' },
          timeout: 120_000,
        })
        const result = (data?.data ?? data) as unknown as FleetUploadResult
        this.lastUpload = result
        return result
      }
      finally {
        this.uploading = false
      }
    },

    /** GET /motor/fleet/batches/{product} — list of fleet batches. */
    async fetchBatches(page = 1, product: FleetProduct = FLEET_PRODUCT) {
      this.batchesLoading = true
      this.batchesError = null
      try {
        const api = useApi()
        const { data } = await api.get<FleetBatchListResponse | FleetBatch[]>(
          `/motor/fleet/batches/${product}`,
          { params: { page }, skipErrorToast: true },
        )
        const payload = Array.isArray(data) ? data : data?.data
        if (Array.isArray(payload)) {
          this.batches = payload
          this.batchesPage = 1
          this.batchesLastPage = 1
          this.batchesTotal = payload.length
        }
        else {
          this.batches = payload?.data ?? []
          this.batchesPage = payload?.current_page ?? page
          this.batchesLastPage = payload?.last_page ?? 1
          this.batchesTotal = payload?.total ?? this.batches.length
        }
        return this.batches
      }
      catch (err: unknown) {
        this.batchesError = pickMessage(err, 'Unable to load fleet batches')
        throw err
      }
      finally {
        this.batchesLoading = false
      }
    },

    /** GET /motor/fleet/batches/{batch_uuid} — batch content: summary + paginated records. */
    async fetchBatch(batchUuid: string, page = 1) {
      this.batchLoading = true
      this.batchError = null
      try {
        const api = useApi()
        const { data } = await api.get<FleetBatchDetail | { data: FleetBatchDetail }>(
          `/motor/fleet/batches/${batchUuid}`,
          { params: { page }, skipErrorToast: true },
        )
        // Accept the batch either at the top level or wrapped in `data`.
        const raw = data as unknown as Record<string, unknown>
        const inner = raw.data as Record<string, unknown> | undefined
        const detail = (inner && ('records' in inner || 'summary' in inner) ? inner : raw) as unknown as FleetBatchDetail
        this.batch = detail
        this.batchKey = batchUuid
        return detail
      }
      catch (err: unknown) {
        this.batchError = pickMessage(err, 'Unable to load fleet batch')
        throw err
      }
      finally {
        this.batchLoading = false
      }
    },

    /** GET /motor/fleet/batches/{batch_uuid}/records/{record_id} — one vehicle with its full data. */
    async fetchRecord(batchUuid: string, recordId: string) {
      this.recordLoading = true
      this.recordError = null
      try {
        const api = useApi()
        const { data } = await api.get<FleetRecordDetail | { data: FleetRecordDetail }>(
          `/motor/fleet/batches/${batchUuid}/records/${recordId}`,
          { skipErrorToast: true },
        )
        const raw = data as unknown as Record<string, unknown>
        const detail = ('record_id' in raw ? raw : raw.data) as FleetRecordDetail
        this.record = detail
        return detail
      }
      catch (err: unknown) {
        this.recordError = pickMessage(err, 'Unable to load this vehicle')
        throw err
      }
      finally {
        this.recordLoading = false
      }
    },

    /** Same endpoint as fetchRecord, but leaves page state alone (used to prefill the edit dialog). */
    async fetchRecordData(batchUuid: string, recordId: string) {
      const api = useApi()
      const { data } = await api.get<FleetRecordDetail | { data: FleetRecordDetail }>(
        `/motor/fleet/batches/${batchUuid}/records/${recordId}`,
        { skipErrorToast: true },
      )
      const raw = data as unknown as Record<string, unknown>
      return ('record_id' in raw ? raw : raw.data) as FleetRecordDetail
    },

    /** After a change, reload whatever views are showing it. */
    async reloadAfterChange(batchKey: string, recordId?: string) {
      const jobs: Promise<unknown>[] = []
      if (this.batch) jobs.push(this.fetchBatch(batchKey, this.batch.records.current_page ?? 1))
      if (recordId && this.record?.record_id === recordId) jobs.push(this.fetchRecord(batchKey, recordId))
      await Promise.allSettled(jobs)
    },

    /** PUT /motor/fleet/batches/{fleet_batch_id}/records/{recordId} — body `{ data: {...} }`. */
    async updateRecord(batchKey: string, recordId: string, payload: FleetRecordUpdate) {
      this.savingRecordId = recordId
      try {
        const api = useApi()
        const fleetBatchId = this.batch?.fleet_batch_id ?? this.record?.fleet_batch_id ?? batchKey
        const { data } = await api.put(`/motor/fleet/batches/${fleetBatchId}/records/${recordId}`, { data: payload })
        await this.reloadAfterChange(batchKey, recordId)
        return data
      }
      finally {
        this.savingRecordId = null
      }
    },

    /** POST /motor/fleet/batches/{fleet_batch_id}/records/{record_id}/documents — form-data: document_type (nin | cac) + document (the file). */
    async uploadRecordDocument(batchKey: string, recordId: string, file: File, documentType: FleetDocumentType) {
      this.uploadingDocsRecordId = recordId
      try {
        const api = useApi()
        const fleetBatchId = this.batch?.fleet_batch_id ?? this.record?.fleet_batch_id ?? batchKey
        const form = new FormData()
        form.append('document_type', documentType)
        form.append('document', file)
        const { data } = await api.post(
          `/motor/fleet/batches/${fleetBatchId}/records/${recordId}/documents`,
          form,
          { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120_000 },
        )
        await this.reloadAfterChange(batchKey, recordId)
        return data
      }
      finally {
        this.uploadingDocsRecordId = null
      }
    },

    /** GET /motor/fleet/documents — every uploaded fleet document, paginated. */
    async fetchDocuments(page = 1) {
      this.documentsLoading = true
      this.documentsError = null
      try {
        const api = useApi()
        const { data } = await api.get<FleetDocumentsPage | { data: FleetDocumentsPage }>(
          '/motor/fleet/documents',
          { params: { page }, skipErrorToast: true },
        )
        const raw = data as unknown as Record<string, unknown>
        const pageData = (Array.isArray(raw.data) ? raw : raw.data) as FleetDocumentsPage
        this.documents = pageData?.data ?? []
        this.documentsPage = pageData?.current_page ?? page
        this.documentsLastPage = pageData?.last_page ?? 1
        this.documentsTotal = pageData?.total ?? this.documents.length
        return this.documents
      }
      catch (err: unknown) {
        this.documentsError = pickMessage(err, 'Unable to load fleet documents')
        throw err
      }
      finally {
        this.documentsLoading = false
      }
    },

    /** GET /motor/fleet/documents/{document_id}/file — download a document's file. */
    async downloadDocument(doc: FleetDocumentRow) {
      this.downloadingDocumentId = doc.document_id
      try {
        const api = useApi()
        const res = await api.get<Blob>(`/motor/fleet/documents/${doc.document_id}/file`, { responseType: 'blob' })
        const ext = (res.data.type.split('/')[1] ?? 'pdf').replace('jpeg', 'jpg')
        const name = filenameFromDisposition(res.headers['content-disposition'] as string | undefined)
          ?? `${doc.document_type}-${(doc.registration_number ?? doc.document_id).toString().toUpperCase()}.${ext}`
        triggerDownload(res.data, name)
      }
      finally {
        this.downloadingDocumentId = null
      }
    },

    /** PUT /motor/fleet/documents/{document_id}/review — body { status: 'accepted', note }. */
    async reviewDocument(documentId: number, body: FleetDocumentReview) {
      this.reviewingDocumentId = documentId
      try {
        const api = useApi()
        const { data } = await api.put<FleetDocumentReviewResult | { data: FleetDocumentReviewResult }>(
          `/motor/fleet/documents/${documentId}/review`,
          body,
        )
        const raw = data as unknown as Record<string, unknown>
        const result = ('document_id' in raw ? raw : raw.data) as FleetDocumentReviewResult | undefined
        const status = result?.status ?? body.status
        // Reflect the new status in the list without a reload.
        const row = this.documents.find(d => d.document_id === documentId)
        if (row) row.status = status
        return result
      }
      finally {
        this.reviewingDocumentId = null
      }
    },

    /** POST /motor/fleet/batches/{fleet_batch_id}/generate — generate policies for the batch. */
    async generate(batchKey: string) {
      this.generating = true
      try {
        const api = useApi()
        const fleetBatchId = this.batch?.fleet_batch_id ?? this.record?.fleet_batch_id ?? batchKey
        const { data } = await api.post(`/motor/fleet/batches/${fleetBatchId}/generate`, undefined, { timeout: 120_000 })
        await this.reloadAfterChange(batchKey)
        return data
      }
      finally {
        this.generating = false
      }
    },

    /** POST /motor/fleet/batches/{fleet_batch_id}/credit-note — form-data: credit_note_file, credit_note_number, credit_note_issue_date, credit_note_premium. */
    async uploadCreditNote(batchKey: string, body: FleetCreditNoteUpload) {
      this.uploadingCreditNote = true
      try {
        const api = useApi()
        const fleetBatchId = this.batch?.fleet_batch_id ?? batchKey
        const form = new FormData()
        form.append('credit_note_file', body.file)
        form.append('credit_note_number', body.number)
        form.append('credit_note_issue_date', body.issueDate)
        form.append('credit_note_premium', String(body.premium))
        const { data } = await api.post<FleetCreditNoteResult | { data: FleetCreditNoteResult }>(
          `/motor/fleet/batches/${fleetBatchId}/credit-note`,
          form,
          { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120_000 },
        )
        const raw = data as unknown as Record<string, unknown>
        const result = ('credit_note' in raw ? raw : raw.data) as FleetCreditNoteResult
        this.creditNote = result?.credit_note ?? null
        this.creditNoteBatchId = batchKey
        if (this.batch && this.creditNote) this.batch.credit_note = this.creditNote
        await this.reloadAfterChange(batchKey)
        // Keep the uploaded note if the batch response doesn't carry it.
        if (this.batch && !this.batch.credit_note && this.creditNote) this.batch.credit_note = this.creditNote
        return result
      }
      finally {
        this.uploadingCreditNote = false
      }
    },

    /** GET the credit note file (download_url, else /motor/fleet/batches/{fleet_batch_id}/credit-note). */
    async downloadCreditNote(batchKey: string, note: FleetCreditNote | null) {
      this.downloadingCreditNote = true
      try {
        const api = useApi()
        const fleetBatchId = this.batch?.fleet_batch_id ?? batchKey
        // download_url starts with /api, which the axios baseURL already ends in.
        const path = note?.download_url
          ? note.download_url.replace(/^https?:\/\/[^/]+/, '').replace(/^\/api(?=\/)/, '')
          : `/motor/fleet/batches/${fleetBatchId}/credit-note`
        const res = await api.get<Blob>(path, { responseType: 'blob' })
        const ext = (res.data.type.split('/')[1] ?? 'pdf').replace('jpeg', 'jpg')
        const name = filenameFromDisposition(res.headers['content-disposition'] as string | undefined)
          ?? `credit-note-${note?.number ?? fleetBatchId}.${ext}`
        triggerDownload(res.data, name)
      }
      finally {
        this.downloadingCreditNote = false
      }
    },

    /** GET /motor/fleet/batches/{fleet_batch_id}/certificates.zip — download the batch's certificates. */
    async downloadCertificates(batchKey: string) {
      this.downloadingCertificates = true
      try {
        const api = useApi()
        const fleetBatchId = this.batch?.fleet_batch_id ?? this.record?.fleet_batch_id ?? batchKey
        const res = await api.get<Blob>(`/motor/fleet/batches/${fleetBatchId}/certificates.zip`, {
          responseType: 'blob',
          timeout: 300_000,
          skipErrorToast: true,
        })
        // A JSON body here means the API answered with a message instead of the file.
        if (res.data.type.includes('application/json')) {
          const json = JSON.parse(await res.data.text()) as { message?: string }
          throw new Error(json.message || 'Certificates are not available for this batch yet.')
        }
        const name = filenameFromDisposition(res.headers['content-disposition'] as string | undefined)
          ?? `fleet-certificates-${fleetBatchId}.zip`
        triggerDownload(res.data, name)
      }
      catch (err: unknown) {
        // Error bodies come back as a Blob, so read the API's message out of it.
        let message = pickMessage(err, 'Unable to download certificates')
        if (axios.isAxiosError(err) && err.response?.data instanceof Blob) {
          try {
            const json = JSON.parse(await err.response.data.text()) as { message?: string }
            if (json.message) message = json.message
          }
          catch { /* not JSON */ }
        }
        throw new Error(message)
      }
      finally {
        this.downloadingCertificates = false
      }
    },

    /** POST /motor/fleet/batches/{fleet_batch_id}/examine — validate the fleet batch. */
    async examine(batchKey: string) {
      this.examining = true
      this.examineResult = null
      try {
        const api = useApi()
        const fleetBatchId = this.batch?.fleet_batch_id ?? this.record?.fleet_batch_id ?? batchKey
        const { data } = await api.post<FleetExamineResult | { data: FleetExamineResult }>(
          `/motor/fleet/batches/${fleetBatchId}/examine`,
          undefined,
          { timeout: 120_000 },
        )
        const raw = data as unknown as Record<string, unknown>
        const result = ('summary' in raw ? raw : raw.data) as FleetExamineResult
        this.examineResult = result
        await this.reloadAfterChange(batchKey)
        return result
      }
      finally {
        this.examining = false
      }
    },
  },
})
