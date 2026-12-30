<script setup lang="ts">
import { storeToRefs } from 'pinia'
import {
  ArrowLeft,
  RefreshCw,
  AlertTriangle,
  Inbox,
  Pencil,
  Paperclip,
  Sparkles,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Eye,
  ShieldCheck,
  X,
  Download,
  FileUp,
  Receipt,
} from 'lucide-vue-next'
import {
  DialogRoot,
  DialogPortal,
  DialogOverlay,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from 'reka-ui'
import { toast } from 'vue3-toastify'
import { useFleetStore } from '~/stores/motor/fleet'
import type { FleetRecord, FleetBatchSummary } from '~/types/fleet'
import { humanize, fleetStatusClass, fleetErrorText, fleetDocName, fleetDocUrl } from '~/utils/fleet'
import { formatNaira, formatDate } from '~/utils/format'

definePageMeta({ layout: 'default', middleware: 'auth' })

const route = useRoute()
/** batch_uuid from the URL: /motor/fleet/batches/{batch_uuid} */
const fleetBatchId = computed(() => {
  const raw = route.params.fleet_batch_id
  const id = Array.isArray(raw) ? raw[0] : raw
  return id && id !== 'undefined' && id !== 'null' ? String(id) : ''
})
if (!fleetBatchId.value) await navigateTo('/motor/fleet/batches', { replace: true })

const fleet = useFleetStore()
const { batch, batchLoading, batchError, savingRecordId, uploadingDocsRecordId, generating, examining, examineResult, downloadingCertificates, uploadingCreditNote, downloadingCreditNote } = storeToRefs(fleet)

// Don't flash a previous batch while loading this one.
if (fleet.batchKey !== fleetBatchId.value) batch.value = null
const initialPage = Math.max(1, Number(route.query.page) || 1)
if (fleetBatchId.value) await fleet.fetchBatch(fleetBatchId.value, initialPage).catch(() => {})

const records = computed(() => batch.value?.records.data ?? [])
const currentPage = computed(() => batch.value?.records.current_page ?? 1)
const lastPage = computed(() => batch.value?.records.last_page ?? 1)

const SUMMARY_TILES: { key: keyof FleetBatchSummary; label: string; tone: string }[] = [
  { key: 'total_records', label: 'Total records', tone: 'text-secondary-900' },
  { key: 'eligible', label: 'Eligible', tone: 'text-primary-700' },
  { key: 'pending_documents', label: 'Pending documents', tone: 'text-warning' },
  { key: 'nin_pending', label: 'NIN pending', tone: 'text-warning' },
  { key: 'nin_failed', label: 'NIN failed', tone: 'text-tertiary-600' },
  { key: 'data_errors', label: 'Data errors', tone: 'text-tertiary-600' },
  { key: 'duplicates', label: 'Duplicates', tone: 'text-tertiary-600' },
  { key: 'generation_failed', label: 'Generation failed', tone: 'text-tertiary-600' },
  { key: 'generated', label: 'Generated', tone: 'text-primary-700' },
]

async function refresh() {
  await fleet.fetchBatch(fleetBatchId.value, currentPage.value).catch(() => {})
}

async function goToPage(p: number) {
  if (p < 1 || p > lastPage.value || p === currentPage.value) return
  await fleet.fetchBatch(fleetBatchId.value, p).catch(() => {})
}

// ── Edit record / upload documents (shared dialogs) ─────────────────
const editTarget = ref<FleetRecord | null>(null)
const docsTarget = ref<FleetRecord | null>(null)

/** Link to a single vehicle; carries the records page so a refresh finds it. */
function recordLink(r: FleetRecord) {
  return {
    path: `/motor/fleet/batches/${fleetBatchId.value}/records/${r.record_id}`,
    query: currentPage.value > 1 ? { page: String(currentPage.value) } : undefined,
  }
}

// ── Generate ─────────────────────────────────────────────────────────
const generateOpen = ref(false)

async function confirmGenerate() {
  try {
    await fleet.generate(fleetBatchId.value)
    generateOpen.value = false
  }
  catch {
    // Error toast is shown by the axios interceptor.
  }
}

// ── Credit note ──────────────────────────────────────────────────────
/** From the batch response, or from the upload made on this page. */
const creditNote = computed(() =>
  batch.value?.credit_note
  ?? (fleet.creditNoteBatchId === fleetBatchId.value ? fleet.creditNote : null),
)
/** Validate, Generate and Download certificates all wait for a credit note. */
const hasCreditNote = computed(() => !!creditNote.value)
const NEEDS_CREDIT_NOTE = 'Upload a credit note first'

const creditOpen = ref(false)
const creditForm = reactive({ file: null as File | null, number: '', issueDate: '', premium: '' })
const creditErrors = reactive<Record<string, string>>({})
const creditFileInput = ref<HTMLInputElement | null>(null)

function todayIso() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function openCreditNote() {
  Object.assign(creditForm, { file: null, number: '', issueDate: todayIso(), premium: '' })
  for (const k of Object.keys(creditErrors)) delete creditErrors[k]
  if (creditFileInput.value) creditFileInput.value.value = ''
  creditOpen.value = true
}

function onCreditFile(e: Event) {
  creditForm.file = (e.target as HTMLInputElement).files?.[0] ?? null
}

async function submitCreditNote() {
  for (const k of Object.keys(creditErrors)) delete creditErrors[k]
  const premium = Number(creditForm.premium.replace(/,/g, ''))
  if (!creditForm.file) creditErrors.file = 'Attach the credit note file'
  else if (creditForm.file.size > 10 * 1024 * 1024) creditErrors.file = 'File must be 10 MB or smaller'
  if (!creditForm.number.trim()) creditErrors.number = 'Credit note number is required'
  if (!creditForm.issueDate) creditErrors.issueDate = 'Issue date is required'
  if (!creditForm.premium || !Number.isFinite(premium) || premium <= 0) creditErrors.premium = 'Enter the premium amount'
  if (Object.keys(creditErrors).length) return
  try {
    await fleet.uploadCreditNote(fleetBatchId.value, {
      file: creditForm.file!,
      number: creditForm.number.trim(),
      issueDate: creditForm.issueDate,
      premium,
    })
    toast.success('Credit note uploaded')
    creditOpen.value = false
  }
  catch {
    // Error toast is shown by the axios interceptor.
  }
}

async function downloadCreditNote() {
  await fleet.downloadCreditNote(fleetBatchId.value, creditNote.value).catch(() => {})
}

// ── Certificates ─────────────────────────────────────────────────────
/** Certificates exist only once policies have been generated for the batch. */
const hasCertificates = computed(() => batch.value?.status === 'generated' || (batch.value?.summary?.generated ?? 0) > 0)

async function downloadCertificates() {
  try {
    await fleet.downloadCertificates(fleetBatchId.value)
  }
  catch (err: unknown) {
    toast.error(err instanceof Error ? err.message : 'Unable to download certificates')
  }
}

// ── Validate (examine) ───────────────────────────────────────────────
const examineOpen = ref(false)

async function validateFleet() {
  try {
    await fleet.examine(fleetBatchId.value)
    examineOpen.value = true
  }
  catch {
    // Error toast is shown by the axios interceptor.
  }
}

/** Generation is only allowed once the batch has been validated (examined). */
const isValidated = computed(() => {
  if (batch.value?.status === 'examined') return true
  const id = examineResult.value?.fleet_batch_id
  return !!id && (id === fleetBatchId.value || id === batch.value?.fleet_batch_id)
})

const examineIssues = computed(() => {
  const s = examineResult.value?.summary
  return s ? s.pending_documents + s.nin_pending + s.nin_failed + s.data_errors + s.duplicates + s.generation_failed : 0
})

const overlayClass = 'fixed inset-0 z-50 bg-secondary-900/50 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0'
</script>

<template>
  <div class="space-y-6 animate-fade-in">
    <!-- Header -->
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div>
        <NuxtLink to="/motor/fleet/batches" class="inline-flex items-center gap-1 text-xs font-semibold text-secondary-500 hover:text-secondary-800">
          <ArrowLeft class="size-3.5" /> Fleet batches
        </NuxtLink>
        <h1 class="mt-2 text-2xl font-bold text-secondary-900 sm:text-3xl">Fleet batch</h1>
        <div class="mt-1 flex flex-wrap items-center gap-2">
          <span class="break-all font-mono text-xs text-secondary-500">{{ fleetBatchId }}</span>
          <span v-if="batch" :class="['inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold', fleetStatusClass(batch.status)]">
            {{ humanize(batch.status) }}
          </span>
          <span v-if="batch?.product" class="inline-flex rounded-full bg-secondary-100 px-2.5 py-0.5 text-xs font-semibold text-secondary-700">
            {{ batch.product === 'ezdrive' ? 'EZ Drive' : humanize(batch.product) }}
          </span>
        </div>
      </div>
      <div class="flex flex-wrap gap-2">
        <button type="button" class="btn-ghost border border-secondary-100 text-sm gap-2" :disabled="batchLoading" @click="refresh">
          <RefreshCw :class="['size-4', batchLoading && 'animate-spin']" />
          Refresh
        </button>
        <button
          v-if="!hasCreditNote"
          type="button"
          class="btn-primary text-sm gap-2"
          :disabled="!batch || uploadingCreditNote"
          @click="openCreditNote"
        >
          <Loader2 v-if="uploadingCreditNote" class="size-4 animate-spin" />
          <FileUp v-else class="size-4" />
          Upload credit note
        </button>
        <button
          type="button"
          class="btn-outline text-sm gap-2"
          :disabled="!batch || examining || generating || !hasCreditNote"
          :title="batch && !hasCreditNote ? NEEDS_CREDIT_NOTE : undefined"
          @click="validateFleet"
        >
          <Loader2 v-if="examining" class="size-4 animate-spin" />
          <ShieldCheck v-else class="size-4" />
          {{ examining ? 'Validating…' : 'Validate fleet' }}
        </button>
        <button
          type="button"
          class="btn-primary text-sm gap-2"
          :disabled="!batch || generating || batch.status === 'generated' || !hasCreditNote || !isValidated"
          :title="batch && !hasCreditNote ? NEEDS_CREDIT_NOTE : (batch && !isValidated && batch.status !== 'generated' ? 'Validate the fleet before generating' : undefined)"
          @click="generateOpen = true"
        >
          <Loader2 v-if="generating" class="size-4 animate-spin" />
          <Sparkles v-else class="size-4" />
          Generate fleet policy
        </button>
        <button
          type="button"
          class="btn-outline text-sm gap-2"
          :disabled="!batch || downloadingCertificates || !hasCreditNote || !hasCertificates"
          :title="batch && !hasCreditNote ? NEEDS_CREDIT_NOTE : (batch && !hasCertificates ? 'Generate the fleet policy first' : undefined)"
          @click="downloadCertificates"
        >
          <Loader2 v-if="downloadingCertificates" class="size-4 animate-spin" />
          <Download v-else class="size-4" />
          {{ downloadingCertificates ? 'Preparing…' : 'Download certificates' }}
        </button>
      </div>
    </div>

    <!-- Error (no data) -->
    <div v-if="batchError && !batch" class="card flex flex-col items-center gap-3 px-6 py-16 text-center">
      <div class="flex size-12 items-center justify-center rounded-full bg-tertiary-50">
        <AlertTriangle class="size-6 text-tertiary-500" />
      </div>
      <p class="text-sm font-semibold text-secondary-900">Couldn't load this batch</p>
      <p class="max-w-md text-sm text-secondary-500">{{ batchError }}</p>
      <button type="button" class="btn-outline text-sm mt-2 gap-2" @click="refresh">
        <RefreshCw class="size-4" /> Try again
      </button>
    </div>

    <template v-else>
      <!-- Credit note -->
      <div v-if="batch && !hasCreditNote" class="card border-l-4 border-l-warning px-4 py-4">
        <div class="flex items-start gap-3">
          <AlertTriangle class="mt-0.5 size-5 shrink-0 text-warning" />
          <div>
            <p class="text-sm font-semibold text-secondary-900">Credit note required</p>
            <p class="text-xs text-secondary-600">Use <b>Upload credit note</b> above to add the credit note for this batch before you can validate the fleet, generate the policy or download certificates.</p>
          </div>
        </div>
      </div>
      <div v-else-if="creditNote" class="card flex flex-wrap items-center justify-between gap-4 px-4 py-4">
        <div class="flex items-start gap-3">
          <div class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-100">
            <Receipt class="size-5 text-primary-700" />
          </div>
          <div>
            <p class="flex flex-wrap items-center gap-2 text-sm font-semibold text-secondary-900">
              Credit note <span class="uppercase">{{ creditNote.number }}</span>
              <span :class="['inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold', creditNote.paid ? 'bg-primary-100 text-primary-700' : 'bg-warning/15 text-warning']">
                {{ creditNote.paid ? 'Paid' : 'Unpaid' }}
              </span>
            </p>
            <p class="mt-0.5 text-xs text-secondary-600">
              Premium <span class="font-semibold text-secondary-900">{{ formatNaira(creditNote.premium) }}</span>
              · Issued {{ formatDate(creditNote.issue_date) }}
              <template v-if="creditNote.due_date"> · Due {{ formatDate(creditNote.due_date) }}</template>
              <template v-if="creditNote.paid_at"> · Paid {{ formatDate(creditNote.paid_at) }}</template>
            </p>
          </div>
        </div>
        <button type="button" class="btn-ghost border border-secondary-100 text-sm gap-2" :disabled="downloadingCreditNote" @click="downloadCreditNote">
          <Loader2 v-if="downloadingCreditNote" class="size-4 animate-spin" />
          <Download v-else class="size-4" />
          Download credit note
        </button>
      </div>

      <!-- Summary -->
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-9">
        <div v-for="t in SUMMARY_TILES" :key="t.key" class="card px-4 py-3">
          <p class="text-[11px] font-semibold uppercase tracking-wider text-secondary-500">{{ t.label }}</p>
          <p v-if="batch" :class="['mt-1 text-2xl font-bold tabular-nums', t.tone]">{{ batch.summary?.[t.key] ?? 0 }}</p>
          <div v-else class="mt-2 h-6 w-10 animate-pulse rounded bg-secondary-100" />
        </div>
      </div>

      <!-- Records -->
      <div class="card overflow-hidden">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-secondary-100 px-4 py-4">
          <div>
            <h2 class="text-base font-semibold text-secondary-900">Vehicles</h2>
            <p class="text-xs text-secondary-500">{{ batch?.records.total ?? 0 }} records · fix errors and attach documents before generating</p>
          </div>
        </div>

        <div v-if="batchLoading && records.length === 0" class="divide-y divide-secondary-100">
          <div v-for="i in 4" :key="i" class="grid grid-cols-12 gap-4 px-4 py-4">
            <div class="col-span-3 h-4 animate-pulse rounded bg-secondary-100" />
            <div class="col-span-3 h-4 animate-pulse rounded bg-secondary-100" />
            <div class="col-span-3 h-4 animate-pulse rounded bg-secondary-100" />
            <div class="col-span-3 h-4 animate-pulse rounded bg-secondary-100" />
          </div>
        </div>

        <div v-else-if="records.length === 0" class="flex flex-col items-center gap-3 px-6 py-16 text-center">
          <div class="flex size-12 items-center justify-center rounded-full bg-secondary-100">
            <Inbox class="size-6 text-secondary-500" />
          </div>
          <p class="text-sm font-semibold text-secondary-900">No records in this batch</p>
        </div>

        <div v-else class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead class="bg-secondary-50 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">
              <tr>
                <th class="px-4 py-3">Row</th>
                <th class="px-4 py-3">Owner</th>
                <th class="px-4 py-3">Vehicle</th>
                <th class="px-4 py-3">Reg / Chassis</th>
                <th class="px-4 py-3">Status</th>
                <th class="px-4 py-3">Documents</th>
                <th class="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-secondary-100">
              <tr v-for="r in records" :key="r.record_id" class="align-top transition-colors hover:bg-secondary-50/50">
                <td class="px-4 py-4 tabular-nums text-secondary-500">{{ r.row_number }}</td>
                <td class="px-4 py-4">
                  <p class="font-medium text-secondary-900 capitalize">{{ r.owner_name || '—' }}</p>
                  <ul v-if="r.errors?.length || r.generation_error" class="mt-1 space-y-0.5">
                    <li v-for="(e, i) in r.errors" :key="i" class="flex gap-1 text-xs text-tertiary-600">
                      <AlertTriangle class="mt-0.5 size-3 shrink-0" /> {{ fleetErrorText(e) }}
                    </li>
                    <li v-if="r.generation_error" class="flex gap-1 text-xs text-tertiary-600">
                      <AlertTriangle class="mt-0.5 size-3 shrink-0" /> {{ r.generation_error }}
                    </li>
                  </ul>
                </td>
                <td class="px-4 py-4">
                  <p class="text-secondary-900 capitalize">
                    {{ r.vehicle_make || '—' }}
                    <span
                      v-if="r.vehicle_make_match_status && r.vehicle_make_match_status !== 'matched'"
                      :class="['ml-1 inline-flex rounded-full px-1.5 text-[10px] font-semibold', fleetStatusClass(r.vehicle_make_match_status)]"
                    >{{ humanize(r.vehicle_make_match_status) }}</span>
                  </p>
                  <p v-if="r.vehicle_make_suggestion" class="text-xs text-secondary-500">Did you mean {{ r.vehicle_make_suggestion }}?</p>
                  <p class="text-xs text-secondary-600 capitalize">
                    {{ r.vehicle_model || '—' }}
                    <span
                      v-if="r.vehicle_model_match_status && r.vehicle_model_match_status !== 'matched'"
                      :class="['ml-1 inline-flex rounded-full px-1.5 text-[10px] font-semibold', fleetStatusClass(r.vehicle_model_match_status)]"
                    >{{ humanize(r.vehicle_model_match_status) }}</span>
                  </p>
                  <p v-if="r.vehicle_model_suggestion" class="text-xs text-secondary-500">Did you mean {{ r.vehicle_model_suggestion }}?</p>
                </td>
                <td class="px-4 py-4">
                  <p class="font-medium uppercase text-secondary-900">{{ r.registration_number || '—' }}</p>
                  <p class="font-mono text-xs uppercase text-secondary-500">{{ r.chasis_number || '—' }}</p>
                </td>
                <td class="px-4 py-4">
                  <span :class="['inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold', fleetStatusClass(r.status)]">
                    {{ humanize(r.status) }}
                  </span>
                </td>
                <td class="px-4 py-4">
                  <span :class="['inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold', fleetStatusClass(r.document_status)]">
                    {{ humanize(r.document_status) }}
                  </span>
                  <ul v-if="r.documents?.length" class="mt-1 space-y-0.5">
                    <li v-for="(d, i) in r.documents" :key="i" class="text-xs">
                      <a v-if="fleetDocUrl(d)" :href="fleetDocUrl(d)" target="_blank" rel="noopener" class="text-primary-700 hover:underline">{{ fleetDocName(d, i) }}</a>
                      <span v-else class="text-secondary-600">{{ fleetDocName(d, i) }}</span>
                    </li>
                  </ul>
                </td>
                <td class="px-4 py-4">
                  <div class="flex justify-end gap-1">
                    <NuxtLink
                      :to="recordLink(r)"
                      class="inline-flex size-8 items-center justify-center rounded-lg text-secondary-500 hover:bg-secondary-100 hover:text-secondary-800 cursor-pointer"
                      title="View vehicle"
                      aria-label="View vehicle"
                    >
                      <Eye class="size-4" />
                    </NuxtLink>
                    <button
                      type="button"
                      class="inline-flex size-8 items-center justify-center rounded-lg text-secondary-500 hover:bg-secondary-100 hover:text-secondary-800 cursor-pointer disabled:opacity-50"
                      title="Edit record"
                      aria-label="Edit record"
                      :disabled="savingRecordId === r.record_id"
                      @click="editTarget = r"
                    >
                      <Pencil class="size-4" />
                    </button>
                    <button
                      type="button"
                      class="inline-flex size-8 items-center justify-center rounded-lg text-secondary-500 hover:bg-secondary-100 hover:text-secondary-800 cursor-pointer disabled:opacity-50"
                      title="Upload documents"
                      aria-label="Upload documents"
                      :disabled="uploadingDocsRecordId === r.record_id"
                      @click="docsTarget = r"
                    >
                      <Loader2 v-if="uploadingDocsRecordId === r.record_id" class="size-4 animate-spin" />
                      <Paperclip v-else class="size-4" />
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div
          v-if="records.length > 0 && lastPage > 1"
          class="flex flex-wrap items-center justify-between gap-3 border-t border-secondary-100 px-4 py-4"
        >
          <p class="text-xs text-secondary-500">
            Page <span class="font-semibold text-secondary-900">{{ currentPage }}</span>
            of <span class="font-semibold text-secondary-900">{{ lastPage }}</span>
          </p>
          <div class="flex gap-2">
            <button type="button" class="btn-ghost border border-secondary-100 text-sm" :disabled="batchLoading || currentPage <= 1" @click="goToPage(currentPage - 1)">
              <ChevronLeft class="size-4" /> Previous
            </button>
            <button type="button" class="btn-ghost border border-secondary-100 text-sm" :disabled="batchLoading || currentPage >= lastPage" @click="goToPage(currentPage + 1)">
              Next <ChevronRight class="size-4" />
            </button>
          </div>
        </div>
      </div>
    </template>

    <MotorFleetRecordEditDialog v-model:record="editTarget" :fleet-batch-id="fleetBatchId" />
    <MotorFleetRecordDocumentsDialog v-model:record="docsTarget" :fleet-batch-id="fleetBatchId" />

    <!-- Upload credit note -->
    <DialogRoot v-model:open="creditOpen">
      <DialogPortal>
        <DialogOverlay :class="overlayClass" />
        <DialogContent
          class="fixed left-1/2 top-1/2 z-50 max-h-[calc(100vh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl border border-secondary-100 bg-card p-6 shadow-2xl focus:outline-none data-[state=open]:animate-scale-in"
          @escape-key-down="(e: Event) => uploadingCreditNote && e.preventDefault()"
          @pointer-down-outside="(e: Event) => uploadingCreditNote && e.preventDefault()"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="flex items-start gap-3">
              <div class="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary-100">
                <Receipt class="size-5 text-primary-700" />
              </div>
              <div class="min-w-0">
                <DialogTitle class="text-base font-bold text-secondary-900">Upload credit note</DialogTitle>
                <DialogDescription class="mt-1 text-sm text-secondary-600">Required before this fleet can be validated or generated.</DialogDescription>
              </div>
            </div>
            <button type="button" class="inline-flex size-8 items-center justify-center rounded-lg text-secondary-500 hover:bg-secondary-100 disabled:opacity-50" aria-label="Close" :disabled="uploadingCreditNote" @click="creditOpen = false">
              <X class="size-4" />
            </button>
          </div>

          <form class="mt-5 space-y-4" novalidate @submit.prevent="submitCreditNote">
            <div>
              <label for="cn-file" class="input-label">Credit note file</label>
              <input
                id="cn-file"
                ref="creditFileInput"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                class="block w-full cursor-pointer rounded-xl border border-secondary-200 text-sm text-secondary-700 file:mr-3 file:cursor-pointer file:border-0 file:bg-secondary-100 file:px-3 file:py-2.5 file:text-sm file:font-semibold file:text-secondary-800 hover:file:bg-secondary-200"
                @change="onCreditFile"
              >
              <p class="mt-1 text-[11px] text-secondary-500">PDF, JPG or PNG, up to 10 MB</p>
              <p v-if="creditErrors.file" class="mt-1 text-xs text-tertiary-600">{{ creditErrors.file }}</p>
            </div>
            <div>
              <label for="cn-number" class="input-label">Credit note number</label>
              <input id="cn-number" v-model="creditForm.number" type="text" placeholder="e.g. CN-0021-45" class="input-field">
              <p v-if="creditErrors.number" class="mt-1 text-xs text-tertiary-600">{{ creditErrors.number }}</p>
            </div>
            <div class="grid gap-4 sm:grid-cols-2">
              <div>
                <label for="cn-date" class="input-label">Issue date</label>
                <input id="cn-date" v-model="creditForm.issueDate" type="date" class="input-field">
                <p v-if="creditErrors.issueDate" class="mt-1 text-xs text-tertiary-600">{{ creditErrors.issueDate }}</p>
              </div>
              <div>
                <label for="cn-premium" class="input-label">Premium (₦)</label>
                <input id="cn-premium" v-model="creditForm.premium" type="text" inputmode="numeric" placeholder="e.g. 1075000" class="input-field">
                <p v-if="creditErrors.premium" class="mt-1 text-xs text-tertiary-600">{{ creditErrors.premium }}</p>
              </div>
            </div>
            <div class="flex justify-end gap-2 pt-2">
              <button type="button" class="btn-ghost border border-secondary-100" :disabled="uploadingCreditNote" @click="creditOpen = false">Cancel</button>
              <button type="submit" class="btn-primary gap-2" :disabled="uploadingCreditNote">
                <Loader2 v-if="uploadingCreditNote" class="size-4 animate-spin" />
                Upload
              </button>
            </div>
          </form>
        </DialogContent>
      </DialogPortal>
    </DialogRoot>

    <!-- Validate (examine) result -->
    <DialogRoot v-model:open="examineOpen">
      <DialogPortal>
        <DialogOverlay :class="overlayClass" />
        <DialogContent
          class="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-3xl border border-secondary-100 bg-card p-6 shadow-2xl focus:outline-none data-[state=open]:animate-scale-in"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="flex items-start gap-3">
              <div :class="['flex size-11 shrink-0 items-center justify-center rounded-2xl', examineIssues ? 'bg-tertiary-50' : 'bg-primary-100']">
                <AlertTriangle v-if="examineIssues" class="size-5 text-tertiary-600" />
                <ShieldCheck v-else class="size-5 text-primary-700" />
              </div>
              <div class="min-w-0">
                <DialogTitle class="text-base font-bold text-secondary-900">Fleet validation result</DialogTitle>
                <DialogDescription class="mt-1 flex flex-wrap items-center gap-2 text-sm text-secondary-600">
                  <span>{{ examineIssues ? `${examineIssues} issue${examineIssues === 1 ? '' : 's'} found` : 'No issues found' }}</span>
                  <span v-if="examineResult?.status" :class="['inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold', fleetStatusClass(examineResult.status)]">
                    {{ humanize(examineResult.status) }}
                  </span>
                </DialogDescription>
              </div>
            </div>
            <button type="button" class="inline-flex size-8 items-center justify-center rounded-lg text-secondary-500 hover:bg-secondary-100" aria-label="Close" @click="examineOpen = false">
              <X class="size-4" />
            </button>
          </div>
          <dl v-if="examineResult" class="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <div v-for="t in SUMMARY_TILES" :key="t.key" class="rounded-2xl bg-secondary-50 px-3 py-2">
              <dt class="text-[11px] font-semibold uppercase tracking-wider text-secondary-500">{{ t.label }}</dt>
              <dd :class="['mt-0.5 text-xl font-bold tabular-nums', t.tone]">{{ examineResult.summary?.[t.key] ?? 0 }}</dd>
            </div>
          </dl>
          <div class="mt-6 flex justify-end">
            <button type="button" class="btn-primary" @click="examineOpen = false">Done</button>
          </div>
        </DialogContent>
      </DialogPortal>
    </DialogRoot>

    <!-- Generate confirm -->
    <DialogRoot v-model:open="generateOpen">
      <DialogPortal>
        <DialogOverlay :class="overlayClass" />
        <DialogContent
          class="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-3xl border border-secondary-100 bg-card p-6 shadow-2xl focus:outline-none data-[state=open]:animate-scale-in"
          @escape-key-down="(e: Event) => generating && e.preventDefault()"
          @pointer-down-outside="(e: Event) => generating && e.preventDefault()"
        >
          <div class="flex items-start gap-3">
            <div class="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary-100">
              <Sparkles class="size-5 text-primary-700" />
            </div>
            <div class="min-w-0">
              <DialogTitle class="text-base font-bold text-secondary-900">Generate fleet policy?</DialogTitle>
              <DialogDescription class="mt-1 text-sm text-secondary-600">
                Policies will be generated for the eligible vehicles in this batch.
              </DialogDescription>
            </div>
          </div>
          <dl v-if="batch" class="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-secondary-50 p-3 text-center">
            <div>
              <dt class="text-[11px] text-secondary-500">Total</dt>
              <dd class="text-lg font-bold text-secondary-900">{{ batch.summary.total_records }}</dd>
            </div>
            <div>
              <dt class="text-[11px] text-secondary-500">Eligible</dt>
              <dd class="text-lg font-bold text-primary-700">{{ batch.summary.eligible }}</dd>
            </div>
            <div>
              <dt class="text-[11px] text-secondary-500">With issues</dt>
              <dd class="text-lg font-bold text-tertiary-600">
                {{ batch.summary.pending_documents + batch.summary.nin_failed + batch.summary.data_errors + batch.summary.duplicates }}
              </dd>
            </div>
          </dl>
          <p v-if="batch && batch.summary.eligible === 0" class="mt-3 flex gap-2 text-xs text-warning">
            <AlertTriangle class="mt-0.5 size-3.5 shrink-0" />
            No records are marked eligible yet. Generation may fail until documents and NIN checks are complete.
          </p>
          <div class="mt-6 flex justify-end gap-2">
            <button type="button" class="btn-ghost border border-secondary-100" :disabled="generating" @click="generateOpen = false">Cancel</button>
            <button type="button" class="btn-primary gap-2" :disabled="generating" @click="confirmGenerate">
              <Loader2 v-if="generating" class="size-4 animate-spin" />
              Generate
            </button>
          </div>
        </DialogContent>
      </DialogPortal>
    </DialogRoot>
  </div>
</template>
