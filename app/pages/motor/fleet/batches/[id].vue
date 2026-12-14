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
  X,
  UploadCloud,
  FileText,
  ChevronLeft,
  ChevronRight,
  Info,
} from 'lucide-vue-next'
import {
  DialogRoot,
  DialogPortal,
  DialogOverlay,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from 'reka-ui'
import { useFleetStore } from '~/stores/motor/fleet'
import { useMotorStore } from '~/stores/motor'
import type { FleetRecord, FleetRecordUpdate, FleetBatchSummary, FleetDocument } from '~/types/fleet'
import { humanize, fleetStatusClass } from '~/utils/fleet'

definePageMeta({ layout: 'default', middleware: 'auth' })

const route = useRoute()
const batchId = computed(() => String(route.params.id))

const fleet = useFleetStore()
const motor = useMotorStore()
const { batch, batchLoading, batchError, savingRecordId, uploadingDocsRecordId, generating } = storeToRefs(fleet)
const { makes } = storeToRefs(motor)

// Don't flash a previous batch while loading this one.
if (batch.value?.fleet_batch_id !== batchId.value) batch.value = null
await fleet.fetchBatch(batchId.value).catch(() => {})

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

function errorText(e: FleetRecord['errors'][number]): string {
  if (typeof e === 'string') return e
  const msg = (e as { message?: unknown }).message
  if (typeof msg === 'string') return msg
  return Object.values(e).map(String).join(' ')
}

function docName(d: FleetDocument, i: number): string {
  const type = d.document_type ?? d.type
  return d.name ?? d.file_name ?? (type ? humanize(type) : `Document ${i + 1}`)
}

function docUrl(d: FleetDocument): string | undefined {
  return d.file_url ?? d.url
}

async function refresh() {
  await fleet.fetchBatch(batchId.value, currentPage.value).catch(() => {})
}

async function goToPage(p: number) {
  if (p < 1 || p > lastPage.value || p === currentPage.value) return
  await fleet.fetchBatch(batchId.value, p).catch(() => {})
}

// ── Edit record ──────────────────────────────────────────────────────
const editTarget = ref<FleetRecord | null>(null)
const editOpen = computed({
  get: () => editTarget.value !== null,
  set: (v: boolean) => { if (!v && savingRecordId.value === null) editTarget.value = null },
})
const form = reactive({
  owner_name: '',
  make_id: '' as string,
  make_name: '',
  model_id: '' as string,
  model_name: '',
  registration_number: '',
  chasis_number: '',
})
const formErrors = reactive<Record<string, string>>({})

const modelOptions = computed(() => (form.make_id ? motor.modelsFor(form.make_id) : []))

async function openEdit(r: FleetRecord) {
  editTarget.value = r
  for (const k of Object.keys(formErrors)) delete formErrors[k]
  Object.assign(form, {
    owner_name: r.owner_name ?? '',
    make_id: r.vehicle_make_id != null ? String(r.vehicle_make_id) : '',
    make_name: r.vehicle_make ?? '',
    model_id: r.vehicle_model_id != null ? String(r.vehicle_model_id) : '',
    model_name: r.vehicle_model ?? '',
    registration_number: r.registration_number ?? '',
    chasis_number: r.chasis_number ?? '',
  })
  await motor.fetchMakes().catch(() => {})
}

function onMakeChange() {
  const make = makes.value.find(m => String(m.id) === form.make_id)
  form.make_name = make?.name ?? ''
  form.model_id = ''
  form.model_name = ''
}

function onModelChange() {
  form.model_name = modelOptions.value.find(m => String(m.id) === form.model_id)?.name ?? ''
}

async function saveRecord() {
  const r = editTarget.value
  if (!r) return
  for (const k of Object.keys(formErrors)) delete formErrors[k]
  if (!form.owner_name.trim()) formErrors.owner_name = 'Owner name is required'
  if (!form.make_id) formErrors.make = 'Select a vehicle make'
  if (!form.model_id) formErrors.model = 'Select a vehicle model'
  if (!form.registration_number.trim()) formErrors.registration_number = 'Registration number is required'
  if (!form.chasis_number.trim()) formErrors.chasis_number = 'Chassis number is required'
  if (Object.keys(formErrors).length) return

  const payload: FleetRecordUpdate = {
    owner_name: form.owner_name.trim(),
    vehicle_make: form.make_name,
    vehicle_make_id: Number(form.make_id),
    vehicle_make_match_status: 'matched',
    vehicle_model: form.model_name,
    vehicle_model_id: Number(form.model_id),
    vehicle_model_match_status: 'matched',
    registration_number: form.registration_number.trim(),
    chasis_number: form.chasis_number.trim(),
    document_status: r.document_status,
    documents: r.documents ?? [],
  }
  try {
    await fleet.updateRecord(batchId.value, r.record_id, payload)
    editTarget.value = null
  }
  catch {
    // Error toast is shown by the axios interceptor.
  }
}

// ── Upload documents ────────────────────────────────────────────────
const docsTarget = ref<FleetRecord | null>(null)
const docsOpen = computed({
  get: () => docsTarget.value !== null,
  set: (v: boolean) => { if (!v && uploadingDocsRecordId.value === null) docsTarget.value = null },
})
const docFiles = ref<File[]>([])
const docError = ref<string | null>(null)
const docInput = ref<HTMLInputElement | null>(null)
const DOC_ACCEPT = '.pdf,.jpg,.jpeg,.png'
const DOC_MAX_MB = 5

function openDocs(r: FleetRecord) {
  docsTarget.value = r
  docFiles.value = []
  docError.value = null
}

function addDocs(e: Event) {
  const input = e.target as HTMLInputElement
  docError.value = null
  for (const f of Array.from(input.files ?? [])) {
    const ext = f.name.split('.').pop()?.toLowerCase() ?? ''
    if (!['pdf', 'jpg', 'jpeg', 'png'].includes(ext)) {
      docError.value = `${f.name}: only PDF, JPG or PNG files are allowed.`
      continue
    }
    if (f.size > DOC_MAX_MB * 1024 * 1024) {
      docError.value = `${f.name} is larger than ${DOC_MAX_MB}MB.`
      continue
    }
    docFiles.value.push(f)
  }
  input.value = ''
}

async function submitDocs() {
  const r = docsTarget.value
  if (!r || docFiles.value.length === 0) return
  try {
    await fleet.uploadRecordDocuments(batchId.value, r.record_id, docFiles.value)
    docsTarget.value = null
  }
  catch {
    // Error toast is shown by the axios interceptor.
  }
}

// ── Generate ─────────────────────────────────────────────────────────
const generateOpen = ref(false)

async function confirmGenerate() {
  try {
    await fleet.generate(batchId.value)
    generateOpen.value = false
  }
  catch {
    // Error toast is shown by the axios interceptor.
  }
}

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
          <span class="break-all font-mono text-xs text-secondary-500">{{ batchId }}</span>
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
          type="button"
          class="btn-primary text-sm gap-2"
          :disabled="!batch || generating || batch.status === 'generated'"
          @click="generateOpen = true"
        >
          <Loader2 v-if="generating" class="size-4 animate-spin" />
          <Sparkles v-else class="size-4" />
          Generate fleet policy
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
                <th class="px-4 py-3">NIN</th>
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
                      <AlertTriangle class="mt-0.5 size-3 shrink-0" /> {{ errorText(e) }}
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
                      <a v-if="docUrl(d)" :href="docUrl(d)" target="_blank" rel="noopener" class="text-primary-700 hover:underline">{{ docName(d, i) }}</a>
                      <span v-else class="text-secondary-600">{{ docName(d, i) }}</span>
                    </li>
                  </ul>
                </td>
                <td class="px-4 py-4">
                  <span :class="['inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold', fleetStatusClass(r.nin_status)]">
                    {{ humanize(r.nin_status) }}
                  </span>
                </td>
                <td class="px-4 py-4">
                  <div class="flex justify-end gap-1">
                    <button
                      type="button"
                      class="inline-flex size-8 items-center justify-center rounded-lg text-secondary-500 hover:bg-secondary-100 hover:text-secondary-800 cursor-pointer disabled:opacity-50"
                      title="Edit record"
                      aria-label="Edit record"
                      :disabled="savingRecordId === r.record_id"
                      @click="openEdit(r)"
                    >
                      <Pencil class="size-4" />
                    </button>
                    <button
                      type="button"
                      class="inline-flex size-8 items-center justify-center rounded-lg text-secondary-500 hover:bg-secondary-100 hover:text-secondary-800 cursor-pointer disabled:opacity-50"
                      title="Upload documents"
                      aria-label="Upload documents"
                      :disabled="uploadingDocsRecordId === r.record_id"
                      @click="openDocs(r)"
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

    <!-- Edit record dialog -->
    <DialogRoot v-model:open="editOpen">
      <DialogPortal>
        <DialogOverlay :class="overlayClass" />
        <DialogContent
          class="fixed left-1/2 top-1/2 z-50 max-h-[calc(100vh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl border border-secondary-100 bg-card shadow-2xl focus:outline-none data-[state=open]:animate-scale-in"
        >
          <div class="relative bg-gradient-to-br from-primary-100 to-primary-50 px-6 pt-6 pb-5">
            <DialogTitle class="text-lg font-bold text-secondary-900">Edit record</DialogTitle>
            <DialogDescription class="mt-0.5 text-xs text-secondary-600">
              Row {{ editTarget?.row_number }} · correct the vehicle details for this record.
            </DialogDescription>
            <DialogClose
              class="absolute right-3 top-3 flex size-8 items-center justify-center rounded-xl text-secondary-500 hover:bg-card/60 hover:text-secondary-800 cursor-pointer disabled:opacity-50"
              aria-label="Close"
              :disabled="savingRecordId !== null"
            >
              <X class="size-4" />
            </DialogClose>
          </div>

          <form class="space-y-4 px-6 py-5" novalidate @submit.prevent="saveRecord">
            <div
              v-if="editTarget && (editTarget.vehicle_make_suggestion || editTarget.vehicle_model_suggestion)"
              class="flex gap-2 rounded-xl bg-warning/10 px-3 py-2 text-xs text-secondary-700"
            >
              <Info class="mt-0.5 size-3.5 shrink-0 text-warning" />
              <span>
                Uploaded as "{{ editTarget.vehicle_make }} {{ editTarget.vehicle_model }}".
                <template v-if="editTarget.vehicle_make_suggestion">Suggested make: <b>{{ editTarget.vehicle_make_suggestion }}</b>. </template>
                <template v-if="editTarget.vehicle_model_suggestion">Suggested model: <b>{{ editTarget.vehicle_model_suggestion }}</b>.</template>
              </span>
            </div>

            <div>
              <label for="fr-owner" class="input-label">Owner name</label>
              <input id="fr-owner" v-model="form.owner_name" type="text" class="input-field">
              <p v-if="formErrors.owner_name" class="mt-1 text-xs text-tertiary-600">{{ formErrors.owner_name }}</p>
            </div>
            <div class="grid gap-4 sm:grid-cols-2">
              <div>
                <label for="fr-make" class="input-label">Vehicle make</label>
                <select id="fr-make" v-model="form.make_id" class="input-field cursor-pointer" :disabled="motor.makesLoading" @change="onMakeChange">
                  <option value="" disabled>{{ motor.makesLoading ? 'Loading…' : 'Select make' }}</option>
                  <option v-for="m in makes" :key="m.id" :value="String(m.id)">{{ m.name }}</option>
                </select>
                <p v-if="formErrors.make" class="mt-1 text-xs text-tertiary-600">{{ formErrors.make }}</p>
              </div>
              <div>
                <label for="fr-model" class="input-label">Vehicle model</label>
                <select id="fr-model" v-model="form.model_id" class="input-field cursor-pointer" :disabled="!form.make_id" @change="onModelChange">
                  <option value="" disabled>Select model</option>
                  <option v-for="m in modelOptions" :key="m.id" :value="String(m.id)">{{ m.name }}</option>
                </select>
                <p v-if="formErrors.model" class="mt-1 text-xs text-tertiary-600">{{ formErrors.model }}</p>
              </div>
            </div>
            <div class="grid gap-4 sm:grid-cols-2">
              <div>
                <label for="fr-reg" class="input-label">Registration number</label>
                <input id="fr-reg" v-model="form.registration_number" type="text" class="input-field uppercase">
                <p v-if="formErrors.registration_number" class="mt-1 text-xs text-tertiary-600">{{ formErrors.registration_number }}</p>
              </div>
              <div>
                <label for="fr-chassis" class="input-label">Chassis number</label>
                <input id="fr-chassis" v-model="form.chasis_number" type="text" class="input-field uppercase">
                <p v-if="formErrors.chasis_number" class="mt-1 text-xs text-tertiary-600">{{ formErrors.chasis_number }}</p>
              </div>
            </div>

            <div class="flex justify-end gap-2 pt-2">
              <button type="button" class="btn-ghost border border-secondary-100" :disabled="savingRecordId !== null" @click="editOpen = false">Cancel</button>
              <button type="submit" class="btn-primary gap-2" :disabled="savingRecordId !== null">
                <Loader2 v-if="savingRecordId !== null" class="size-4 animate-spin" />
                Save record
              </button>
            </div>
          </form>
        </DialogContent>
      </DialogPortal>
    </DialogRoot>

    <!-- Upload documents dialog -->
    <DialogRoot v-model:open="docsOpen">
      <DialogPortal>
        <DialogOverlay :class="overlayClass" />
        <DialogContent
          class="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-3xl border border-secondary-100 bg-card p-6 shadow-2xl focus:outline-none data-[state=open]:animate-scale-in"
        >
          <DialogTitle class="text-base font-bold text-secondary-900">Upload documents</DialogTitle>
          <DialogDescription class="mt-1 text-sm text-secondary-600">
            Row {{ docsTarget?.row_number }} · <span class="uppercase">{{ docsTarget?.registration_number }}</span>. PDF, JPG or PNG, up to {{ DOC_MAX_MB }}MB each.
          </DialogDescription>

          <button
            type="button"
            class="mt-4 flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-secondary-200 px-4 py-6 text-center hover:border-primary/60 hover:bg-secondary-50 cursor-pointer"
            @click="docInput?.click()"
          >
            <UploadCloud class="size-6 text-primary-700" />
            <span class="text-sm font-semibold text-secondary-900">Choose files</span>
          </button>
          <input ref="docInput" type="file" multiple :accept="DOC_ACCEPT" class="hidden" @change="addDocs">
          <p v-if="docError" class="mt-2 text-xs text-tertiary-600">{{ docError }}</p>

          <ul v-if="docFiles.length" class="mt-3 space-y-2">
            <li v-for="(f, i) in docFiles" :key="`${f.name}-${i}`" class="flex items-center gap-2 rounded-xl bg-secondary-50 px-3 py-2">
              <FileText class="size-4 shrink-0 text-secondary-500" />
              <span class="min-w-0 flex-1 truncate text-sm text-secondary-800">{{ f.name }}</span>
              <button
                type="button"
                class="flex size-6 items-center justify-center rounded-md text-secondary-500 hover:bg-secondary-100 cursor-pointer"
                aria-label="Remove"
                :disabled="uploadingDocsRecordId !== null"
                @click="docFiles.splice(i, 1)"
              >
                <X class="size-3.5" />
              </button>
            </li>
          </ul>

          <div class="mt-6 flex justify-end gap-2">
            <button type="button" class="btn-ghost border border-secondary-100" :disabled="uploadingDocsRecordId !== null" @click="docsOpen = false">Cancel</button>
            <button type="button" class="btn-primary gap-2" :disabled="docFiles.length === 0 || uploadingDocsRecordId !== null" @click="submitDocs">
              <Loader2 v-if="uploadingDocsRecordId !== null" class="size-4 animate-spin" />
              Upload
            </button>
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
