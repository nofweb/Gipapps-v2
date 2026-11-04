<script setup lang="ts">
import { ArrowLeft, CreditCard, Wallet, Check, AlertTriangle, ShieldCheck } from 'lucide-vue-next'
import { storeToRefs } from 'pinia'
import { toast } from 'vue-sonner'
import { usePersonalAccidentApplicationStore } from '~/stores/personal-accident/application'
import { formatNaira } from '~/utils/format'
import { openPaystack, generateTransactionReference } from '~/composables/usePaystack'
import type { PersonalAccidentPaymentMethod } from '~/types/personal-accident'

const app = usePersonalAccidentApplicationStore()
const { paymentMethod, premium, email, plan, tier, submitting, submitError } = storeToRefs(app)

const localError = ref<string | null>(null)
// Set when Paystack took the money but the purchase call failed — blocks a second charge.
const paidReference = ref<string | null>(null)

const options = [
  {
    id: 'PAYSTACK' as const,
    label: 'Paystack',
    desc: 'Pay with card, bank, or USSD via Paystack inline.',
    icon: CreditCard,
  },
  {
    id: 'WALLET' as const,
    label: 'Wallet',
    desc: 'Charge directly from your Guinea Insurance wallet.',
    icon: Wallet,
  },
]

function select(m: PersonalAccidentPaymentMethod) {
  paymentMethod.value = m
  localError.value = null
}

async function pay() {
  localError.value = null
  if (!paymentMethod.value) {
    localError.value = 'Please choose a payment method'
    return
  }
  if (!tier.value || premium.value <= 0) {
    localError.value = 'Please choose a plan tier before paying'
    return
  }

  try {
    if (paymentMethod.value === 'PAYSTACK') {
      // Retry the purchase with the same reference rather than charging again.
      let reference = paidReference.value
      if (!reference) {
        const resp = await openPaystack({
          email: email.value,
          amountInKobo: Math.round(premium.value * 100),
          reference: generateTransactionReference('GIP-PA'),
        })
        reference = resp.reference
        paidReference.value = reference
      }
      const policy = await app.purchase(reference)
      if (!policy) throw new Error('Payment went through but no policy was returned.')
      toast.success('Payment successful — the policy has been issued.')
    }
    else {
      const policy = await app.purchase()
      if (!policy) throw new Error('Wallet was charged but no policy was returned.')
      toast.success('Wallet charged — the policy has been issued.')
    }
  }
  catch (err) {
    const message = submitError.value || (err instanceof Error ? err.message : 'Payment failed')
    localError.value = paidReference.value
      ? `Payment received (ref ${paidReference.value}) but the policy wasn't issued: ${message} Retry below — the customer won't be charged again.`
      : message
    toast.error(message)
  }
}
</script>

<template>
  <div class="space-y-6">
    <header>
      <h2 class="text-xl font-bold text-secondary-900">Payment</h2>
      <p class="mt-1 text-sm text-secondary-500">
        Choose how you'd like to pay the premium.
      </p>
    </header>

    <!-- Premium summary -->
    <div class="rounded-2xl border border-secondary-100 bg-gradient-to-br from-primary-100 to-primary-50 dark:from-secondary-100 dark:to-secondary-50 dark:bg-none p-6">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p class="text-xs font-semibold uppercase tracking-widest text-secondary-600">
            {{ plan?.name }} · Tier {{ tier?.code }} · Annual premium
          </p>
          <p class="mt-2 text-3xl font-bold text-secondary-900 tabular-nums">{{ formatNaira(premium) }}</p>
        </div>
        <div class="flex items-center gap-2 text-sm font-semibold text-secondary-700">
          <ShieldCheck class="size-5 text-primary-700" /> Secured by Guinea Insurance
        </div>
      </div>
    </div>

    <!-- Payment method selector -->
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <button
        v-for="option in options"
        :key="option.id"
        type="button"
        :aria-pressed="paymentMethod === option.id"
        :disabled="submitting || !!paidReference"
        :class="[
          'group rounded-2xl border-2 p-5 text-left transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50',
          paymentMethod === option.id
            ? 'border-primary bg-primary-50 shadow-glow-primary'
            : 'border-secondary-100 bg-card hover:border-primary-200 hover:bg-primary-50/40',
        ]"
        @click="select(option.id)"
      >
        <div class="flex items-start gap-3">
          <div
            :class="[
              'flex size-11 items-center justify-center rounded-xl',
              paymentMethod === option.id ? 'bg-primary text-primary-foreground' : 'bg-secondary-100 text-secondary-700',
            ]"
          >
            <component :is="option.icon" class="size-5" />
          </div>
          <div class="flex-1">
            <p class="text-base font-bold text-secondary-900">{{ option.label }}</p>
            <p class="mt-0.5 text-xs text-secondary-500">{{ option.desc }}</p>
          </div>
          <div
            :class="[
              'flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
              paymentMethod === option.id ? 'border-primary bg-primary' : 'border-secondary-200 bg-card',
            ]"
          >
            <Check v-if="paymentMethod === option.id" class="size-3.5 text-primary-foreground" />
          </div>
        </div>
      </button>
    </div>

    <!-- Error -->
    <div
      v-if="localError"
      class="flex items-start gap-3 rounded-xl border border-tertiary-200 bg-tertiary-50 p-4"
    >
      <AlertTriangle class="size-5 shrink-0 text-tertiary-500" />
      <p class="text-sm font-medium text-tertiary-700">{{ localError }}</p>
    </div>

    <div class="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
      <button
        type="button"
        class="btn-ghost border border-secondary-100"
        :disabled="submitting || !!paidReference"
        @click="app.prev()"
      >
        <ArrowLeft class="size-4" /> Back
      </button>
      <button
        type="button"
        class="btn-primary"
        :disabled="submitting || !paymentMethod"
        @click="pay"
      >
        <span
          v-if="submitting"
          class="size-4 rounded-full border-2 border-current border-t-transparent animate-spin"
          aria-hidden="true"
        />
        {{
          submitting
            ? 'Processing…'
            : paidReference
              ? 'Retry issuing the policy'
              : paymentMethod === 'WALLET'
                ? `Charge wallet · ${formatNaira(premium)}`
                : paymentMethod === 'PAYSTACK'
                  ? `Pay with Paystack · ${formatNaira(premium)}`
                  : `Pay ${formatNaira(premium)}`
        }}
      </button>
    </div>
  </div>
</template>
