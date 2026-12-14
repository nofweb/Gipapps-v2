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
  batchLoading: boolean
  batchError: string | null

  savingRecordId: string | null
  uploadingDocsRecordId: string | null
  generating: boolean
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
    batchLoading: false,
    batchError: null,

    savingRecordId: null,
    uploadingDocsRecordId: null,
    generating: false,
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
        this.lastUpload = data.data
        return data.data
      }
      finally {
        this.uploading = false
      }
    },

    /** GET /motor/fleet/batches/{product} */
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

    /** GET /motor/fleet/batches/{batchId} — summary + paginated records. */
    async fetchBatch(batchId: string, page = 1) {
      this.batchLoading = true
      this.batchError = null
      try {
        const api = useApi()
        const { data } = await api.get<FleetBatchDetail | { data: FleetBatchDetail }>(
          `/motor/fleet/batches/${batchId}`,
          { params: { page }, skipErrorToast: true },
        )
        const detail = 'fleet_batch_id' in data ? data : data.data
        this.batch = detail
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

    /** PUT /motor/fleet/batches/{batchId}/records/{recordId} — body `{ data: {...} }`. */
    async updateRecord(batchId: string, recordId: string, payload: FleetRecordUpdate) {
      this.savingRecordId = recordId
      try {
        const api = useApi()
        const { data } = await api.put(`/motor/fleet/batches/${batchId}/records/${recordId}`, { data: payload })
        await this.fetchBatch(batchId, this.batch?.records.current_page ?? 1).catch(() => {})
        return data
      }
      finally {
        this.savingRecordId = null
      }
    },

    /** POST /motor/fleet/batches/{batchId}/records/{recordId}/documents — multipart. */
    async uploadRecordDocuments(batchId: string, recordId: string, files: File[]) {
      this.uploadingDocsRecordId = recordId
      try {
        const api = useApi()
        const form = new FormData()
        for (const f of files) form.append('documents[]', f)
        const { data } = await api.post(
          `/motor/fleet/batches/${batchId}/records/${recordId}/documents`,
          form,
          { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120_000 },
        )
        await this.fetchBatch(batchId, this.batch?.records.current_page ?? 1).catch(() => {})
        return data
      }
      finally {
        this.uploadingDocsRecordId = null
      }
    },

    /** POST /motor/fleet/batches/{batchId}/generate — generate policies for the batch. */
    async generate(batchId: string) {
      this.generating = true
      try {
        const api = useApi()
        const { data } = await api.post(`/motor/fleet/batches/${batchId}/generate`, undefined, { timeout: 120_000 })
        await this.fetchBatch(batchId, this.batch?.records.current_page ?? 1).catch(() => {})
        return data
      }
      finally {
        this.generating = false
      }
    },
  },
})
