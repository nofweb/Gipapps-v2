<script setup lang="ts">
import {
  ArrowRight,
  Check,
  AlertTriangle,
  RotateCcw,
  Plus,
  Wallet,
  ShieldCheck,
  FileText,
  RefreshCw,
  CalendarDays,
  UserRound,
  Download,
  Eye,
} from 'lucide-vue-next'
import { storeToRefs } from 'pinia'
import { findProduct } from '~/utils/products'
import { usePersonalAccidentStore } from '~/stores/personal-accident'
import { usePersonalAccidentApplicationStore } from '~/stores/personal-accident/application'
import { formatNaira, formatDate } from '~/utils/format'
import { ageLimitLabel, lowestPremium, topBenefits } from '~/utils/personal-accident'
import type { PersonalAccidentPlan, PersonalAccidentDashboardParams, PersonalAccidentRecentPolicy } from '~/types/personal-accident'

const product = findProduct('personal-accident')!

const pa = usePersonalAccidentStore()
const app = usePersonalAccidentApplicationStore()
const { plans, plansLoaded, plansLoading, plansError, dashboard, dashboardLoading, dashboardError, certificateLoading } = storeToRefs(pa)

type Preset = 'week' | 'month' | 'year' | 'custom'
const preset = ref<Preset>('month')
const fromDate = ref('')
const toDate = ref('')

function buildParams(): PersonalAccidentDashboardParams {
  if (preset.value === 'custom') {
    return { from_date: fromDate.value || undefined, to_date: toDate.value || undefined }
  }
  const now = new Date()
  if (preset.value === 'month') {
    return { filter: 'month', month: now.getMonth() + 1, year: now.getFullYear() }
  }
  if (preset.value === 'year') {
    return { filter: 'year', year: now.getFullYear() }
  }
  return { filter: 'week' }
}

function refresh() {
  return pa.fetchDashboard(buildParams()).catch(() => {})
}

onMounted(() => {
  pa.fetchPlans().catch(() => {})
  refresh()
})

watch(preset, (v) => {
  if (v !== 'custom') refresh()
})

function applyCustom() {
  if (!fromDate.value || !toDate.value) return
  refresh()
}

function holderName(p: PersonalAccidentRecentPolicy) {
  return [p.first_name, p.last_name].filter(Boolean).join(' ') || '—'
}

function statusClass(status: string) {
  const s = status.toLowerCase()
  if (s === 'active' || s === 'success' || s === 'paid') return 'bg-primary-50 text-primary-700'
  if (s === 'pending') return 'bg-warning/15 text-warning'
  if (s === 'expired' || s === 'failed' || s === 'declined') return 'bg-tertiary-50 text-tertiary-600'
  return 'bg-secondary-100 text-secondary-700'
}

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

