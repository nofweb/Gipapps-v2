<script setup lang="ts">
import { HeartPulse, RefreshCcw } from 'lucide-vue-next'
import { storeToRefs } from 'pinia'
import { usePersonalAccidentApplicationStore, PERSONAL_ACCIDENT_STEPS } from '~/stores/personal-accident/application'

definePageMeta({ layout: 'default', middleware: 'auth' })

const app = usePersonalAccidentApplicationStore()
const { step, createdPolicy } = storeToRefs(app)

// An application saved before plans had tiers can't be priced; start it again.
if (app.plan && !Array.isArray(app.plan.tiers)) app.reset()

watch(step, () => {
  if (import.meta.client) window.scrollTo({ top: 0, left: 0 })
})
</script>

<template>
  <div class="space-y-6 animate-fade-in">
    <!-- Header -->
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div class="flex items-start gap-4">
        <div class="flex size-12 items-center justify-center rounded-2xl bg-primary-50">
          <HeartPulse class="size-6 text-primary-600" />
        </div>
        <div>
          <p class="text-xs font-semibold uppercase tracking-widest text-secondary-500">
            Personal Accident
          </p>
          <h1 class="mt-1 text-2xl font-bold text-secondary-900 sm:text-3xl">Buy a policy</h1>
          <p class="mt-1 max-w-xl text-sm text-secondary-500">
            Cover a customer against accidental death, permanent disability, and medical expenses.
          </p>
        </div>
      </div>
      <button
        v-if="!createdPolicy"
        type="button"
        class="btn-ghost border border-secondary-100 text-sm"
        @click="app.reset()"
      >
        <RefreshCcw class="size-4" /> Start over
      </button>
    </div>

    <!-- Purchase done — show the issued policy. -->
    <div v-if="createdPolicy" class="card p-6 sm:p-8">
      <PersonalAccidentBuyPurchaseComplete />
    </div>

    <template v-else>
      <div class="card p-5">
        <HomeshieldBuyStepIndicator :current="step" :steps="PERSONAL_ACCIDENT_STEPS" />
      </div>

      <div class="card p-6 sm:p-8">
        <PersonalAccidentBuyPlanStep v-if="step === 1" />
        <PersonalAccidentBuyPersonalInfoStep v-else-if="step === 2" />
        <PersonalAccidentBuyIdentificationStep v-else-if="step === 3" />
        <PersonalAccidentBuySummaryStep v-else-if="step === 4" />
        <PersonalAccidentBuyPaymentStep v-else-if="step === 5" />
      </div>
    </template>
  </div>
</template>
