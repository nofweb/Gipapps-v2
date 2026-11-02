<script setup lang="ts">
import { ArrowLeft, ArrowRight, ShieldCheck, AlertTriangle, RotateCcw } from 'lucide-vue-next'
import { storeToRefs } from 'pinia'
import { toast } from 'vue-sonner'
import { usePersonalAccidentApplicationStore } from '~/stores/personal-accident/application'
import { useHomeshieldStore } from '~/stores/homeshield'
import { useLocationStore } from '~/stores/location'

const app = usePersonalAccidentApplicationStore()
// Sectors come from the shared /industry/all-sectors list, already cached by the Homeshield store.
const homeshield = useHomeshieldStore()
const { sectors, sectorsLoading } = storeToRefs(homeshield)

const location = useLocationStore()
const { states, statesLoading, statesError, lgasByState, lgasLoading, lgasError } = storeToRefs(location)

onMounted(() => {
  homeshield.fetchSectors().catch(() => {})
  location.fetchStates().catch(() => {})
})

const {
  firstName,
  lastName,
  otherNames,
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
  verified,
  verifying,
  verifyError,
} = storeToRefs(app)

const errors = ref<Record<string, string>>({})
const ninInput = ref(nin.value)

const lgas = computed(() => (stateId.value ? lgasByState.value[stateId.value] ?? [] : []))
const lgaPlaceholder = computed(() => {
  if (!stateId.value) return 'Select a state first'
  return lgasLoading.value ? 'Loading local governments…' : 'Select a local government'
})

// A new state invalidates the chosen LGA. `before` is undefined on the immediate run, which
// keeps a saved LGA when coming back to this step.
watch(stateId, (id, before) => {
  if (before !== undefined && id !== before) lgaId.value = null
  if (id) location.fetchLgas(id).catch(() => {})
}, { immediate: true })

// Clear a field's error as soon as it changes, rather than on the next Continue.
const fields = { firstName, lastName, email, phoneNumber, gender, dateOfBirth, contactAddress, stateId, lgaId, occupation, sector }
for (const [key, field] of Object.entries(fields)) {
  watch(field, () => { delete errors.value[key] })
}
watch(ninInput, () => { delete errors.value.nin })

const today = (() => {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
})()

// Digits only, capped at 11. No `maxlength`, so a pasted "0803-123-4567" isn't cut short before stripping.
function digitsFrom(e: Event): string {
  const input = e.target as HTMLInputElement
  input.value = input.value.replace(/\D/g, '').slice(0, 11)
  return input.value
}

async function verify() {
  errors.value = {}
  const id = ninInput.value.trim()
  if (!/^[0-9]{11}$/.test(id)) {
    errors.value.nin = 'NIN must be 11 digits'
    return
  }
  try {
    await app.verifyNin(id)
    toast.success('NIN verified')
  }
  catch {
    toast.error(verifyError.value || 'NIN verification failed')
  }
}

// Keeps the details already filled in; only the NIN has to be verified again.
function reverify() {
  app.clearVerification()
}

function validate() {
  const e: Record<string, string> = {}
  if (!firstName.value.trim()) e.firstName = 'First name is required'
  if (!lastName.value.trim()) e.lastName = 'Last name is required'
  if (!email.value.trim()) e.email = 'Email is required'
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) e.email = 'Enter a valid email'
  if (!/^0\d{10}$/.test(phoneNumber.value.trim())) e.phoneNumber = 'Enter an 11-digit phone number starting with 0'
  if (!gender.value) e.gender = 'Please select a gender'
  if (!dateOfBirth.value) e.dateOfBirth = 'Date of birth is required'
  else if (dateOfBirth.value > today) e.dateOfBirth = 'Date of birth cannot be in the future'
  if (!contactAddress.value.trim()) e.contactAddress = 'Contact address is required'
  if (!stateId.value) e.stateId = 'Please select a state'
  if (!lgaId.value) e.lgaId = 'Please select a local government'
  if (!occupation.value.trim()) e.occupation = 'Occupation is required'
  if (!sector.value) e.sector = 'Please select a sector'
  errors.value = e
  return Object.keys(e).length === 0
}

