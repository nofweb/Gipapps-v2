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
} from 'lucide-vue-next'
import { useFleetStore } from '~/stores/motor/fleet'
import type { FleetRecord } from '~/types/fleet'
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
const { record, recordLoading, recordError, savingRecordId, uploadingDocsRecordId } = storeToRefs(fleet)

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
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>

    <MotorFleetRecordEditDialog v-model:record="editTarget" :fleet-batch-id="batchUuid" />
    <MotorFleetRecordDocumentsDialog v-model:record="docsTarget" :fleet-batch-id="batchUuid" />
  </div>
</template>
