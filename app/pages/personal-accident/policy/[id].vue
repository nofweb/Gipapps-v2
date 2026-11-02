<script setup lang="ts">
import { storeToRefs } from 'pinia'
import {
  ArrowLeft,
  RefreshCw,
  AlertTriangle,
  ShieldCheck,
  UserRound,
  MapPin,
  Mail,
  Phone,
  IdCard,
  Briefcase,
  Download,
  Wallet,
} from 'lucide-vue-next'
import { toast } from 'vue-sonner'
import { usePersonalAccidentStore } from '~/stores/personal-accident'
import { formatNaira, formatDate } from '~/utils/format'
import { coverStatus, coverStatusClass, insuredName } from '~/utils/personal-accident'

definePageMeta({ layout: 'default', middleware: 'auth' })

const route = useRoute()
const id = computed(() => Number(route.params.id))

const pa = usePersonalAccidentStore()
const { policyById, policyDetailLoading, policyDetailError, certificateLoading } = storeToRefs(pa)

const policy = computed(() => policyById.value[id.value])
const status = computed(() => (policy.value ? coverStatus(policy.value) : null))

await pa.fetchPolicy(id.value).catch(() => {})

function refresh() {
  pa.fetchPolicy(id.value).catch(() => {})
}

async function downloadCertificate() {
  if (!policy.value?.policy_number) return
  try {
    await pa.downloadCertificate(policy.value.policy_number)
    toast.success('Certificate downloaded')
  }
  catch (err) {
    toast.error(err instanceof Error ? err.message : 'Could not download certificate')
  }
}
</script>