function proceed() {
  if (!verified.value) {
    errors.value.nin = 'Please verify the NIN first'
    return
  }
  if (!validate()) return
  app.next()
}
</script>

<template>
  <div class="space-y-6">
    <header>
      <h2 class="text-xl font-bold text-secondary-900">Personal information</h2>
      <p class="mt-1 text-sm text-secondary-500">
        We'll verify the NIN before you can fill in the rest.
      </p>
    </header>

    <!-- Verification block -->
    <section
      :class="[
        'rounded-2xl border-2 p-5 transition-colors',
        verified
          ? 'border-primary-200 bg-primary-50/60'
          : 'border-secondary-100 bg-secondary-50/60',
      ]"
    >
      <div class="flex flex-wrap items-end gap-3">
        <div class="flex-1 min-w-[14rem]">
          <label class="input-label flex items-center gap-2" for="pa-nin">
            <ShieldCheck :class="['size-4', verified ? 'text-primary-700' : 'text-secondary-400']" />
            NIN
            <span
              v-if="verified"
              class="ml-auto inline-flex items-center gap-1 rounded-full bg-primary text-primary-foreground px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
            >
              Verified
            </span>
          </label>
          <input
            id="pa-nin"
            :value="ninInput"
            type="text"
            inputmode="numeric"
            class="input-field"
            placeholder="12345678901"
            :disabled="verified || verifying"
            @input="ninInput = digitsFrom($event)"
            @keydown.enter.prevent="verify"
          >
        </div>
        <button
          v-if="!verified"
          type="button"
          class="btn-primary h-11"
          :disabled="verifying"
          @click="verify"
        >
          <span
            v-if="verifying"
            class="size-4 rounded-full border-2 border-current border-t-transparent animate-spin"
            aria-hidden="true"
          />
          {{ verifying ? 'Verifying…' : 'Verify' }}
        </button>
        <button
          v-else
          type="button"
          class="btn-ghost border border-secondary-100 h-11"
          @click="reverify"
        >
          <RotateCcw class="size-4" /> Re-verify
        </button>
      </div>

      <p v-if="errors.nin" class="mt-2 text-xs text-tertiary-500">{{ errors.nin }}</p>
      <div
        v-if="verifyError && !verified"
        class="mt-3 flex items-start gap-2 rounded-xl border border-tertiary-200 bg-tertiary-50 p-3"
      >
        <AlertTriangle class="size-4 shrink-0 text-tertiary-500" />
        <p class="text-xs font-medium text-tertiary-700">{{ verifyError }}</p>
      </div>
    </section>

    <!-- Form (locked until verified) -->
    <fieldset
      :disabled="!verified"
      :class="[
        'space-y-4 transition-opacity',
        verified ? 'opacity-100' : 'opacity-60 pointer-events-none',
      ]"
    >
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label class="input-label" for="pa-firstName">First name</label>
          <input id="pa-firstName" v-model="firstName" type="text" class="input-field" placeholder="Enter first name">
          <p v-if="errors.firstName" class="mt-1 text-xs text-tertiary-500">{{ errors.firstName }}</p>
        </div>
        <div>
          <label class="input-label" for="pa-lastName">Last name</label>
          <input id="pa-lastName" v-model="lastName" type="text" class="input-field" placeholder="Enter last name">
          <p v-if="errors.lastName" class="mt-1 text-xs text-tertiary-500">{{ errors.lastName }}</p>
        </div>

        <div class="sm:col-span-2">
          <label class="input-label" for="pa-otherNames">Other names <span class="font-normal text-secondary-400">(optional)</span></label>
          <input id="pa-otherNames" v-model="otherNames" type="text" class="input-field" placeholder="Middle or other names">
        </div>

        <div>
          <label class="input-label" for="pa-email">Email address</label>
          <input id="pa-email" v-model="email" type="email" class="input-field" placeholder="Enter email address">
          <p v-if="errors.email" class="mt-1 text-xs text-tertiary-500">{{ errors.email }}</p>
        </div>
        <div>
          <label class="input-label" for="pa-phone">Phone number</label>
          <input
            id="pa-phone"
            :value="phoneNumber"
            type="tel"
            inputmode="numeric"
            class="input-field"
            placeholder="08012345678"
            @input="phoneNumber = digitsFrom($event)"
          >
          <p v-if="errors.phoneNumber" class="mt-1 text-xs text-tertiary-500">{{ errors.phoneNumber }}</p>
        </div>

        <div>
          <span id="pa-gender-label" class="input-label">Gender</span>
          <div role="radiogroup" aria-labelledby="pa-gender-label" class="grid grid-cols-2 gap-2">
            <button
              v-for="opt in [{ id: 'male', label: 'Male' }, { id: 'female', label: 'Female' }] as const"
              :key="opt.id"
              type="button"
              role="radio"
              :aria-checked="gender === opt.id"
              :class="[
                'h-11 rounded-xl border-2 text-sm font-semibold transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                gender === opt.id
                  ? 'border-primary bg-primary-50 text-secondary-900'
                  : 'border-secondary-100 bg-card text-secondary-600 hover:border-primary-200',
              ]"
              @click="gender = opt.id"
            >
              {{ opt.label }}
            </button>
          </div>
          <p v-if="errors.gender" class="mt-1 text-xs text-tertiary-500">{{ errors.gender }}</p>
        </div>
        <div>
          <label class="input-label" for="pa-dob">Date of birth</label>
          <input id="pa-dob" v-model="dateOfBirth" type="date" :max="today" class="input-field">
          <p v-if="errors.dateOfBirth" class="mt-1 text-xs text-tertiary-500">{{ errors.dateOfBirth }}</p>
        </div>

        <div>
          <label class="input-label" for="pa-occupation">Occupation</label>
          <input id="pa-occupation" v-model="occupation" type="text" class="input-field" placeholder="e.g. Software Engineer">
          <p v-if="errors.occupation" class="mt-1 text-xs text-tertiary-500">{{ errors.occupation }}</p>
        </div>
        <div>
          <label class="input-label" for="pa-sector">Sector</label>
          <select id="pa-sector" v-model="sector" class="input-field" :disabled="sectorsLoading">
            <option value="" disabled>
              {{ sectorsLoading ? 'Loading sectors…' : 'Select a sector' }}
            </option>
            <option v-for="s in sectors" :key="s.id ?? s.name" :value="s.name">
              {{ s.name }}
            </option>
          </select>
          <p v-if="errors.sector" class="mt-1 text-xs text-tertiary-500">{{ errors.sector }}</p>
        </div>

        <div class="sm:col-span-2">
          <label class="input-label" for="pa-address">Contact address</label>
          <textarea
            id="pa-address"
            v-model="contactAddress"
            rows="2"
            class="input-field"
            placeholder="Enter contact address"
          />
          <p v-if="errors.contactAddress" class="mt-1 text-xs text-tertiary-500">{{ errors.contactAddress }}</p>
        </div>

        <div>
          <label class="input-label" for="pa-state">State</label>
          <select id="pa-state" v-model.number="stateId" class="input-field" :disabled="statesLoading">
            <option :value="null" disabled>
              {{ statesLoading ? 'Loading states…' : 'Select a state' }}
            </option>
            <option v-for="s in states" :key="s.id" :value="s.id">
              {{ s.name }}
            </option>
          </select>
          <p v-if="errors.stateId || statesError" class="mt-1 text-xs text-tertiary-500">{{ errors.stateId || statesError }}</p>
        </div>
        <div>
          <label class="input-label" for="pa-lga">Local government</label>
          <select id="pa-lga" v-model.number="lgaId" class="input-field" :disabled="!stateId || lgasLoading">
            <option :value="null" disabled>
              {{ lgaPlaceholder }}
            </option>
            <option v-for="l in lgas" :key="l.id" :value="l.id">
              {{ l.name }}
            </option>
          </select>
          <p v-if="errors.lgaId || lgasError" class="mt-1 text-xs text-tertiary-500">{{ errors.lgaId || lgasError }}</p>
        </div>
      </div>
    </fieldset>

    <div class="flex justify-between">
      <button type="button" class="btn-ghost border border-secondary-100" @click="app.prev()">
        <ArrowLeft class="size-4" /> Back
      </button>
      <button type="button" class="btn-primary" :disabled="!verified" @click="proceed">
        Continue <ArrowRight class="size-4" />
      </button>
    </div>
  </div>
</template>