// Starts a fresh application with this plan held: the plan step shows only it and its tiers.
function buyPlan(plan: PersonalAccidentPlan) {
  app.holdPlan(plan)
  navigateTo('/personal-accident/buy')
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-start justify-between gap-4 animate-fade-in">
      <div class="flex items-start gap-4">
        <div :class="['flex size-12 items-center justify-center rounded-2xl', product.iconBg]">
          <component :is="product.icon" :class="['size-6', product.iconColor]" />
        </div>
        <div>
          <p class="text-xs font-semibold uppercase tracking-widest text-secondary-500">
            {{ product.shortName }}
          </p>
          <h1 class="mt-1 text-2xl font-bold text-secondary-900 sm:text-3xl">Dashboard</h1>
          <p class="mt-1 max-w-xl text-sm text-secondary-500">{{ product.description }}</p>
        </div>
      </div>
      <NuxtLink to="/personal-accident/buy" class="btn-primary text-sm">
        <Plus class="size-4" /> Buy policy
      </NuxtLink>
    </div>

    <!-- Filter bar -->
    <div class="card flex flex-wrap items-center justify-between gap-3 p-4">
      <div class="flex flex-wrap gap-2">
        <button
          v-for="opt in [
            { id: 'week' as Preset, label: 'This week' },
            { id: 'month' as Preset, label: 'This month' },
            { id: 'year' as Preset, label: 'This year' },
            { id: 'custom' as Preset, label: 'Custom range' },
          ]"
          :key="opt.id"
          type="button"
          :aria-pressed="preset === opt.id"
          :class="[
            'rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
            preset === opt.id
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-secondary-100 bg-card text-secondary-700 hover:border-primary-200',
          ]"
          @click="preset = opt.id"
        >
          {{ opt.label }}
        </button>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <template v-if="preset === 'custom'">
          <CalendarDays class="size-4 text-secondary-400" />
          <input v-model="fromDate" type="date" class="input-field h-9 max-w-[10rem] text-xs" aria-label="From date">
          <span class="text-xs text-secondary-400">to</span>
          <input v-model="toDate" type="date" class="input-field h-9 max-w-[10rem] text-xs" aria-label="To date">
          <button
            type="button"
            class="btn-primary h-9 text-xs"
            :disabled="!fromDate || !toDate || dashboardLoading"
            @click="applyCustom"
          >
            Apply
          </button>
        </template>
        <button
          type="button"
          class="btn-ghost border border-secondary-100 h-9 text-xs"
          :disabled="dashboardLoading"
          @click="refresh"
        >
          <RefreshCw :class="['size-4', dashboardLoading && 'animate-spin']" />
          Refresh
        </button>
      </div>
    </div>

    <!-- Dashboard error -->
    <div v-if="dashboardError" class="card flex items-start gap-3 p-4">
      <AlertTriangle class="size-5 shrink-0 text-tertiary-500" />
      <div>
        <p class="text-sm font-semibold text-secondary-900">Couldn't load the dashboard</p>
        <p class="text-xs text-secondary-500">{{ dashboardError }}</p>
      </div>
    </div>

    <!-- Stats -->
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <ProductStatCard
        label="Wallet balance"
        :value="formatNaira(dashboard?.wallet_balance ?? 0)"
        :icon="Wallet"
      />
      <ProductStatCard
        label="Active policies"
        :value="String(dashboard?.active_policy_count ?? 0)"
        :delta="`${dashboard?.policy_count ?? 0} total`"
        trend="up"
        :icon="ShieldCheck"
      />
      <ProductStatCard
        label="Expired policies"
        :value="String(dashboard?.expired_policy_count ?? 0)"
        :icon="FileText"
        icon-bg="bg-tertiary-50"
        icon-color="text-tertiary-500"
      />
      <ProductStatCard
        label="Total premium"
        :value="formatNaira(dashboard?.total_premium ?? 0)"
        :icon="Wallet"
      />
    </div>

    <!-- Recent policies -->
    <div class="card overflow-hidden">
      <div class="flex items-center justify-between border-b border-secondary-100 px-6 py-4">
        <div>
          <h2 class="text-lg font-semibold text-secondary-900">Recent policies</h2>
          <p class="text-sm text-secondary-500">Latest personal accident issuances on your account</p>
        </div>
        <NuxtLink to="/personal-accident/my-policies" class="btn-ghost text-sm">
          View all <ArrowRight class="size-4" />
        </NuxtLink>
      </div>

      <div v-if="dashboardLoading && !dashboard" class="divide-y divide-secondary-100">
        <div v-for="i in 3" :key="i" class="flex items-center gap-4 px-6 py-4">
          <div class="size-12 animate-pulse rounded-2xl bg-secondary-100" />
          <div class="flex-1 space-y-2">
            <div class="h-3 w-1/3 animate-pulse rounded bg-secondary-100" />
            <div class="h-3 w-2/3 animate-pulse rounded bg-secondary-100" />
          </div>
          <div class="h-4 w-20 animate-pulse rounded bg-secondary-100" />
        </div>
      </div>

      <div v-else-if="!dashboard?.recent_policies?.length" class="px-6 py-12 text-center">
        <p class="text-sm font-semibold text-secondary-900">No policies in this period</p>
        <p class="mt-1 text-sm text-secondary-500">Try a wider date range or buy your first policy.</p>
      </div>

      <ul v-else class="divide-y divide-secondary-100">
        <li
          v-for="p in dashboard.recent_policies"
          :key="p.id"
          class="flex flex-wrap items-center gap-4 px-6 py-4"
        >
          <div class="flex size-12 items-center justify-center rounded-2xl bg-primary-50">
            <UserRound class="size-6 text-primary-600" />
          </div>
          <div class="min-w-0 flex-1">
            <p class="font-semibold text-secondary-900">{{ holderName(p) }}</p>
            <p class="text-sm text-secondary-500">
              {{ p.policy_number }}<template v-if="p.plan"> · {{ p.plan }}</template>
            </p>
            <p v-if="p.expiration_date" class="text-xs text-secondary-500">
              Expires {{ formatDate(p.expiration_date) }}
            </p>
          </div>
          <div class="text-right">
            <p v-if="p.policy_amount != null" class="text-sm font-semibold text-secondary-900 tabular-nums">
              {{ formatNaira(p.policy_amount) }}
            </p>
            <span
              v-if="typeof p.status === 'string' && p.status"
              :class="['mt-1 inline-flex rounded-full px-2 py-0.5 text-xs font-semibold capitalize', statusClass(String(p.status))]"
            >
              {{ p.status }}
            </span>
            <p v-if="p.created_at" class="mt-0.5 text-[11px] text-secondary-500">{{ formatDate(p.created_at) }}</p>
          </div>
          <NuxtLink
            :to="`/personal-accident/policy/${p.id}`"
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
            @click="download(p.policy_number)"
          >
            <RefreshCw v-if="downloadingPolicy === p.policy_number" class="size-4 animate-spin" />
            <Download v-else class="size-4" />
          </button>
        </li>
      </ul>
    </div>

    <div class="grid grid-cols-1 gap-6 xl:grid-cols-3">
      <!-- Plans -->
      <div class="card p-6 xl:col-span-2">
        <h3 class="text-base font-semibold text-secondary-900">Available plans</h3>
        <p class="mt-1 text-sm text-secondary-500">Current premiums and benefits</p>

        <div v-if="plansLoading && !plans.length" class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div v-for="n in 4" :key="n" class="h-36 animate-pulse rounded-xl border border-secondary-100 bg-secondary-50" />
        </div>

        <div
          v-else-if="plansError && !plans.length"
          class="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-tertiary-200 bg-tertiary-50 p-4"
        >
          <div class="flex items-start gap-3">
            <AlertTriangle class="size-5 shrink-0 text-tertiary-500" />
            <p class="text-sm font-medium text-tertiary-700">{{ plansError }}</p>
          </div>
          <button type="button" class="btn-ghost border border-secondary-100 text-sm" @click="pa.fetchPlans(true).catch(() => {})">
            <RotateCcw class="size-4" /> Retry
          </button>
        </div>

        <p v-else-if="plansLoaded && !plans.length" class="mt-4 text-sm text-secondary-500">
          No plans are available right now.
        </p>

        <ul v-else class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <li
            v-for="p in plans"
            :key="p.id"
            class="flex flex-col rounded-xl border border-secondary-100 p-4"
          >
            <div class="flex items-baseline justify-between gap-3">
              <p class="text-sm font-semibold text-secondary-900">{{ p.name }}</p>
              <p class="text-lg font-bold tabular-nums text-secondary-900">
                <span class="text-xs font-medium text-secondary-500">From </span>{{ formatNaira(lowestPremium(p)) }}
              </p>
            </div>
            <p class="mt-0.5 text-xs text-secondary-500">
              Tiers {{ p.tiers.map(t => t.code).join(', ') }} · {{ ageLimitLabel(p) }}
            </p>
            <ul class="mt-3 flex-1 space-y-1.5">
              <li v-for="b in topBenefits(p)" :key="b.key" class="flex items-start gap-2 text-xs text-secondary-600">
                <Check class="size-3.5 mt-0.5 shrink-0 text-primary-600" />
                <span>{{ b.label }} <span class="text-secondary-400">up to {{ formatNaira(b.amount) }}</span></span>
              </li>
            </ul>
            <button
              type="button"
              class="btn-ghost mt-3 justify-between border border-secondary-100 text-sm"
              :aria-label="`Buy ${p.name}`"
              @click="buyPlan(p)"
            >
              Buy Plan <ArrowRight class="size-4" />
            </button>
          </li>
        </ul>
      </div>

      <!-- Quick actions -->
      <div class="card p-6">
        <h3 class="text-base font-semibold text-secondary-900">Quick actions</h3>
        <p class="mt-1 text-sm text-secondary-500">Common personal accident tasks</p>
        <div class="mt-4 grid grid-cols-1 gap-2">
          <NuxtLink
            to="/personal-accident/buy"
            class="flex items-center justify-between rounded-xl border border-secondary-100 p-4 text-left transition hover:border-primary-200 hover:bg-primary-50/40 cursor-pointer"
          >
            <div>
              <p class="text-sm font-semibold text-secondary-900">Buy a new policy</p>
              <p class="text-xs text-secondary-500">Start a personal accident application</p>
            </div>
            <ArrowRight class="size-4 text-secondary-400" />
          </NuxtLink>
          <NuxtLink
            to="/personal-accident/my-policies"
            class="flex items-center justify-between rounded-xl border border-secondary-100 p-4 text-left transition hover:border-primary-200 hover:bg-primary-50/40 cursor-pointer"
          >
            <div>
              <p class="text-sm font-semibold text-secondary-900">View all policies</p>
              <p class="text-xs text-secondary-500">Browse your full policy list</p>
            </div>
            <ArrowRight class="size-4 text-secondary-400" />
          </NuxtLink>
        </div>
      </div>
    </div>
  </div>
</template>
