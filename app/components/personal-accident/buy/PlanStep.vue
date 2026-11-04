<script setup lang="ts">
import { Check, ArrowRight, AlertTriangle, RotateCcw, ShieldCheck } from 'lucide-vue-next'
import { storeToRefs } from 'pinia'
import { usePersonalAccidentApplicationStore } from '~/stores/personal-accident/application'
import { usePersonalAccidentStore } from '~/stores/personal-accident'
import { formatNaira } from '~/utils/format'
import { ageLimitLabel, lowestPremium, planDescription, topBenefits } from '~/utils/personal-accident'
import type { PersonalAccidentPlan, PersonalAccidentPlanTier } from '~/types/personal-accident'

const app = usePersonalAccidentApplicationStore()
const pa = usePersonalAccidentStore()
const { plan, tier, planHeld } = storeToRefs(app)
const { plans, plansLoaded, plansLoading, plansError } = storeToRefs(pa)

const error = ref<string | null>(null)

onMounted(() => {
  pa.fetchPlans().catch(() => {})
})

// Below xl the plan cards stack into a long column, so once a plan is picked they collapse to a
// one-line bar, keeping the tiers close. A plan held from the dashboard is shown alone at every
// size. "Change plan" reopens the full list.
const browsingPlans = ref(false)
const collapsed = computed(() => !!plan.value && !browsingPlans.value)
const held = computed(() => collapsed.value && planHeld.value)

