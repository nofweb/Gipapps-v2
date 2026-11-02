<script setup lang="ts">
import { ArrowLeft, ArrowRight, Check, FileText, Pencil } from 'lucide-vue-next'
import { storeToRefs } from 'pinia'
import { usePersonalAccidentApplicationStore, PERSONAL_ACCIDENT_ID_TYPES } from '~/stores/personal-accident/application'
import { useLocationStore } from '~/stores/location'
import { formatNaira, formatDate } from '~/utils/format'

const app = usePersonalAccidentApplicationStore()
const {
  plan,
  holderName,
  email,
  phoneNumber,
  gender,
  dateOfBirth,
  nin,
  contactAddress,
  stateId,
  lgaId,
  occupation,
  sector,
  identification,
  idNumber,
  identificationDocument,
  currentPhotograph,
  premium,
} = storeToRefs(app)

// The application is persisted but the lookup lists aren't, so reload them after a page refresh.
const location = useLocationStore()
onMounted(() => {
  location.fetchStates().catch(() => {})
  if (stateId.value) location.fetchLgas(stateId.value).catch(() => {})
})

const idTypeLabel = computed(() =>
  PERSONAL_ACCIDENT_ID_TYPES.find(t => t.value === identification.value)?.label ?? identification.value)

const documents = computed(() =>
  [
    { label: 'Identification document', file: identificationDocument.value },
    { label: 'Current photograph', file: currentPhotograph.value },
  ].filter(d => d.file !== null))
</script>

<template>
  <div class="space-y-6">
    <header>
      <h2 class="text-xl font-bold text-secondary-900">Review the application</h2>
      <p class="mt-1 text-sm text-secondary-500">Make sure everything looks right before you pay.</p>
    </header>

    <!-- Premium hero -->
    <div class="rounded-2xl bg-gradient-hero p-6 text-white">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p class="text-xs font-semibold uppercase tracking-widest text-primary">Total premium</p>
          <p class="mt-2 text-3xl font-bold tabular-nums">{{ formatNaira(premium) }}</p>
          <p class="mt-1 text-sm text-secondary-300">{{ plan?.name }} · Personal Accident</p>
        </div>
        <button type="button" class="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer" @click="app.goTo(1)">
          <Pencil class="size-3.5" /> Change plan
        </button>
      </div>
      <ul v-if="plan?.benefits.length" class="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <li v-for="benefit in plan.benefits" :key="benefit" class="flex items-start gap-2 text-xs text-secondary-200">
          <Check class="size-3.5 mt-0.5 shrink-0 text-primary" />
          {{ benefit }}
        </li>
      </ul>
    </div>

    <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <!-- Holder -->
      <section class="card p-5">
        <div class="flex items-center justify-between">
          <h3 class="text-sm font-bold uppercase tracking-widest text-secondary-500">Policy holder</h3>
          <button type="button" class="inline-flex items-center gap-1 text-xs font-semibold text-primary-700 hover:underline cursor-pointer" @click="app.goTo(2)">
            <Pencil class="size-3.5" /> Edit
          </button>
        </div>
        <dl class="mt-3 space-y-2 text-sm">
          <div class="flex justify-between gap-3">
            <dt class="text-secondary-500">Name</dt>
            <dd class="font-medium text-secondary-900 text-right">{{ holderName || '—' }}</dd>
          </div>
          <div class="flex justify-between gap-3">
            <dt class="text-secondary-500">Gender</dt>
            <dd class="font-medium text-secondary-900 capitalize">{{ gender || '—' }}</dd>
          </div>
          <div class="flex justify-between gap-3">
            <dt class="text-secondary-500">Date of birth</dt>
            <dd class="font-medium text-secondary-900">{{ formatDate(dateOfBirth) }}</dd>
          </div>
          <div class="flex justify-between gap-3">
            <dt class="text-secondary-500">NIN</dt>
            <dd class="font-medium text-secondary-900 tabular-nums">{{ nin }}</dd>
          </div>
          <div class="flex justify-between gap-3">
            <dt class="text-secondary-500">Email</dt>
            <dd class="font-medium text-secondary-900 text-right break-all">{{ email }}</dd>
          </div>
          <div class="flex justify-between gap-3">
            <dt class="text-secondary-500">Phone</dt>
            <dd class="font-medium text-secondary-900">{{ phoneNumber }}</dd>
          </div>
          <div class="flex justify-between gap-3">
            <dt class="text-secondary-500">Occupation</dt>
            <dd class="font-medium text-secondary-900 text-right">{{ occupation }}</dd>
          </div>
          <div class="flex justify-between gap-3">
            <dt class="text-secondary-500">Sector</dt>
            <dd class="font-medium text-secondary-900 text-right">{{ sector }}</dd>
          </div>
          <div class="flex justify-between gap-3">
            <dt class="text-secondary-500">State</dt>
            <dd class="font-medium text-secondary-900 text-right">{{ location.stateName(stateId) }}</dd>
          </div>
          <div class="flex justify-between gap-3">
            <dt class="text-secondary-500">Local government</dt>
            <dd class="font-medium text-secondary-900 text-right">{{ location.lgaName(stateId, lgaId) }}</dd>
          </div>
          <div>
            <dt class="text-secondary-500">Contact address</dt>
            <dd class="mt-0.5 text-secondary-900">{{ contactAddress }}</dd>
          </div>
        </dl>
      </section>

      <!-- Identification -->
      <section class="card p-5">
        <div class="flex items-center justify-between">
          <h3 class="text-sm font-bold uppercase tracking-widest text-secondary-500">Identification</h3>
          <button type="button" class="inline-flex items-center gap-1 text-xs font-semibold text-primary-700 hover:underline cursor-pointer" @click="app.goTo(3)">
            <Pencil class="size-3.5" /> Edit
          </button>
        </div>
        <dl class="mt-3 space-y-2 text-sm">
          <div class="flex justify-between gap-3">
            <dt class="text-secondary-500">ID type</dt>
            <dd class="font-medium text-secondary-900 text-right">{{ idTypeLabel }}</dd>
          </div>
          <div class="flex justify-between gap-3">
            <dt class="text-secondary-500">ID number</dt>
            <dd class="font-medium text-secondary-900 tabular-nums">{{ idNumber }}</dd>
          </div>
        </dl>
        <div class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <a
            v-for="doc in documents"
            :key="doc.label"
            :href="doc.file!.url"
            target="_blank"
            rel="noopener"
            class="flex items-center gap-3 rounded-xl border border-secondary-100 p-3 transition hover:border-primary-200"
          >
            <img
              v-if="doc.file!.type.startsWith('image/')"
              :src="doc.file!.url"
              :alt="doc.label"
              class="size-12 shrink-0 overflow-hidden rounded-lg bg-secondary-50 object-cover text-[0px]"
            >
            <span v-else class="flex size-12 shrink-0 items-center justify-center rounded-lg bg-secondary-50">
              <FileText class="size-6 text-secondary-400" />
            </span>
            <span class="min-w-0">
              <span class="block text-xs text-secondary-500">{{ doc.label }}</span>
              <span class="block truncate text-sm font-medium text-secondary-900">{{ doc.file!.name }}</span>
            </span>
          </a>
        </div>
      </section>
    </div>

    <div class="flex justify-between">
      <button type="button" class="btn-ghost border border-secondary-100" @click="app.prev()">
        <ArrowLeft class="size-4" /> Back
      </button>
      <button type="button" class="btn-primary" @click="app.next()">
        Continue to payment <ArrowRight class="size-4" />
      </button>
    </div>
  </div>
</template>
