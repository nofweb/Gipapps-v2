<script setup lang="ts">
import { Check, ArrowRight, AlertTriangle, RotateCcw } from 'lucide-vue-next'
import { storeToRefs } from 'pinia'
import { usePersonalAccidentApplicationStore } from '~/stores/personal-accident/application'
import { usePersonalAccidentStore } from '~/stores/personal-accident'
import { formatNaira } from '~/utils/format'
import type { PersonalAccidentPlan } from '~/types/personal-accident'

const app = usePersonalAccidentApplicationStore()
const pa = usePersonalAccidentStore()
const { plan } = storeToRefs(app)
const { plans, plansLoaded, plansLoading, plansError } = storeToRefs(pa)

const error = ref<string | null>(null)

onMounted(() => {
  pa.fetchPlans().catch(() => {})
})

function select(p: PersonalAccidentPlan) {
  app.setPlan(p)
  error.value = null
}

function proceed() {
  if (!plan.value) {
    error.value = 'Please choose a plan to continue'
    return
  }
  app.next()
}
</script>

<template>
  <div class="space-y-6">
    <header>
      <h2 class="text-xl font-bold text-secondary-900">Choose a plan</h2>
      <p class="mt-1 text-sm text-secondary-500">
        Each plan covers accidental death, permanent disability, and medical expenses.
      </p>
    </header>

    <!-- Loading -->
    <div v-if="plansLoading && !plans.length" class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      <div v-for="n in 4" :key="n" class="h-56 animate-pulse rounded-2xl border-2 border-secondary-100 bg-secondary-50" />
    </div>

    <!-- Error -->
    <div
      v-else-if="plansError && !plans.length"
      class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-tertiary-200 bg-tertiary-50 p-4"
    >
      <div class="flex items-start gap-3">
        <AlertTriangle class="size-5 shrink-0 text-tertiary-500" />
        <p class="text-sm font-medium text-tertiary-700">{{ plansError }}</p>
      </div>
      <button type="button" class="btn-ghost border border-secondary-100 text-sm" @click="pa.fetchPlans(true).catch(() => {})">
        <RotateCcw class="size-4" /> Retry
      </button>
    </div>

    <!-- Empty -->
    <div v-else-if="plansLoaded && !plans.length" class="rounded-2xl border border-secondary-100 bg-secondary-50 p-8 text-center">
      <p class="text-sm font-semibold text-secondary-700">No plans are available right now.</p>
      <p class="mt-1 text-sm text-secondary-500">Please check back later.</p>
    </div>

    <!-- Plans -->
    <div v-else class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      <button
        v-for="p in plans"
        :key="p.id"
        type="button"
        :aria-pressed="plan?.id === p.id"
        :class="[
          'group rounded-2xl border-2 p-6 text-left transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary',
          plan?.id === p.id
            ? 'border-primary bg-primary-50 shadow-glow-primary'
            : 'border-secondary-100 bg-card hover:border-primary-200 hover:bg-primary-50/40',
        ]"
        @click="select(p)"
      >
        <div class="flex items-start justify-between">
          <div>
            <p class="text-xs font-semibold uppercase tracking-widest text-secondary-500">{{ p.name }}</p>
            <p class="mt-1 text-2xl font-bold text-secondary-900 tabular-nums">{{ formatNaira(p.premium) }}</p>
          </div>
          <div
            :class="[
              'flex size-7 items-center justify-center rounded-full border-2 transition-colors',
              plan?.id === p.id ? 'border-primary bg-primary' : 'border-secondary-200 bg-card',
            ]"
          >
            <Check v-if="plan?.id === p.id" class="size-4 text-primary-foreground" />
          </div>
        </div>

        <p class="mt-1 text-xs text-secondary-500">Premium</p>

        <ul class="mt-4 space-y-2">
          <li
            v-for="benefit in p.benefits"
            :key="benefit"
            class="flex items-start gap-2 text-xs text-secondary-600"
          >
            <Check class="size-3.5 mt-0.5 shrink-0 text-primary-600" />
            <span>{{ benefit }}</span>
          </li>
        </ul>
      </button>
    </div>

    <p v-if="error" class="text-sm font-medium text-tertiary-500">{{ error }}</p>

    <div class="flex justify-end">
      <button type="button" class="btn-primary" :disabled="!plans.length" @click="proceed">
        Continue <ArrowRight class="size-4" />
      </button>
    </div>
  </div>
</template>