function select(p: PersonalAccidentPlan) {
  app.setPlan(p)
  browsingPlans.value = false
  error.value = null
  if (import.meta.client) nextTick(() => document.getElementById('pa-plan-tiers')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
}

function selectTier(t: PersonalAccidentPlanTier) {
  app.setTier(t)
  error.value = null
}

function browsePlans() {
  browsingPlans.value = true
  planHeld.value = false
}

function proceed() {
  if (!plan.value) {
    error.value = 'Please choose a plan to continue'
    return
  }
  if (!tier.value) {
    error.value = 'Please choose a tier to continue'
    return
  }
  app.next()
}
</script>

<template>
  <div class="space-y-6">
    <header>
      <h2 class="text-xl font-bold text-secondary-900">{{ held ? 'Selected plan' : 'Choose a plan' }}</h2>
      <p class="mt-1 text-sm text-secondary-500">
        {{ held ? 'Pick a tier for this plan, or change plan.' : 'Pick a plan, then one of its tiers. Each tier sets the premium and benefit amounts.' }}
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
    <div
      v-else
      role="radiogroup"
      aria-label="Plans"
      :class="['gap-4 md:grid-cols-2 xl:grid-cols-4', held ? 'hidden' : collapsed ? 'hidden xl:grid' : 'grid grid-cols-1']"
    >
      <button
        v-for="p in plans"
        :key="p.id"
        type="button"
        role="radio"
        :aria-checked="plan?.id === p.id"
        :class="[
          'group flex flex-col rounded-2xl border-2 p-6 text-left transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary',
          plan?.id === p.id
            ? 'border-primary bg-primary-50 shadow-glow-primary'
            : 'border-secondary-100 bg-card hover:border-primary-200 hover:bg-primary-50/40',
        ]"
        @click="select(p)"
      >
        <div class="flex w-full items-start justify-between gap-3">
          <div>
            <p class="text-xs font-semibold uppercase tracking-widest text-secondary-500">{{ p.name }}</p>
            <p class="mt-1 text-2xl font-bold text-secondary-900 tabular-nums">
              <span class="text-xs font-medium text-secondary-500">From </span>{{ formatNaira(lowestPremium(p)) }}
            </p>
          </div>
          <div
            :class="[
              'flex size-7 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
              plan?.id === p.id ? 'border-primary bg-primary' : 'border-secondary-200 bg-card',
            ]"
          >
            <Check v-if="plan?.id === p.id" class="size-4 text-primary-foreground" />
          </div>
        </div>

        <p class="mt-1 text-xs text-secondary-500">
          {{ p.tiers.length }} {{ p.tiers.length === 1 ? 'tier' : 'tiers' }} · {{ ageLimitLabel(p) }}
        </p>

        <ul class="mt-4 space-y-2">
          <li
            v-for="benefit in topBenefits(p)"
            :key="benefit.key"
            class="flex items-start gap-2 text-xs text-secondary-600"
          >
            <Check class="size-3.5 mt-0.5 shrink-0 text-primary-600" />
            <span>{{ benefit.label }} <span class="text-secondary-400">up to {{ formatNaira(benefit.amount) }}</span></span>
          </li>
        </ul>
      </button>
    </div>

    <div v-if="plan" id="pa-plan-tiers" class="scroll-mt-24 space-y-4">
      <!-- Compact stand-in for the plan grid -->
      <div
        v-if="collapsed"
        :class="['flex items-center gap-3 rounded-2xl border-2 border-primary bg-primary-50 p-4', held ? '' : 'xl:hidden']"
      >
        <div class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-card">
          <ShieldCheck class="size-5 text-primary-700" />
        </div>
        <div class="min-w-0 flex-1">
          <p class="text-xs text-secondary-500">Selected plan</p>
          <p class="font-bold leading-snug text-secondary-900">{{ plan.name }}</p>
          <p class="mt-0.5 text-xs text-secondary-500">
            <template v-if="planDescription(plan) !== plan.name">{{ planDescription(plan) }} · </template>{{ ageLimitLabel(plan) }}
          </p>
        </div>
        <button type="button" class="shrink-0 px-2 py-1 text-sm font-semibold text-primary-700 hover:underline cursor-pointer" @click="browsePlans">
          Change<span class="sr-only sm:not-sr-only"> plan</span>
        </button>
      </div>

      <!-- Tiers of the chosen plan -->
      <section aria-labelledby="pa-tiers-heading">
        <h3 id="pa-tiers-heading" class="text-base font-bold text-secondary-900">Choose a tier</h3>
        <p :class="['mt-0.5 text-sm text-secondary-500', held ? 'hidden' : collapsed ? 'hidden xl:block' : '']">
          {{ planDescription(plan) }} · {{ ageLimitLabel(plan) }}
        </p>
        <div role="radiogroup" aria-labelledby="pa-tiers-heading" class="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <button
            v-for="t in plan.tiers"
            :key="t.id"
            type="button"
            role="radio"
            :aria-checked="tier?.id === t.id"
            :class="[
              'relative flex flex-col rounded-2xl border-2 p-4 sm:p-5 text-left transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary',
              tier?.id === t.id
                ? 'border-primary bg-primary-50 shadow-glow-primary'
                : 'border-secondary-100 bg-card hover:border-primary-200 hover:bg-primary-50/40',
            ]"
            @click="selectTier(t)"
          >
            <span
              v-if="tier?.id === t.id"
              class="absolute right-4 top-4 flex size-6 items-center justify-center rounded-full bg-primary"
              aria-hidden="true"
            >
              <Check class="size-3.5 text-primary-foreground" />
            </span>
            <!-- Tier and premium share a line on phones to keep three tiers short; stacked from sm. -->
            <span class="flex items-baseline gap-3 pr-8 sm:flex-col sm:items-start sm:gap-0 sm:pr-0">
              <span class="text-xs font-semibold uppercase tracking-widest text-primary-700">Tier {{ t.code }}</span>
              <span class="text-xl font-bold tabular-nums text-secondary-900 sm:mt-1 sm:text-2xl">{{ formatNaira(t.premium) }}</span>
            </span>
            <dl class="mt-3 grid w-full grid-cols-2 gap-3 border-t border-secondary-100 pt-3 sm:grid-cols-1 sm:gap-2">
              <div v-for="b in t.benefits" :key="b.key">
                <dt class="text-xs text-secondary-500">{{ b.label }}</dt>
                <dd class="text-sm font-semibold tabular-nums text-secondary-900">{{ formatNaira(b.amount) }}</dd>
              </div>
            </dl>
          </button>
        </div>
      </section>
    </div>

    <p v-if="error" class="text-sm font-medium text-tertiary-500">{{ error }}</p>

    <div class="flex justify-end">
      <button type="button" class="btn-primary" :disabled="!plans.length" @click="proceed">
        Continue <ArrowRight class="size-4" />
      </button>
    </div>
  </div>
</template>
