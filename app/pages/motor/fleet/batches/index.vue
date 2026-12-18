<script setup lang="ts">
import { storeToRefs } from 'pinia'
import {
  ListChecks,
  RefreshCw,
  AlertTriangle,
  Inbox,
  Eye,
  UploadCloud,
  ChevronLeft,
  ChevronRight,
} from 'lucide-vue-next'
import { useFleetStore } from '~/stores/motor/fleet'
import { humanize, fleetStatusClass, batchIdOf } from '~/utils/fleet'
import { formatDate } from '~/utils/format'

definePageMeta({ layout: 'default', middleware: 'auth' })

const fleet = useFleetStore()
const { batches, batchesLoading, batchesError, batchesPage, batchesLastPage, batchesTotal } = storeToRefs(fleet)

await fleet.fetchBatches(1).catch(() => {})

function records(b: { record_count?: number; total_records?: number }) {
  return b.record_count ?? b.total_records ?? '—'
}

async function refresh() {
  await fleet.fetchBatches(batchesPage.value).catch(() => {})
}

async function goToPage(p: number) {
  if (p < 1 || p > batchesLastPage.value || p === batchesPage.value) return
  await fleet.fetchBatches(p).catch(() => {})
}
</script>

<template>
  <div class="space-y-6 animate-fade-in">
    <!-- Header -->
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div class="flex items-start gap-4">
        <div class="flex size-12 items-center justify-center rounded-2xl bg-primary-100">
          <ListChecks class="size-6 text-primary-700" />
        </div>
        <div>
          <p class="text-xs font-semibold uppercase tracking-widest text-secondary-500">
            Comprehensive · Fleet service
          </p>
          <h1 class="mt-1 text-2xl font-bold text-secondary-900 sm:text-3xl">Fleet batches</h1>
          <p class="mt-1 max-w-xl text-sm text-secondary-500">
            Every fleet file you've uploaded. Open a batch to review its vehicles and generate policies.
          </p>
        </div>
      </div>
      <div class="flex flex-wrap gap-2">
        <button
          type="button"
          class="btn-ghost border border-secondary-100 text-sm gap-2"
          :disabled="batchesLoading"
          @click="refresh"
        >
          <RefreshCw :class="['size-4', batchesLoading && 'animate-spin']" />
          Refresh
        </button>
        <NuxtLink to="/motor/fleet/upload" class="btn-primary text-sm gap-2">
          <UploadCloud class="size-4" />
          Upload fleet
        </NuxtLink>
      </div>
    </div>

    <div class="card overflow-hidden">
      <div class="border-b border-secondary-100 px-4 py-4">
        <h2 class="text-base font-semibold text-secondary-900">Batches</h2>
        <p class="text-xs text-secondary-500">{{ batchesTotal }} total</p>
      </div>

      <!-- Loading -->
      <div v-if="batchesLoading && batches.length === 0" class="divide-y divide-secondary-100">
        <div v-for="i in 5" :key="i" class="grid grid-cols-12 gap-4 px-4 py-4">
          <div class="col-span-5 h-4 animate-pulse rounded bg-secondary-100" />
          <div class="col-span-2 h-4 animate-pulse rounded bg-secondary-100" />
          <div class="col-span-2 h-4 animate-pulse rounded bg-secondary-100" />
          <div class="col-span-3 h-4 animate-pulse rounded bg-secondary-100" />
        </div>
      </div>

      <!-- Error -->
      <div v-else-if="batchesError" class="flex flex-col items-center gap-3 px-6 py-16 text-center">
        <div class="flex size-12 items-center justify-center rounded-full bg-tertiary-50">
          <AlertTriangle class="size-6 text-tertiary-500" />
        </div>
        <p class="text-sm font-semibold text-secondary-900">Couldn't load fleet batches</p>
        <p class="max-w-md text-sm text-secondary-500">{{ batchesError }}</p>
        <button type="button" class="btn-outline text-sm mt-2 gap-2" @click="refresh">
          <RefreshCw class="size-4" /> Try again
        </button>
      </div>

      <!-- Empty -->
      <div v-else-if="batches.length === 0" class="flex flex-col items-center gap-3 px-6 py-16 text-center">
        <div class="flex size-12 items-center justify-center rounded-full bg-secondary-100">
          <Inbox class="size-6 text-secondary-500" />
        </div>
        <p class="text-sm font-semibold text-secondary-900">No fleet batches yet</p>
        <p class="max-w-md text-sm text-secondary-500">Upload a fleet file to create your first batch.</p>
        <NuxtLink to="/motor/fleet/upload" class="btn-primary text-sm mt-2 gap-2">
          <UploadCloud class="size-4" /> Upload fleet
        </NuxtLink>
      </div>

      <!-- Table -->
      <div v-else class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead class="bg-secondary-50 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">
            <tr>
              <th class="px-4 py-3">Batch ID</th>
              <th class="px-4 py-3">Product</th>
              <th class="px-4 py-3 text-right">Vehicles</th>
              <th class="px-4 py-3">Status</th>
              <th class="px-4 py-3">Uploaded</th>
              <th class="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-secondary-100">
            <tr v-for="(b, i) in batches" :key="batchIdOf(b) ?? i" class="transition-colors hover:bg-secondary-50/50">
              <td class="px-4 py-4">
                <NuxtLink
                  v-if="batchIdOf(b)"
                  :to="`/motor/fleet/batches/${batchIdOf(b)}`"
                  class="font-mono text-xs font-semibold text-secondary-900 hover:text-primary-700"
                >
                  {{ batchIdOf(b) }}
                </NuxtLink>
                <span v-else class="text-xs text-secondary-500">—</span>
              </td>
              <td class="px-4 py-4 text-secondary-700">{{ b.product === 'ezdrive' ? 'EZ Drive' : humanize(b.product) }}</td>
              <td class="px-4 py-4 text-right tabular-nums font-medium text-secondary-900">{{ records(b) }}</td>
              <td class="px-4 py-4">
                <span :class="['inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold', fleetStatusClass(b.status)]">
                  {{ humanize(b.status) }}
                </span>
              </td>
              <td class="px-4 py-4 text-xs text-secondary-600">{{ b.created_at ? formatDate(b.created_at) : '—' }}</td>
              <td class="px-4 py-4 text-right">
                <NuxtLink
                  v-if="batchIdOf(b)"
                  :to="`/motor/fleet/batches/${batchIdOf(b)}`"
                  class="inline-flex size-8 items-center justify-center rounded-lg text-secondary-500 hover:bg-secondary-100 hover:text-secondary-800 cursor-pointer"
                  aria-label="View batch"
                  title="View batch"
                >
                  <Eye class="size-4" />
                </NuxtLink>
                <span
                  v-else
                  class="inline-flex size-8 items-center justify-center rounded-lg text-secondary-300 cursor-not-allowed"
                  title="This batch has no batch_uuid"
                >
                  <Eye class="size-4" />
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Pagination -->
      <div
        v-if="batches.length > 0 && batchesLastPage > 1"
        class="flex flex-wrap items-center justify-between gap-3 border-t border-secondary-100 px-4 py-4"
      >
        <p class="text-xs text-secondary-500">
          Page <span class="font-semibold text-secondary-900">{{ batchesPage }}</span>
          of <span class="font-semibold text-secondary-900">{{ batchesLastPage }}</span>
        </p>
        <div class="flex gap-2">
          <button type="button" class="btn-ghost border border-secondary-100 text-sm" :disabled="batchesLoading || batchesPage <= 1" @click="goToPage(batchesPage - 1)">
            <ChevronLeft class="size-4" /> Previous
          </button>
          <button type="button" class="btn-ghost border border-secondary-100 text-sm" :disabled="batchesLoading || batchesPage >= batchesLastPage" @click="goToPage(batchesPage + 1)">
            Next <ChevronRight class="size-4" />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
