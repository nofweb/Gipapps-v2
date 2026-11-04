<script setup lang="ts">
import { BadgeCheck, Download, Plus, HeartPulse, AlertTriangle } from 'lucide-vue-next'
import { storeToRefs } from 'pinia'
import { toast } from 'vue-sonner'
import { usePersonalAccidentApplicationStore } from '~/stores/personal-accident/application'
import { usePersonalAccidentStore } from '~/stores/personal-accident'
import { formatNaira, formatDate } from '~/utils/format'

const app = usePersonalAccidentApplicationStore()
const pa = usePersonalAccidentStore()
const { createdPolicy: policy, tier } = storeToRefs(app)
const { certificateLoading } = storeToRefs(pa)

const downloadError = ref<string | null>(null)

async function download() {
  if (!policy.value?.policy_number) return
  downloadError.value = null
  try {
    await pa.downloadCertificate(policy.value.policy_number)
  }
  catch (err) {
    downloadError.value = err instanceof Error ? err.message : 'Could not download the certificate.'
    toast.error(downloadError.value)
  }
}

function buyAnother() {
  app.reset()
}

function finish() {
  app.reset()
  navigateTo('/personal-accident')
}
</script>

<template>
  <div v-if="policy" class="mx-auto max-w-xl space-y-6 py-4 text-center">
    <div class="mx-auto flex size-16 items-center justify-center rounded-2xl bg-primary-50">
      <BadgeCheck class="size-8 text-primary-700" />
    </div>

    <div>
      <h2 class="text-2xl font-bold text-secondary-900">Policy issued</h2>
      <p class="mt-2 text-sm text-secondary-600">
        {{ [policy.first_name, policy.other_names, policy.last_name].filter(Boolean).join(' ') }} is now covered under
        {{ policy.plan }}<template v-if="tier"> (Tier {{ tier.code }})</template>.
      </p>
    </div>

    <div class="rounded-2xl border border-secondary-100 bg-card p-5 text-left">
      <p class="text-sm font-semibold text-secondary-900">Policy details</p>
      <dl class="mt-3 space-y-2 text-sm">
        <div class="flex justify-between gap-3">
          <dt class="text-secondary-500">Policy number</dt>
          <dd class="break-all text-right font-mono text-xs font-semibold text-secondary-900">{{ policy.policy_number }}</dd>
        </div>
        <div v-if="policy.certificate_number" class="flex justify-between gap-3">
          <dt class="text-secondary-500">Certificate number</dt>
          <dd class="break-all text-right font-mono text-xs font-semibold text-secondary-900">{{ policy.certificate_number }}</dd>
        </div>
        <div class="flex justify-between gap-3">
          <dt class="text-secondary-500">Premium</dt>
          <dd class="font-medium tabular-nums text-secondary-900">{{ formatNaira(policy.policy_amount) }}</dd>
        </div>
        <div class="flex justify-between gap-3">
          <dt class="text-secondary-500">Cover period</dt>
          <dd class="text-right font-medium text-secondary-900">
            {{ formatDate(policy.effective_cover_date) }} – {{ formatDate(policy.expiration_date) }}
          </dd>
        </div>
        <div v-if="policy.payment_method" class="flex justify-between gap-3">
          <dt class="text-secondary-500">Paid by</dt>
          <dd class="font-medium capitalize text-secondary-900">{{ policy.payment_method.toLowerCase() }}</dd>
        </div>
        <div class="flex justify-between gap-3">
          <dt class="text-secondary-500">Email</dt>
          <dd class="break-all text-right font-medium text-secondary-900">{{ policy.email }}</dd>
        </div>
      </dl>
    </div>

    <div
      v-if="downloadError"
      class="flex items-start gap-3 rounded-xl border border-tertiary-200 bg-tertiary-50 p-4 text-left"
    >
      <AlertTriangle class="size-5 shrink-0 text-tertiary-500" />
      <p class="text-sm font-medium text-tertiary-700">{{ downloadError }}</p>
    </div>

    <div class="flex flex-wrap justify-center gap-3">
      <button type="button" class="btn-primary" :disabled="certificateLoading" @click="download">
        <span
          v-if="certificateLoading"
          class="size-4 rounded-full border-2 border-current border-t-transparent animate-spin"
          aria-hidden="true"
        />
        <Download v-else class="size-4" />
        {{ certificateLoading ? 'Downloading…' : 'Download certificate' }}
      </button>
      <button type="button" class="btn-ghost border border-secondary-100" @click="buyAnother">
        <Plus class="size-4" /> Buy another policy
      </button>
      <button type="button" class="btn-ghost border border-secondary-100" @click="finish">
        <HeartPulse class="size-4" /> Back to Personal Accident
      </button>
    </div>
  </div>
</template>
