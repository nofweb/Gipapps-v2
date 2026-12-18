<script setup lang="ts">
import { storeToRefs } from 'pinia'
import {
  FolderOpen,
  RefreshCw,
  AlertTriangle,
  Inbox,
  Eye,
  Download,
  Loader2,
  Search,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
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
import type { FleetDocumentRow } from '~/types/fleet'
import { humanize, fleetStatusClass } from '~/utils/fleet'
import { formatDate } from '~/utils/format'

definePageMeta({ layout: 'default', middleware: 'auth' })

const fleet = useFleetStore()
const {
  documents,
  documentsLoading,
  documentsError,
  documentsPage,
  documentsLastPage,
  documentsTotal,
  downloadingDocumentId,
  reviewingDocumentId,
} = storeToRefs(fleet)

await fleet.fetchDocuments(1).catch(() => {})

// ── Filters (client-side, current page) ─────────────────────────────
const query = ref('')
const typeFilter = ref('')
const statusFilter = ref('')

const typeOptions = computed(() => [...new Set(documents.value.map(d => d.document_type).filter(Boolean))])
const statusOptions = computed(() => [...new Set(documents.value.map(d => d.status).filter(Boolean))])

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase()
  return documents.value.filter((d) => {
    if (typeFilter.value && d.document_type !== typeFilter.value) return false
    if (statusFilter.value && d.status !== statusFilter.value) return false
    if (!q) return true
    return [d.owner_name, d.registration_number, d.chasis_number]
      .filter(Boolean)
      .some(v => String(v).toLowerCase().includes(q))
  })
})

function vehicleLink(d: FleetDocumentRow) {
  return `/motor/fleet/batches/${d.fleet_batch_id}/records/${d.record_id}`
}

async function download(d: FleetDocumentRow) {
  await fleet.downloadDocument(d).catch(() => {})
}

// ── Approve ──────────────────────────────────────────────────────────
const approveTarget = ref<FleetDocumentRow | null>(null)
const approveNote = ref('')
const approveOpen = computed({
  get: () => approveTarget.value !== null,
  set: (v: boolean) => { if (!v && reviewingDocumentId.value === null) approveTarget.value = null },
})

function isApproved(d: FleetDocumentRow) {
  return ['accepted', 'approved'].includes((d.status ?? '').toLowerCase())
}

function openApprove(d: FleetDocumentRow) {
  approveNote.value = ''
  approveTarget.value = d
}

async function confirmApprove() {
  const d = approveTarget.value
  if (!d) return
  try {
    await fleet.reviewDocument(d.document_id, { status: 'accepted', note: approveNote.value.trim() })
    toast.success(`${d.document_type.toUpperCase()} document approved`)
    approveTarget.value = null
  }
  catch {
    // Error toast is shown by the axios interceptor.
  }
}

async function refresh() {
  await fleet.fetchDocuments(documentsPage.value).catch(() => {})
}

async function goToPage(p: number) {
  if (p < 1 || p > documentsLastPage.value || p === documentsPage.value) return
  await fleet.fetchDocuments(p).catch(() => {})
}
</script>

