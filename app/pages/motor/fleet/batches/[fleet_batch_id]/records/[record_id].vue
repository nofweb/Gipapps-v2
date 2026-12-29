<script setup lang="ts">
import { storeToRefs } from 'pinia'
import {
  ArrowLeft,
  RefreshCw,
  AlertTriangle,
  Pencil,
  Paperclip,
  Car,
  User,
  FileText,
  ShieldCheck,
  CheckCircle2,
  Loader2,
  X,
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
import { toast } from 'vue3-toastify'
import { useFleetStore } from '~/stores/motor/fleet'
import type { FleetRecord, FleetDocument } from '~/types/fleet'
import { humanize, fleetStatusClass, fleetErrorText, fleetDocName, fleetRecordFromDetail } from '~/utils/fleet'
import { formatNaira, formatDate } from '~/utils/format'

definePageMeta({ layout: 'default', middleware: 'auth' })

const route = useRoute()

function param(raw: unknown): string {
  const v = Array.isArray(raw) ? raw[0] : raw
  return v && v !== 'undefined' && v !== 'null' ? String(v) : ''
}

/** /motor/fleet/batches/{batch_uuid}/records/{record_id} */
const batchUuid = computed(() => param(route.params.fleet_batch_id))
const recordId = computed(() => param(route.params.record_id))
const backTo = computed(() => {
  const page = Number(param(route.query.page)) || 1
  return {
    path: `/motor/fleet/batches/${batchUuid.value}`,
    query: page > 1 ? { page: String(page) } : undefined,
  }
})

if (!batchUuid.value || !recordId.value) await navigateTo('/motor/fleet/batches', { replace: true })

const fleet = useFleetStore()
const { record, recordLoading, recordError, savingRecordId, uploadingDocsRecordId, reviewingDocumentId } = storeToRefs(fleet)

async function load() {
  if (!batchUuid.value || !recordId.value) return
  await fleet.fetchRecord(batchUuid.value, recordId.value).catch(() => {})
}

// Don't flash another vehicle while this one loads.
if (record.value?.record_id !== recordId.value) record.value = null
await load()

const d = computed(() => record.value?.data ?? {})

const holderName = computed(() => {
  if (d.value.holder_type === 'corporate' || d.value.company_name) return d.value.company_name || record.value?.owner_name || '—'
  return [d.value.first_name, d.value.surname].filter(Boolean).join(' ') || record.value?.owner_name || '—'
})

const hasIssues = computed(() => !!record.value && (record.value.errors?.length > 0 || !!record.value.generation_error))

/** Rows for the detail cards; empty values show as "—". */
type Row = { label: string; value: string | number | null | undefined; mono?: boolean; upper?: boolean }

const holderRows = computed<Row[]>(() => [
  { label: 'Holder type', value: humanize(d.value.holder_type) },
  { label: 'Email', value: d.value.email },
  { label: 'Phone number', value: d.value.phone_number },
  { label: 'Address', value: d.value.contact_address },
  { label: 'Identification', value: d.value.identification?.toUpperCase() },
  { label: 'ID number', value: d.value.id_number, mono: true },
])

const vehicleRows = computed<Row[]>(() => [
  { label: 'Registration number', value: d.value.registration_number, upper: true },
  { label: 'Chassis number', value: d.value.chasis_number, mono: true, upper: true },
  { label: 'Engine number', value: d.value.engine_number, mono: true, upper: true },
  { label: 'Vehicle type', value: d.value.vehicle_type },
  { label: 'Colour', value: d.value.vehicle_color },
  { label: 'Year of make', value: d.value.year_of_make },
  { label: 'Engine capacity', value: d.value.engine_capacity },
  { label: 'Purpose', value: d.value.vehicle_purpose },
])

const coverRows = computed<Row[]>(() => [
  { label: 'Variant', value: d.value.variance },
  { label: 'Vehicle value', value: formatNaira(d.value.car_value) },
  { label: 'Policy type', value: d.value.policy_type },
  { label: 'Premium type', value: humanize(d.value.premium_type?.toLowerCase()) },
  { label: 'Sector', value: d.value.sector },
  { label: 'Channel', value: d.value.channel },
  { label: 'State', value: d.value.state_id },
  { label: 'Local government', value: d.value.local_government_id },
])

function show(v: Row['value']) {
  return v === null || v === undefined || v === '' ? '—' : v
}

// Dialogs take the flattened record shape.
const editTarget = ref<FleetRecord | null>(null)
const docsTarget = ref<FleetRecord | null>(null)
function openEdit() { if (record.value) editTarget.value = fleetRecordFromDetail(record.value) }
function openDocs() { if (record.value) docsTarget.value = fleetRecordFromDetail(record.value) }

// ── Accept document (PUT /motor/fleet/documents/{document_id}/review) ─
const acceptTarget = ref<FleetDocument | null>(null)
const acceptNote = ref('')
const acceptOpen = computed({
  get: () => acceptTarget.value !== null,
  set: (v: boolean) => { if (!v && reviewingDocumentId.value === null) acceptTarget.value = null },
})

function docId(doc: FleetDocument): number | null {
  const raw = doc.document_id ?? doc.id
  const n = Number(raw)
  return raw != null && raw !== '' && Number.isFinite(n) ? n : null
}

function isAccepted(doc: FleetDocument) {
  return ['accepted', 'approved'].includes(String(doc.status ?? '').toLowerCase())
}

/** Documents that can still be accepted. */
const pendingDocs = computed(() => (record.value?.documents ?? []).filter(doc => !isAccepted(doc) && docId(doc) !== null))

/** Header button: opens the dialog on the first pending document (pick another inside). */
function openAcceptFromHeader() {
  const first = pendingDocs.value[0]
  if (first) openAccept(first)
}

function openAccept(doc: FleetDocument) {
  acceptNote.value = ''
  acceptTarget.value = doc
}

async function confirmAccept() {
  const doc = acceptTarget.value
  const id = doc ? docId(doc) : null
  if (!doc || id === null) return
  try {
    await fleet.reviewDocument(id, { status: 'accepted', note: acceptNote.value.trim() })
    toast.success(`${String(doc.type ?? 'Document').toUpperCase()} document accepted`)
    acceptTarget.value = null
    await load()
  }
  catch {
    // Error toast is shown by the axios interceptor.
  }
}
</script>

<template>
  <div class="space-y-6 animate-fade-in">
    <!-- Header -->
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div>
        <NuxtLink :to="backTo" class="inline-flex items-center gap-1 text-xs font-semibold text-secondary-500 hover:text-secondary-800">
          <ArrowLeft class="size-3.5" /> Back to batch
        </NuxtLink>
        <h1 class="mt-2 text-2xl font-bold uppercase text-secondary-900 sm:text-3xl">
          {{ d.registration_number || 'Fleet vehicle' }}
        </h1>
        <div v-if="record" class="mt-1 flex flex-wrap items-center gap-2">
          <span class="text-xs text-secondary-500">Row {{ record.row_number }}</span>
          <span :class="['inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold', fleetStatusClass(record.status)]">
            {{ humanize(record.status) }}
          </span>
        </div>
      </div>
      <div v-if="record" class="flex flex-wrap gap-2">
        <button type="button" class="btn-ghost border border-secondary-100 text-sm gap-2" :disabled="recordLoading" @click="load">
          <RefreshCw :class="['size-4', recordLoading && 'animate-spin']" />
          Refresh
        </button>
        <button
          type="button"
          class="btn-ghost border border-secondary-100 text-sm gap-2"
          :disabled="uploadingDocsRecordId !== null"
          @click="openDocs"
        >
          <Paperclip class="size-4" />
          Upload documents
        </button>
        <button
          type="button"
          class="btn-outline text-sm gap-2"
          :disabled="reviewingDocumentId !== null || pendingDocs.length === 0"
          :title="pendingDocs.length === 0 ? (record.documents?.length ? 'All documents are accepted' : 'No documents uploaded yet') : 'Accept document'"
          @click="openAcceptFromHeader"
        >
          <Loader2 v-if="reviewingDocumentId !== null" class="size-4 animate-spin" />
          <CheckCircle2 v-else class="size-4" />
          Accept document
          <span v-if="pendingDocs.length" class="rounded-full bg-primary-100 px-1.5 text-[11px] font-bold text-primary-700">{{ pendingDocs.length }}</span>
        </button>
        <button type="button" class="btn-primary text-sm gap-2" :disabled="savingRecordId !== null" @click="openEdit">
          <Pencil class="size-4" />
          Edit record
        </button>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="recordLoading && !record" class="grid gap-6 lg:grid-cols-3">
      <div v-for="i in 3" :key="i" class="card space-y-3 p-6">
        <div class="h-4 w-1/3 animate-pulse rounded bg-secondary-100" />
        <div class="h-4 w-2/3 animate-pulse rounded bg-secondary-100" />
        <div class="h-4 w-1/2 animate-pulse rounded bg-secondary-100" />
      </div>
    </div>

    <!-- Error -->
    <div v-else-if="!record" class="card flex flex-col items-center gap-3 px-6 py-16 text-center">
      <div class="flex size-12 items-center justify-center rounded-full bg-tertiary-50">
        <AlertTriangle class="size-6 text-tertiary-500" />
      </div>
      <p class="text-sm font-semibold text-secondary-900">Couldn't load this vehicle</p>
      <p class="max-w-md text-sm text-secondary-500">{{ recordError || 'Open it again from the batch\'s vehicle list.' }}</p>
      <div class="mt-2 flex gap-2">
        <button type="button" class="btn-outline text-sm gap-2" @click="load">
          <RefreshCw class="size-4" /> Try again
        </button>
        <NuxtLink :to="backTo" class="btn-ghost border border-secondary-100 text-sm gap-2">
          <ArrowLeft class="size-4" /> Back to batch
        </NuxtLink>
      </div>
    </div>

    <template v-else>
      <!-- Issues -->
      <div v-if="hasIssues" class="rounded-2xl border border-tertiary-200 bg-tertiary-50 p-4">
        <p class="flex items-center gap-2 text-sm font-semibold text-tertiary-700">
          <AlertTriangle class="size-4" /> This vehicle needs attention
        </p>
        <ul class="mt-2 space-y-1 pl-6 text-sm text-tertiary-700">
          <li v-for="(e, i) in record.errors" :key="i" class="list-disc">{{ fleetErrorText(e) }}</li>
          <li v-if="record.generation_error" class="list-disc">{{ record.generation_error }}</li>
        </ul>
      </div>

      <!-- Status strip -->
      <div class="card grid grid-cols-1 divide-y divide-secondary-100 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div class="flex items-center justify-between gap-3 px-5 py-4">
          <span class="text-sm text-secondary-500">Record</span>
          <span :class="['inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold', fleetStatusClass(record.status)]">{{ humanize(record.status) }}</span>
        </div>
        <div class="flex items-center justify-between gap-3 px-5 py-4">
          <span class="text-sm text-secondary-500">Documents</span>
          <span :class="['inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold', fleetStatusClass(record.document_status)]">{{ humanize(record.document_status) }}</span>
        </div>
        <div class="flex items-center justify-between gap-3 px-5 py-4">
          <span class="text-sm text-secondary-500">NIN</span>
          <span :class="['inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold', fleetStatusClass(record.nin_status)]">{{ humanize(record.nin_status) }}</span>
        </div>
      </div>

      <div class="grid gap-6 lg:grid-cols-3">
        <!-- Policyholder -->
        <div class="card p-6">
          <div class="flex items-center gap-2">
            <User class="size-4 text-secondary-500" />
            <h2 class="text-sm font-semibold uppercase tracking-wider text-secondary-500">Policyholder</h2>
          </div>
          <p class="mt-3 text-lg font-semibold capitalize text-secondary-900">{{ holderName }}</p>
          <dl class="mt-4 space-y-3 text-sm">
            <div v-for="r in holderRows" :key="r.label">
              <dt class="text-secondary-500">{{ r.label }}</dt>
              <dd :class="['break-words font-medium text-secondary-900', r.mono && 'font-mono text-xs']">{{ show(r.value) }}</dd>
            </div>
          </dl>
        </div>

        <!-- Vehicle -->
        <div class="card p-6">
          <div class="flex items-center gap-2">
            <Car class="size-4 text-secondary-500" />
            <h2 class="text-sm font-semibold uppercase tracking-wider text-secondary-500">Vehicle</h2>
          </div>
          <dl class="mt-3 space-y-3 text-sm">
            <div>
              <dt class="text-secondary-500">Make</dt>
              <dd class="flex flex-wrap items-center gap-2 font-medium capitalize text-secondary-900">
                {{ d.vehicle_make || '—' }}
                <span
                  v-if="d.vehicle_make_match_status"
                  :class="['inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold normal-case', fleetStatusClass(d.vehicle_make_match_status)]"
                >{{ humanize(d.vehicle_make_match_status) }}</span>
              </dd>
              <dd v-if="d.vehicle_make_suggestion" class="text-xs text-secondary-500">Suggested: {{ d.vehicle_make_suggestion }}</dd>
            </div>
            <div>
              <dt class="text-secondary-500">Model</dt>
              <dd class="flex flex-wrap items-center gap-2 font-medium capitalize text-secondary-900">
                {{ d.vehicle_model || '—' }}
                <span
                  v-if="d.vehicle_model_match_status"
                  :class="['inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold normal-case', fleetStatusClass(d.vehicle_model_match_status)]"
                >{{ humanize(d.vehicle_model_match_status) }}</span>
              </dd>
              <dd v-if="d.vehicle_model_suggestion" class="text-xs text-secondary-500">Suggested: {{ d.vehicle_model_suggestion }}</dd>
            </div>
            <div v-for="r in vehicleRows" :key="r.label">
              <dt class="text-secondary-500">{{ r.label }}</dt>
              <dd :class="['break-all font-medium text-secondary-900', r.mono && 'font-mono text-xs', r.upper && 'uppercase']">{{ show(r.value) }}</dd>
            </div>
          </dl>
        </div>

        <!-- Cover -->
        <div class="card p-6">
          <div class="flex items-center gap-2">
            <ShieldCheck class="size-4 text-secondary-500" />
            <h2 class="text-sm font-semibold uppercase tracking-wider text-secondary-500">Cover</h2>
          </div>
          <dl class="mt-3 space-y-3 text-sm">
            <div v-for="r in coverRows" :key="r.label">
              <dt class="text-secondary-500">{{ r.label }}</dt>
              <dd class="font-medium text-secondary-900">{{ show(r.value) }}</dd>
            </div>
          </dl>
          <div v-if="!hasIssues" class="mt-4 flex items-center gap-2 text-xs text-primary-700">
            <CheckCircle2 class="size-4" /> No data errors
          </div>
        </div>
      </div>

      <!-- Documents -->
      <div class="card overflow-hidden">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-secondary-100 px-4 py-4">
          <div>
            <h2 class="text-base font-semibold text-secondary-900">Documents</h2>
            <p class="text-xs text-secondary-500">{{ record.documents?.length ?? 0 }} uploaded</p>
          </div>
          <button type="button" class="btn-ghost border border-secondary-100 text-sm gap-2" @click="openDocs">
            <Paperclip class="size-4" /> Upload documents
          </button>
        </div>
        <div v-if="!record.documents?.length" class="px-6 py-10 text-center text-sm text-secondary-500">
          No documents uploaded for this vehicle yet.
        </div>
        <div v-else class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead class="bg-secondary-50 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">
              <tr>
                <th class="px-4 py-3">Type</th>
                <th class="px-4 py-3">File</th>
                <th class="px-4 py-3">Status</th>
                <th class="px-4 py-3">Expires</th>
                <th class="px-4 py-3">Review note</th>
                <th class="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-secondary-100">
              <tr v-for="(doc, i) in record.documents" :key="doc.id ?? i">
                <td class="px-4 py-3 font-medium uppercase text-secondary-900">{{ doc.type || '—' }}</td>
                <td class="px-4 py-3">
                  <span class="flex items-center gap-2 text-secondary-700">
                    <FileText class="size-4 shrink-0 text-secondary-400" />
                    <span class="truncate">{{ fleetDocName(doc, i) }}</span>
                  </span>
                </td>
                <td class="px-4 py-3">
                  <span :class="['inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold', fleetStatusClass(doc.status)]">
                    {{ humanize(doc.status) }}
                  </span>
                </td>
                <td class="px-4 py-3 text-xs text-secondary-600">{{ doc.expires_at ? formatDate(doc.expires_at) : '—' }}</td>
                <td class="px-4 py-3 text-xs text-secondary-600">{{ doc.review_note || '—' }}</td>
                <td class="px-4 py-3">
                  <div class="flex justify-end">
                    <button
                      type="button"
                      class="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-primary-700 hover:bg-primary-50 cursor-pointer disabled:cursor-not-allowed disabled:text-secondary-300 disabled:hover:bg-transparent"
                      :title="isAccepted(doc) ? 'Already accepted' : 'Accept document'"
                      :disabled="isAccepted(doc) || docId(doc) === null || reviewingDocumentId === docId(doc)"
                      @click="openAccept(doc)"
                    >
                      <Loader2 v-if="reviewingDocumentId !== null && reviewingDocumentId === docId(doc)" class="size-4 animate-spin" />
                      <CheckCircle2 v-else class="size-4" />
                      {{ isAccepted(doc) ? 'Accepted' : 'Accept' }}
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>

    <MotorFleetRecordEditDialog v-model:record="editTarget" :fleet-batch-id="batchUuid" />
    <MotorFleetRecordDocumentsDialog v-model:record="docsTarget" :fleet-batch-id="batchUuid" />

    <!-- Accept document -->
    <DialogRoot v-model:open="acceptOpen">
      <DialogPortal>
        <DialogOverlay class="fixed inset-0 z-50 bg-secondary-900/50 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
        <DialogContent
          class="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-3xl border border-secondary-100 bg-card p-6 shadow-2xl focus:outline-none data-[state=open]:animate-scale-in"
          @escape-key-down="(e: Event) => reviewingDocumentId !== null && e.preventDefault()"
          @pointer-down-outside="(e: Event) => reviewingDocumentId !== null && e.preventDefault()"
        >
          <div class="flex items-start gap-3">
            <div class="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary-100">
              <CheckCircle2 class="size-5 text-primary-700" />
            </div>
            <div class="min-w-0 flex-1">
              <DialogTitle class="text-base font-bold text-secondary-900">Accept document?</DialogTitle>
              <DialogDescription class="mt-1 text-sm text-secondary-600">
                <template v-if="acceptTarget">
                  {{ String(acceptTarget.type ?? 'Document').toUpperCase() }} document for
                  <span class="font-semibold capitalize text-secondary-900">{{ holderName }}</span>
                  · <span class="uppercase">{{ d.registration_number || '—' }}</span>
                </template>
              </DialogDescription>
            </div>
            <DialogClose
              class="flex size-8 shrink-0 items-center justify-center rounded-xl text-secondary-500 hover:bg-secondary-100 hover:text-secondary-800 cursor-pointer disabled:opacity-50"
              aria-label="Close"
              :disabled="reviewingDocumentId !== null"
            >
              <X class="size-4" />
            </DialogClose>
          </div>

          <div v-if="pendingDocs.length > 1" class="mt-5">
            <p class="input-label">Document</p>
            <div class="space-y-2">
              <label
                v-for="(doc, i) in pendingDocs"
                :key="docId(doc) ?? i"
                :class="['flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-sm', acceptTarget === doc ? 'border-primary-500 bg-primary-50' : 'border-secondary-100 hover:bg-secondary-50']"
              >
                <input type="radio" name="accept-doc" class="accent-primary-600" :checked="acceptTarget === doc" @change="acceptTarget = doc">
                <span class="font-semibold uppercase text-secondary-900">{{ doc.type || 'Document' }}</span>
                <span class="truncate text-secondary-600">{{ fleetDocName(doc, i) }}</span>
                <span :class="['ml-auto inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold', fleetStatusClass(doc.status)]">{{ humanize(doc.status) }}</span>
              </label>
            </div>
          </div>

          <div class="mt-5">
            <label for="accept-note" class="input-label">Note <span class="font-normal text-secondary-400">(optional)</span></label>
            <textarea
              id="accept-note"
              v-model="acceptNote"
              rows="3"
              maxlength="500"
              placeholder="e.g. Document is clear and valid"
              class="input-field resize-none"
            />
          </div>

          <div class="mt-6 flex justify-end gap-2">
            <button type="button" class="btn-ghost border border-secondary-100" :disabled="reviewingDocumentId !== null" @click="acceptOpen = false">
              Cancel
            </button>
            <button type="button" class="btn-primary gap-2" :disabled="reviewingDocumentId !== null" @click="confirmAccept">
              <Loader2 v-if="reviewingDocumentId !== null" class="size-4 animate-spin" />
              Accept
            </button>
          </div>
        </DialogContent>
      </DialogPortal>
    </DialogRoot>
  </div>
</template>