<template>
  <div class="space-y-6 animate-fade-in">
    <!-- Top bar: back + actions -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <NuxtLink
        to="/personal-accident/my-policies"
        class="inline-flex items-center gap-2 text-sm font-semibold text-secondary-600 hover:text-secondary-900"
      >
        <ArrowLeft class="size-4" />
        Back to my policies
      </NuxtLink>
      <div class="flex flex-wrap gap-2">
        <button
          type="button"
          class="btn-ghost border border-secondary-100 text-sm"
          :disabled="policyDetailLoading"
          @click="refresh"
        >
          <RefreshCw :class="['size-4', policyDetailLoading && 'animate-spin']" />
          Refresh
        </button>
        <button
          type="button"
          class="btn-primary text-sm"
          :disabled="certificateLoading || !policy?.policy_number"
          @click="downloadCertificate"
        >
          <span
            v-if="certificateLoading"
            class="size-4 rounded-full border-2 border-current border-t-transparent animate-spin"
            aria-hidden="true"
          />
          <Download v-else class="size-4" /> Download certificate
        </button>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="policyDetailLoading && !policy" class="card p-10 text-center">
      <div class="mx-auto size-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
      <p class="mt-3 text-sm text-secondary-500">Loading policy…</p>
    </div>

    <!-- Error -->
    <div v-else-if="!policy" class="card flex flex-col items-center gap-3 p-10 text-center">
      <div class="flex size-12 items-center justify-center rounded-full bg-tertiary-50">
        <AlertTriangle class="size-6 text-tertiary-500" />
      </div>
      <p class="text-sm font-semibold text-secondary-900">Couldn't load this policy</p>
      <p class="max-w-md text-sm text-secondary-500">{{ policyDetailError || 'Policy not found' }}</p>
      <button type="button" class="btn-outline text-sm mt-2" @click="refresh">
        <RefreshCw class="size-4" /> Try again
      </button>
    </div>

    <!-- Policy detail -->
    <template v-else>
      <!-- Hero -->
      <section
        class="relative overflow-hidden rounded-3xl border border-secondary-100 bg-gradient-to-br from-primary-100 to-primary-50 dark:from-secondary-100 dark:to-secondary-50 dark:bg-none p-6 sm:p-8"
      >
        <div class="absolute -right-16 -top-16 size-64 rounded-full bg-card/40 blur-3xl" aria-hidden="true" />

        <div class="relative flex flex-wrap items-start justify-between gap-6">
          <div>
            <p class="text-xs font-semibold uppercase tracking-widest text-secondary-500">
              Personal Accident<template v-if="policy.plan"> · {{ policy.plan }}</template>
            </p>
            <h1 class="mt-2 text-2xl font-bold text-secondary-900 sm:text-3xl break-all">
              {{ policy.policy_number }}
            </h1>
            <p v-if="policy.certificate_number" class="mt-1 text-sm text-secondary-700">
              Certificate <span class="font-medium">{{ policy.certificate_number }}</span>
            </p>
            <div class="mt-4 flex flex-wrap items-center gap-2">
              <span
                v-if="status"
                :class="['inline-flex rounded-full px-3 py-1 text-xs font-semibold', coverStatusClass(status)]"
              >
                {{ status }}
              </span>
              <span
                v-if="policy.payment_method"
                class="inline-flex rounded-full bg-card/80 border border-secondary-200 px-3 py-1 text-xs font-semibold text-secondary-700"
              >
                Paid via {{ policy.payment_method.toLowerCase() }}
              </span>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-4 sm:gap-6">
            <div>
              <p class="text-[10px] font-semibold uppercase tracking-widest text-secondary-500">Premium</p>
              <p class="mt-1 text-lg font-bold text-secondary-900 tabular-nums">
                {{ formatNaira(policy.policy_amount) }}
              </p>
            </div>
            <div>
              <p class="text-[10px] font-semibold uppercase tracking-widest text-secondary-500">Cover period</p>
              <p class="mt-1 text-sm font-semibold text-secondary-900">
                {{ formatDate(policy.effective_cover_date) }}
              </p>
              <p class="text-xs text-secondary-600">
                to {{ formatDate(policy.expiration_date) }}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <!-- Insured -->
        <section class="card p-6 lg:col-span-2">
          <header class="mb-4 flex items-center gap-2">
            <UserRound class="size-5 text-primary-700" />
            <h2 class="text-base font-semibold text-secondary-900">Insured person</h2>
          </header>
          <dl class="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
            <div>
              <dt class="text-[10px] font-semibold uppercase tracking-widest text-secondary-500">Name</dt>
              <dd class="mt-1 text-sm font-medium text-secondary-900">{{ insuredName(policy) }}</dd>
            </div>
            <div>
              <dt class="text-[10px] font-semibold uppercase tracking-widest text-secondary-500">Email</dt>
              <dd class="mt-1 flex items-center gap-2 text-sm text-secondary-900">
                <Mail class="size-4 shrink-0 text-secondary-400" />
                <a :href="`mailto:${policy.email}`" class="break-all hover:underline">{{ policy.email }}</a>
              </dd>
            </div>
            <div>
              <dt class="text-[10px] font-semibold uppercase tracking-widest text-secondary-500">Phone</dt>
              <dd class="mt-1 flex items-center gap-2 text-sm text-secondary-900">
                <Phone class="size-4 shrink-0 text-secondary-400" />
                <a :href="`tel:${policy.phone_number}`" class="hover:underline">{{ policy.phone_number }}</a>
              </dd>
            </div>
            <div>
              <dt class="text-[10px] font-semibold uppercase tracking-widest text-secondary-500">Gender</dt>
              <dd class="mt-1 text-sm text-secondary-900 capitalize">{{ policy.gender?.toLowerCase() || '—' }}</dd>
            </div>
            <div>
              <dt class="text-[10px] font-semibold uppercase tracking-widest text-secondary-500">Date of birth</dt>
              <dd class="mt-1 text-sm text-secondary-900">{{ formatDate(policy.date_of_birth) }}</dd>
            </div>
            <div>
              <dt class="text-[10px] font-semibold uppercase tracking-widest text-secondary-500">Occupation</dt>
              <dd class="mt-1 flex items-center gap-2 text-sm text-secondary-900 capitalize">
                <Briefcase class="size-4 shrink-0 text-secondary-400" />
                {{ policy.occupation || '—' }}
              </dd>
            </div>
            <div>
              <dt class="text-[10px] font-semibold uppercase tracking-widest text-secondary-500">
                {{ policy.identification || 'ID' }}
              </dt>
              <dd class="mt-1 flex items-center gap-2 text-sm text-secondary-900">
                <IdCard class="size-4 shrink-0 text-secondary-400" />
                {{ policy.id_number || '—' }}
              </dd>
            </div>
            <div class="sm:col-span-2">
              <dt class="text-[10px] font-semibold uppercase tracking-widest text-secondary-500">Contact address</dt>
              <dd class="mt-1 flex items-start gap-2 text-sm text-secondary-900">
                <MapPin class="size-4 mt-0.5 shrink-0 text-secondary-400" />
                <span>{{ policy.contact_address || '—' }}</span>
              </dd>
            </div>
          </dl>
        </section>

        <!-- Policy summary -->
        <section class="card p-6">
          <header class="mb-4 flex items-center gap-2">
            <ShieldCheck class="size-5 text-primary-700" />
            <h2 class="text-base font-semibold text-secondary-900">Policy summary</h2>
          </header>
          <dl class="space-y-4">
            <div>
              <dt class="text-[10px] font-semibold uppercase tracking-widest text-secondary-500">Plan</dt>
              <dd class="mt-1 text-sm font-medium text-secondary-900">{{ policy.plan || '—' }}</dd>
            </div>
            <div>
              <dt class="text-[10px] font-semibold uppercase tracking-widest text-secondary-500">Premium</dt>
              <dd class="mt-1 flex items-center gap-2 text-sm font-semibold text-secondary-900 tabular-nums">
                <Wallet class="size-4 text-secondary-400" />
                {{ formatNaira(policy.policy_amount) }}
              </dd>
            </div>
            <div>
              <dt class="text-[10px] font-semibold uppercase tracking-widest text-secondary-500">Sector</dt>
              <dd class="mt-1 text-sm text-secondary-900 capitalize">{{ policy.sector || '—' }}</dd>
            </div>
            <div>
              <dt class="text-[10px] font-semibold uppercase tracking-widest text-secondary-500">Channel</dt>
              <dd class="mt-1 text-sm text-secondary-900 capitalize">{{ policy.channel || '—' }}</dd>
            </div>
            <div>
              <dt class="text-[10px] font-semibold uppercase tracking-widest text-secondary-500">Issued</dt>
              <dd class="mt-1 text-sm text-secondary-900">{{ formatDate(policy.created_at) }}</dd>
            </div>
          </dl>
        </section>
      </div>
    </template>
  </div>
</template>