<template>
  <div class="space-y-6 animate-fade-in">
    <!-- Header -->
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div class="flex items-start gap-4">
        <div class="flex size-12 items-center justify-center rounded-2xl bg-primary-100">
          <FolderOpen class="size-6 text-primary-700" />
        </div>
        <div>
          <p class="text-xs font-semibold uppercase tracking-widest text-secondary-500">
            Comprehensive · Fleet service
          </p>
          <h1 class="mt-1 text-2xl font-bold text-secondary-900 sm:text-3xl">Documents</h1>
          <p class="mt-1 max-w-xl text-sm text-secondary-500">
            Identity documents (NIN or CAC) uploaded for vehicles across your fleet batches.
          </p>
        </div>
      </div>
      <button
        type="button"
        class="btn-ghost border border-secondary-100 text-sm gap-2"
        :disabled="documentsLoading"
        @click="refresh"
      >
        <RefreshCw :class="['size-4', documentsLoading && 'animate-spin']" />
        Refresh
      </button>
    </div>

    <div class="card overflow-hidden">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-secondary-100 px-4 py-4">
        <div>
          <h2 class="text-base font-semibold text-secondary-900">Uploaded documents</h2>
          <p class="text-xs text-secondary-500">{{ documentsTotal }} total</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <div class="relative">
            <Search class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-secondary-400" />
            <input
              v-model="query"
              type="search"
              placeholder="Search owner, reg or chassis"
              class="h-9 w-64 rounded-xl border border-secondary-200 bg-card pl-9 pr-3 text-sm text-foreground placeholder:text-secondary-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/40"
            >
          </div>
          <select
            v-model="typeFilter"
            class="h-9 rounded-xl border border-secondary-200 bg-card px-3 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/40 cursor-pointer"
          >
            <option value="">All types</option>
            <option v-for="t in typeOptions" :key="t" :value="t">{{ t.toUpperCase() }}</option>
          </select>
          <select
            v-model="statusFilter"
            class="h-9 rounded-xl border border-secondary-200 bg-card px-3 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/40 cursor-pointer"
          >
            <option value="">All statuses</option>
            <option v-for="s in statusOptions" :key="s" :value="s">{{ humanize(s) }}</option>
          </select>
        </div>
      </div>

      <!-- Loading -->
      <div v-if="documentsLoading && documents.length === 0" class="divide-y divide-secondary-100">
        <div v-for="i in 5" :key="i" class="grid grid-cols-12 gap-4 px-4 py-4">
          <div class="col-span-3 h-4 animate-pulse rounded bg-secondary-100" />
          <div class="col-span-3 h-4 animate-pulse rounded bg-secondary-100" />
          <div class="col-span-2 h-4 animate-pulse rounded bg-secondary-100" />
          <div class="col-span-2 h-4 animate-pulse rounded bg-secondary-100" />
          <div class="col-span-2 h-4 animate-pulse rounded bg-secondary-100" />
        </div>
      </div>

      <!-- Error -->
      <div v-else-if="documentsError" class="flex flex-col items-center gap-3 px-6 py-16 text-center">
        <div class="flex size-12 items-center justify-center rounded-full bg-tertiary-50">
          <AlertTriangle class="size-6 text-tertiary-500" />
        </div>
        <p class="text-sm font-semibold text-secondary-900">Couldn't load documents</p>
        <p class="max-w-md text-sm text-secondary-500">{{ documentsError }}</p>
        <button type="button" class="btn-outline text-sm mt-2 gap-2" @click="refresh">
          <RefreshCw class="size-4" /> Try again
        </button>
      </div>

      <!-- Empty -->
      <div v-else-if="filtered.length === 0" class="flex flex-col items-center gap-3 px-6 py-16 text-center">
        <div class="flex size-12 items-center justify-center rounded-full bg-secondary-100">
          <Inbox class="size-6 text-secondary-500" />
        </div>
        <template v-if="documents.length === 0">
          <p class="text-sm font-semibold text-secondary-900">No documents yet</p>
          <p class="max-w-md text-sm text-secondary-500">Documents you upload for fleet vehicles will appear here.</p>
          <NuxtLink to="/motor/fleet/batches" class="btn-primary text-sm mt-2">Go to fleet batches</NuxtLink>
        </template>
        <template v-else>
          <p class="text-sm font-semibold text-secondary-900">No matches</p>
          <p class="max-w-md text-sm text-secondary-500">No documents match your search or filters.</p>
        </template>
      </div>

      <!-- Table -->
      <div v-else class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead class="bg-secondary-50 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">
            <tr>
              <th class="px-4 py-3">Type</th>
              <th class="px-4 py-3">Owner</th>
              <th class="px-4 py-3">Reg / Chassis</th>
              <th class="px-4 py-3">Status</th>
              <th class="px-4 py-3">Expires</th>
              <th class="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-secondary-100">
            <tr v-for="d in filtered" :key="d.document_id" class="transition-colors hover:bg-secondary-50/50">
              <td class="px-4 py-4">
                <span class="inline-flex rounded-full bg-secondary-100 px-2.5 py-0.5 text-xs font-semibold uppercase text-secondary-700">
                  {{ d.document_type }}
                </span>
              </td>
              <td class="px-4 py-4 font-medium capitalize text-secondary-900">{{ d.owner_name || '—' }}</td>
              <td class="px-4 py-4">
                <p class="font-medium uppercase text-secondary-900">{{ d.registration_number || '—' }}</p>
                <p class="font-mono text-xs uppercase text-secondary-500">{{ d.chasis_number || '—' }}</p>
              </td>
              <td class="px-4 py-4">
                <span :class="['inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold', fleetStatusClass(d.status)]">
                  {{ humanize(d.status) }}
                </span>
              </td>
              <td class="px-4 py-4 text-xs text-secondary-600">{{ d.expires_at ? formatDate(d.expires_at) : '—' }}</td>
              <td class="px-4 py-4">
                <div class="flex justify-end gap-1">
                  <NuxtLink
                    :to="vehicleLink(d)"
                    class="inline-flex size-8 items-center justify-center rounded-lg text-secondary-500 hover:bg-secondary-100 hover:text-secondary-800 cursor-pointer"
                    title="View vehicle"
                    aria-label="View vehicle"
                  >
                    <Eye class="size-4" />
                  </NuxtLink>
                  <button
                    type="button"
                    class="inline-flex size-8 items-center justify-center rounded-lg text-primary-700 hover:bg-primary-50 cursor-pointer disabled:cursor-not-allowed disabled:text-secondary-300 disabled:hover:bg-transparent"
                    :title="isApproved(d) ? 'Already approved' : 'Approve document'"
                    :aria-label="isApproved(d) ? 'Already approved' : 'Approve document'"
                    :disabled="isApproved(d) || reviewingDocumentId === d.document_id"
                    @click="openApprove(d)"
                  >
                    <Loader2 v-if="reviewingDocumentId === d.document_id" class="size-4 animate-spin" />
                    <CheckCircle2 v-else class="size-4" />
                  </button>
                  <button
                    type="button"
                    class="inline-flex size-8 items-center justify-center rounded-lg text-secondary-500 hover:bg-secondary-100 hover:text-secondary-800 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                    title="Download document"
                    aria-label="Download document"
                    :disabled="downloadingDocumentId === d.document_id"
                    @click="download(d)"
                  >
                    <Loader2 v-if="downloadingDocumentId === d.document_id" class="size-4 animate-spin" />
                    <Download v-else class="size-4" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Pagination -->
      <div
        v-if="documents.length > 0 && documentsLastPage > 1"
        class="flex flex-wrap items-center justify-between gap-3 border-t border-secondary-100 px-4 py-4"
      >
        <p class="text-xs text-secondary-500">
          Page <span class="font-semibold text-secondary-900">{{ documentsPage }}</span>
          of <span class="font-semibold text-secondary-900">{{ documentsLastPage }}</span>
        </p>
        <div class="flex gap-2">
          <button type="button" class="btn-ghost border border-secondary-100 text-sm" :disabled="documentsLoading || documentsPage <= 1" @click="goToPage(documentsPage - 1)">
            <ChevronLeft class="size-4" /> Previous
          </button>
          <button type="button" class="btn-ghost border border-secondary-100 text-sm" :disabled="documentsLoading || documentsPage >= documentsLastPage" @click="goToPage(documentsPage + 1)">
            Next <ChevronRight class="size-4" />
          </button>
        </div>
      </div>
    </div>
    <!-- Approve document -->
    <DialogRoot v-model:open="approveOpen">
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
              <DialogTitle class="text-base font-bold text-secondary-900">Approve document?</DialogTitle>
              <DialogDescription class="mt-1 text-sm text-secondary-600">
                <template v-if="approveTarget">
                  {{ approveTarget.document_type.toUpperCase() }} document for
                  <span class="font-semibold capitalize text-secondary-900">{{ approveTarget.owner_name || 'this owner' }}</span>
                  · <span class="uppercase">{{ approveTarget.registration_number }}</span>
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

          <div class="mt-5">
            <label for="approve-note" class="input-label">Note <span class="font-normal text-secondary-400">(optional)</span></label>
            <textarea
              id="approve-note"
              v-model="approveNote"
              rows="3"
              maxlength="500"
              placeholder="e.g. Document is clear and valid"
              class="input-field resize-none"
            />
          </div>

          <div class="mt-6 flex justify-end gap-2">
            <button type="button" class="btn-ghost border border-secondary-100" :disabled="reviewingDocumentId !== null" @click="approveOpen = false">
              Cancel
            </button>
            <button type="button" class="btn-primary gap-2" :disabled="reviewingDocumentId !== null" @click="confirmApprove">
              <Loader2 v-if="reviewingDocumentId !== null" class="size-4 animate-spin" />
              Approve
            </button>
          </div>
        </DialogContent>
      </DialogPortal>
    </DialogRoot>
  </div>
</template>
