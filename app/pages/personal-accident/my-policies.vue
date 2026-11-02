<script setup lang="ts">
import { storeToRefs } from 'pinia'
import {
  FileText,
  RefreshCw,
  AlertTriangle,
  Inbox,
  Download,
  Eye,
  Plus,
  CalendarDays,
} from 'lucide-vue-next'
import { usePersonalAccidentStore } from '~/stores/personal-accident'
import { formatNaira, formatDate } from '~/utils/format'
import { coverStatus, coverStatusClass, insuredName } from '~/utils/personal-accident'

definePageMeta({ layout: 'default', middleware: 'auth' })

const pa = usePersonalAccidentStore()
const {
  policies,
  policiesLoading,
  policiesError,
  certificateLoading,
} = storeToRefs(pa)

// YYYY-MM-DD in local time; toISOString() would shift dates across midnight UTC.
function toYmd(d: Date) {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

const now = new Date()
const fromDate = ref(toYmd(new Date(now.getFullYear(), now.getMonth(), 1)))
const toDate = ref(toYmd(new Date(now.getFullYear(), now.getMonth() + 1, 0)))

const rangeInvalid = computed(() => !!fromDate.value && !!toDate.value && fromDate.value > toDate.value)

function load() {
  return pa.fetchPolicies({ from_date: fromDate.value, to_date: toDate.value }).catch(() => {})
}

await load()

function applyRange() {
  if (rangeInvalid.value) return
  load()
}

function refresh() {
  load()
}

const totalPremium = computed(() =>
  policies.value.reduce((sum, p) => sum + (Number(p.policy_amount) || 0), 0),
)

const downloadingPolicy = ref<string | null>(null)
async function download(policyNumber: string) {
  downloadingPolicy.value = policyNumber
  try {
    await pa.downloadCertificate(policyNumber)
  }
  catch {}
  finally {
    downloadingPolicy.value = null
  }
}
</script>

<template>
  <div class="space-y-6 animate-fade-in">
    <!-- Header -->
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div class="flex items-start gap-4">
        <div class="flex size-12 items-center justify-center rounded-2xl bg-primary-50">
          <FileText class="size-6 text-primary-600" />
        </div>
        <div>
          <p class="text-xs font-semibold uppercase tracking-widest text-secondary-500">
            Personal Accident
          </p>
          <h1 class="mt-1 text-2xl font-bold text-secondary-900 sm:text-3xl">My policies</h1>
          <p class="mt-1 max-w-xl text-sm text-secondary-500">
            All personal accident policies on your account.
          </p>
        </div>
      </div>
      <div class="flex flex-wrap gap-2">
        <button
          type="button"
          class="btn-ghost border border-secondary-100 text-sm"
          :disabled="policiesLoading"
          @click="refresh"
        >
          <RefreshCw :class="['size-4', policiesLoading && 'animate-spin']" />
          Refresh
        </button>
        <NuxtLink to="/personal-accident/buy" class="btn-primary text-sm">
          <Plus class="size-4" /> Buy policy
        </NuxtLink>
      </div>
    </div>

    <div class="card overflow-hidden">
      <!-- Card header with date range -->
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-secondary-100 px-4 py-4">
        <div>
          <h2 class="text-base font-semibold text-secondary-900">Policies</h2>
          <p class="text-xs text-secondary-500">
            {{ policies.length }} {{ policies.length === 1 ? 'policy' : 'policies' }} · {{ formatNaira(totalPremium) }} premium
          </p>
        </div>
        <form class="flex flex-wrap items-center gap-2" @submit.prevent="applyRange">
          <CalendarDays class="size-4 text-secondary-400" />
          <input v-model="fromDate" type="date" class="input-field h-9 max-w-[10rem] text-xs" aria-label="From date">
          <span class="text-xs text-secondary-400">to</span>
          <input v-model="toDate" type="date" class="input-field h-9 max-w-[10rem] text-xs" aria-label="To date">
          <button
            type="submit"
            class="btn-primary h-9 text-xs"
            :disabled="!fromDate || !toDate || rangeInvalid || policiesLoading"
          >
            Apply
          </button>
          <p v-if="rangeInvalid" class="w-full text-xs text-tertiary-600">The start date must be before the end date.</p>
        </form>
      </div>

      <!-- Loading skeleton -->
      <div v-if="policiesLoading && policies.length === 0" class="divide-y divide-secondary-100">
        <div v-for="i in 5" :key="i" class="grid grid-cols-12 gap-4 px-4 py-4">
          <div class="col-span-3 h-4 animate-pulse rounded bg-secondary-100" />
          <div class="col-span-3 h-4 animate-pulse rounded bg-secondary-100" />
          <div class="col-span-2 h-4 animate-pulse rounded bg-secondary-100" />
          <div class="col-span-2 h-4 animate-pulse rounded bg-secondary-100" />
          <div class="col-span-2 h-4 animate-pulse rounded bg-secondary-100" />
        </div>
      </div>

      <!-- Error -->
      <div v-else-if="policiesError" class="flex flex-col items-center gap-3 px-6 py-16 text-center">
        <div class="flex size-12 items-center justify-center rounded-full bg-tertiary-50">
          <AlertTriangle class="size-6 text-tertiary-500" />
        </div>
        <p class="text-sm font-semibold text-secondary-900">Couldn't load your policies</p>
        <p class="max-w-md text-sm text-secondary-500">{{ policiesError }}</p>
        <button type="button" class="btn-outline text-sm mt-2" @click="refresh">
          <RefreshCw class="size-4" /> Try again
        </button>
      </div>

      <!-- Empty -->
      <div v-else-if="policies.length === 0" class="flex flex-col items-center gap-3 px-6 py-16 text-center">
        <div class="flex size-12 items-center justify-center rounded-full bg-secondary-100">
          <Inbox class="size-6 text-secondary-500" />
        </div>
        <p class="text-sm font-semibold text-secondary-900">No policies in this period</p>
        <p class="max-w-md text-sm text-secondary-500">
          Try a wider date range, or buy a personal accident policy.
        </p>
        <NuxtLink to="/personal-accident/buy" class="btn-primary text-sm mt-2">
          <Plus class="size-4" /> Buy policy
        </NuxtLink>
      </div>

      <!-- Table -->
      <div v-else class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead class="bg-secondary-50 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">
            <tr>
              <th class="px-4 py-3">Policy number</th>
              <th class="px-4 py-3">Insured</th>
              <th class="px-4 py-3">Plan</th>
              <th class="px-4 py-3 text-right">Premium</th>
              <th class="px-4 py-3">Cover period</th>
              <th class="px-4 py-3">Issued</th>
              <th class="px-4 py-3">Status</th>
              <th class="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-secondary-100">
            <tr
              v-for="policy in policies"
              :key="policy.id"
              class="transition-colors hover:bg-secondary-50/50"
            >
              <td class="px-4 py-4">
                <p class="font-semibold text-secondary-900">{{ policy.policy_number }}</p>
                <p v-if="policy.certificate_number" class="text-xs text-secondary-500">{{ policy.certificate_number }}</p>
              </td>
              <td class="px-4 py-4">
                <p class="font-medium text-secondary-900">{{ insuredName(policy) }}</p>
                <p class="text-xs text-secondary-500">{{ policy.email }}</p>
                <p class="text-xs text-secondary-500">{{ policy.phone_number }}</p>
              </td>
              <td class="px-4 py-4">
                <span class="inline-flex items-center rounded-full bg-secondary-100 px-2.5 py-0.5 text-xs font-semibold text-secondary-700">
                  {{ policy.plan || '—' }}
                </span>
              </td>
              <td class="px-4 py-4 text-right font-medium tabular-nums text-secondary-900">
                {{ formatNaira(policy.policy_amount) }}
              </td>
              <td class="px-4 py-4 text-secondary-700">
                <p class="text-xs">{{ formatDate(policy.effective_cover_date) }}</p>
                <p class="text-xs text-secondary-500">to {{ formatDate(policy.expiration_date) }}</p>
              </td>
              <td class="px-4 py-4 text-xs text-secondary-700 whitespace-nowrap">
                {{ policy.created_at || '—' }}
              </td>
              <td class="px-4 py-4">
                <span
                  v-if="coverStatus(policy)"
                  :class="['inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold', coverStatusClass(coverStatus(policy)!)]"
                >
                  {{ coverStatus(policy) }}
                </span>
                <span v-else class="text-xs text-secondary-400">—</span>
              </td>
              <td class="px-4 py-4 text-right whitespace-nowrap">
                <NuxtLink
                  :to="`/personal-accident/policy/${policy.id}`"
                  class="inline-flex size-8 items-center justify-center rounded-lg text-secondary-500 hover:bg-secondary-100 hover:text-secondary-800 cursor-pointer"
                  aria-label="View policy"
                >
                  <Eye class="size-4" />
                </NuxtLink>
                <button
                  type="button"
                  class="inline-flex size-8 items-center justify-center rounded-lg text-secondary-500 hover:bg-secondary-100 hover:text-secondary-800 cursor-pointer disabled:opacity-50"
                  :disabled="certificateLoading"
                  aria-label="Download certificate"
                  @click="download(policy.policy_number)"
                >
                  <RefreshCw v-if="downloadingPolicy === policy.policy_number" class="size-4 animate-spin" />
                  <Download v-else class="size-4" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
