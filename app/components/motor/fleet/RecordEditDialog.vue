<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { X, Loader2, Info, AlertTriangle } from 'lucide-vue-next'
import {
  DialogRoot,
  DialogPortal,
  DialogOverlay,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from 'reka-ui'
import { useFleetStore } from '~/stores/motor/fleet'
import { useMotorStore } from '~/stores/motor'
import type { FleetRecord, FleetRecordUpdate, FleetRecordData } from '~/types/fleet'
import { PREMIUM_TYPE_LABELS, INSURANCE_CLASS_LABELS, INSURANCE_CLASS_TO_CODE, VEHICLE_TYPE_LABELS } from '~/utils/motor-constants'

/** Edit one fleet record. Open by setting v-model:record; closes by setting it to null. */
const props = defineProps<{ fleetBatchId: string }>()
const record = defineModel<FleetRecord | null>('record', { required: true })

const fleet = useFleetStore()
const motor = useMotorStore()
const { savingRecordId } = storeToRefs(fleet)
const { makes, makesLoading } = storeToRefs(motor)

const open = computed({
  get: () => record.value !== null,
  set: (v: boolean) => { if (!v && savingRecordId.value === null) record.value = null },
})

type Option = { value: string; label: string }

const HOLDER_OPTIONS: Option[] = [
  { value: 'individual', label: 'Individual' },
  { value: 'corporate', label: 'Corporate' },
]
const ID_OPTIONS: Record<string, Option[]> = {
  individual: [
    { value: 'nin', label: 'NIN' },
    { value: 'drivers_licence', label: "Driver's Licence" },
    { value: 'passport', label: 'International Passport' },
    { value: 'voters_card', label: "Voter's Card" },
  ],
  corporate: [
    { value: 'cac', label: 'CAC' },
    { value: 'government', label: 'Government' },
  ],
}
const VARIANT_OPTIONS: Option[] = ['EZ Drive', 'EZ Drive Plus', 'EZ Drive Elite'].map(v => ({ value: v, label: v }))
const PREMIUM_OPTIONS: Option[] = Object.entries(PREMIUM_TYPE_LABELS).map(([value, label]) => ({ value, label }))
const POLICY_OPTIONS: Option[] = (Object.keys(INSURANCE_CLASS_TO_CODE) as (keyof typeof INSURANCE_CLASS_TO_CODE)[])
  .map(k => ({ value: INSURANCE_CLASS_TO_CODE[k], label: `${INSURANCE_CLASS_LABELS[k]} (${INSURANCE_CLASS_TO_CODE[k]})` }))
const VEHICLE_TYPE_OPTIONS: Option[] = Object.entries(VEHICLE_TYPE_LABELS).map(([k, label]) => ({ value: k.toUpperCase(), label }))
const SECTOR_OPTIONS: Option[] = ['Private', 'Public'].map(v => ({ value: v, label: v }))

/** Keep a value the record already has even when it isn't in our list. */
function withCurrent(opts: Option[], current: string): Option[] {
  if (!current || opts.some(o => o.value.toLowerCase() === current.toLowerCase())) return opts
  return [{ value: current, label: current }, ...opts]
}
/** Match a stored value to an option case-insensitively, so "saloon" selects "SALOON". */
function normalize(opts: Option[], v: string) {
  return opts.find(o => o.value.toLowerCase() === v.toLowerCase())?.value ?? v
}

function emptyForm() {
  return {
    holder_type: '',
    identification: '',
    id_number: '',
    owner_name: '',
    phone_number: '',
    email: '',
    contact_address: '',
    make_id: '',
    vehicle_make: '',
    model_id: '',
    vehicle_model: '',
    registration_number: '',
    chasis_number: '',
    engine_number: '',
    vehicle_color: '',
    year_of_make: '',
    vehicle_type: '',
    variance: '',
    car_value: '',
    premium_type: '',
    policy_type: '',
    sector: '',
  }
}

const form = reactive(emptyForm())
const errors = reactive<Record<string, string>>({})
const loadingData = ref(false)
const loadError = ref<string | null>(null)

const modelOptions = computed(() => (form.make_id ? motor.modelsFor(form.make_id) : []))
const idOptions = computed(() => withCurrent(ID_OPTIONS[form.holder_type] ?? [...ID_OPTIONS.individual!, ...ID_OPTIONS.corporate!], form.identification))
const variantOptions = computed(() => withCurrent(VARIANT_OPTIONS, form.variance))
const premiumOptions = computed(() => withCurrent(PREMIUM_OPTIONS, form.premium_type))
const policyOptions = computed(() => withCurrent(POLICY_OPTIONS, form.policy_type))
const vehicleTypeOptions = computed(() => withCurrent(VEHICLE_TYPE_OPTIONS, form.vehicle_type))
const sectorOptions = computed(() => withCurrent(SECTOR_OPTIONS, form.sector))
const holderOptions = computed(() => withCurrent(HOLDER_OPTIONS, form.holder_type))

const str = (v: unknown) => (v == null ? '' : String(v))

/** Select make/model by id, falling back to a case-insensitive name match. */
function syncMakeModel(makeId: unknown, makeName: string, modelId: unknown, modelName: string) {
  const make = makes.value.find(m => String(m.id) === str(makeId))
    ?? makes.value.find(m => m.name.toLowerCase() === makeName.toLowerCase())
  form.make_id = make ? String(make.id) : ''
  form.vehicle_make = make?.name ?? makeName
  const models = make ? motor.modelsFor(make.id) : []
  const model = models.find(m => String(m.id) === str(modelId))
    ?? models.find(m => m.name.toLowerCase() === modelName.toLowerCase())
  form.model_id = model ? String(model.id) : ''
  form.vehicle_model = model?.name ?? modelName
}

function fill(r: FleetRecord, d: FleetRecordData) {
  Object.assign(form, emptyForm(), {
    holder_type: normalize(HOLDER_OPTIONS, str(d.holder_type ?? r.holder_type)),
    identification: str(d.identification).toLowerCase(),
    id_number: str(d.id_number),
    owner_name: str(r.owner_name ?? d.owner_name) || [d.first_name, d.surname].filter(Boolean).join(' ') || str(d.company_name),
    phone_number: str(d.phone_number),
    email: str(d.email),
    contact_address: str(d.contact_address),
    registration_number: str(d.registration_number ?? r.registration_number),
    chasis_number: str(d.chasis_number ?? r.chasis_number),
    engine_number: str(d.engine_number),
    vehicle_color: str(d.vehicle_color),
    year_of_make: str(d.year_of_make),
    vehicle_type: normalize(VEHICLE_TYPE_OPTIONS, str(d.vehicle_type)),
    variance: normalize(VARIANT_OPTIONS, str(d.variance)),
    car_value: str(d.car_value),
    premium_type: normalize(PREMIUM_OPTIONS, str(d.premium_type)),
    policy_type: normalize(POLICY_OPTIONS, str(d.policy_type)),
    sector: normalize(SECTOR_OPTIONS, str(d.sector)),
  })
  syncMakeModel(
    d.vehicle_make_id ?? r.vehicle_make_id, str(d.vehicle_make ?? r.vehicle_make),
    d.vehicle_model_id ?? r.vehicle_model_id, str(d.vehicle_model ?? r.vehicle_model),
  )
}

watch(record, async (r) => {
  if (!r) return
  for (const k of Object.keys(errors)) delete errors[k]
  loadError.value = null
  loadingData.value = true
  // Prefill straight away from what the list row has, then fill the rest from the full record.
  await motor.fetchMakes().catch(() => {})
  fill(r, {})
  try {
    const detail = await fleet.fetchRecordData(props.fleetBatchId, r.record_id)
    if (record.value?.record_id === r.record_id) fill(r, detail?.data ?? {})
  }
  catch {
    loadError.value = "Couldn't load all of this vehicle's details. Check every field before saving."
  }
  finally {
    loadingData.value = false
  }
}, { immediate: true })

watch(() => form.holder_type, (h, prev) => {
  if (prev && h !== prev && !(ID_OPTIONS[h] ?? []).some(o => o.value === form.identification)) form.identification = ''
})

function onMakeChange() {
  form.vehicle_make = makes.value.find(m => String(m.id) === form.make_id)?.name ?? ''
  form.model_id = ''
  form.vehicle_model = ''
}

function onModelChange() {
  form.vehicle_model = modelOptions.value.find(m => String(m.id) === form.model_id)?.name ?? ''
}

const REQUIRED: [keyof ReturnType<typeof emptyForm>, string][] = [
  ['holder_type', 'Select a holder type'],
  ['identification', 'Select an ID type'],
  ['id_number', 'ID number is required'],
  ['owner_name', 'Owner name is required'],
  ['phone_number', 'Phone number is required'],
  ['vehicle_make', 'Select a vehicle make'],
  ['vehicle_model', 'Select a vehicle model'],
  ['registration_number', 'Registration number is required'],
  ['chasis_number', 'Chassis number is required'],
  ['variance', 'Select a variant'],
  ['premium_type', 'Select a premium type'],
  ['policy_type', 'Select a policy type'],
]

function validate() {
  for (const k of Object.keys(errors)) delete errors[k]
  for (const [k, msg] of REQUIRED) if (!String(form[k]).trim()) errors[k] = msg
  if (form.identification === 'nin' && form.id_number && !/^\d{11}$/.test(form.id_number.trim())) errors.id_number = 'NIN must be 11 digits'
  if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errors.email = 'Enter a valid email'
  if (form.year_of_make && !/^\d{4}$/.test(form.year_of_make.trim())) errors.year_of_make = 'Enter a 4-digit year'
  const value = Number(String(form.car_value).replace(/,/g, ''))
  if (!form.car_value || !Number.isFinite(value) || value <= 0) errors.car_value = 'Enter the vehicle value'
  return Object.keys(errors).length === 0
}

async function save() {
  const r = record.value
  if (!r || !validate()) return

  const payload: FleetRecordUpdate = {
    holder_type: form.holder_type,
    id_number: form.id_number.trim(),
    identification: form.identification,
    owner_name: form.owner_name.trim(),
    phone_number: form.phone_number.trim(),
    email: form.email.trim(),
    contact_address: form.contact_address.trim(),
    vehicle_make: form.vehicle_make,
    vehicle_model: form.vehicle_model,
    registration_number: form.registration_number.trim().toUpperCase(),
    chasis_number: form.chasis_number.trim().toUpperCase(),
    engine_number: form.engine_number.trim(),
    vehicle_color: form.vehicle_color.trim(),
    year_of_make: form.year_of_make.trim(),
    vehicle_type: form.vehicle_type,
    variance: form.variance,
    car_value: Number(String(form.car_value).replace(/,/g, '')),
    premium_type: form.premium_type,
    policy_type: form.policy_type,
    sector: form.sector,
  }
  try {
    await fleet.updateRecord(props.fleetBatchId, r.record_id, payload)
    record.value = null
  }
  catch {
    // Error toast is shown by the axios interceptor.
  }
}

const busy = computed(() => savingRecordId.value !== null)
</script>

<template>
  <DialogRoot v-model:open="open">
    <DialogPortal>
      <DialogOverlay class="fixed inset-0 z-50 bg-secondary-900/50 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
      <DialogContent
        class="fixed left-1/2 top-1/2 z-50 max-h-[calc(100vh-2rem)] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl border border-secondary-100 bg-card shadow-2xl focus:outline-none data-[state=open]:animate-scale-in"
        @escape-key-down="(e: Event) => busy && e.preventDefault()"
        @pointer-down-outside="(e: Event) => busy && e.preventDefault()"
      >
        <div class="relative bg-gradient-to-br from-primary-100 to-primary-50 px-6 pt-6 pb-5">
          <DialogTitle class="text-lg font-bold text-secondary-900">Edit record</DialogTitle>
          <DialogDescription class="mt-0.5 flex items-center gap-2 text-xs text-secondary-600">
            Row {{ record?.row_number }} · correct the details for this vehicle.
            <span v-if="loadingData" class="inline-flex items-center gap-1 text-secondary-500"><Loader2 class="size-3 animate-spin" /> Loading details…</span>
          </DialogDescription>
          <DialogClose
            class="absolute right-3 top-3 flex size-8 items-center justify-center rounded-xl text-secondary-500 hover:bg-card/60 hover:text-secondary-800 cursor-pointer disabled:opacity-50"
            aria-label="Close"
            :disabled="busy"
          >
            <X class="size-4" />
          </DialogClose>
        </div>

        <form class="space-y-6 px-6 py-5" novalidate @submit.prevent="save">
          <div v-if="loadError" class="flex gap-2 rounded-xl bg-tertiary-50 px-3 py-2 text-xs text-tertiary-700">
            <AlertTriangle class="mt-0.5 size-3.5 shrink-0" /> {{ loadError }}
          </div>
          <div
            v-if="record && (record.vehicle_make_suggestion || record.vehicle_model_suggestion)"
            class="flex gap-2 rounded-xl bg-warning/10 px-3 py-2 text-xs text-secondary-700"
          >
            <Info class="mt-0.5 size-3.5 shrink-0 text-warning" />
            <span>
              Uploaded as "{{ record.vehicle_make }} {{ record.vehicle_model }}".
              <template v-if="record.vehicle_make_suggestion">Suggested make: <b>{{ record.vehicle_make_suggestion }}</b>. </template>
              <template v-if="record.vehicle_model_suggestion">Suggested model: <b>{{ record.vehicle_model_suggestion }}</b>.</template>
            </span>
          </div>

          <!-- Owner -->
          <fieldset class="space-y-4">
            <legend class="mb-3 text-xs font-bold uppercase tracking-wider text-secondary-500">Owner</legend>
            <div class="grid gap-4 sm:grid-cols-2">
              <div>
                <label for="fr-holder" class="input-label">Holder type</label>
                <select id="fr-holder" v-model="form.holder_type" class="input-field cursor-pointer">
                  <option value="" disabled>Select holder type</option>
                  <option v-for="o in holderOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
                </select>
                <p v-if="errors.holder_type" class="mt-1 text-xs text-tertiary-600">{{ errors.holder_type }}</p>
              </div>
              <div>
                <label for="fr-owner" class="input-label">Owner name</label>
                <input id="fr-owner" v-model="form.owner_name" type="text" class="input-field">
                <p v-if="errors.owner_name" class="mt-1 text-xs text-tertiary-600">{{ errors.owner_name }}</p>
              </div>
              <div>
                <label for="fr-idtype" class="input-label">ID type</label>
                <select id="fr-idtype" v-model="form.identification" class="input-field cursor-pointer">
                  <option value="" disabled>Select ID type</option>
                  <option v-for="o in idOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
                </select>
                <p v-if="errors.identification" class="mt-1 text-xs text-tertiary-600">{{ errors.identification }}</p>
              </div>
              <div>
                <label for="fr-idnum" class="input-label">ID number</label>
                <input id="fr-idnum" v-model="form.id_number" type="text" class="input-field" :inputmode="form.identification === 'nin' ? 'numeric' : undefined">
                <p v-if="errors.id_number" class="mt-1 text-xs text-tertiary-600">{{ errors.id_number }}</p>
              </div>
              <div>
                <label for="fr-phone" class="input-label">Phone number</label>
                <input id="fr-phone" v-model="form.phone_number" type="tel" class="input-field">
                <p v-if="errors.phone_number" class="mt-1 text-xs text-tertiary-600">{{ errors.phone_number }}</p>
              </div>
              <div>
                <label for="fr-email" class="input-label">Email</label>
                <input id="fr-email" v-model="form.email" type="email" class="input-field">
                <p v-if="errors.email" class="mt-1 text-xs text-tertiary-600">{{ errors.email }}</p>
              </div>
            </div>
            <div>
              <label for="fr-address" class="input-label">Contact address</label>
              <input id="fr-address" v-model="form.contact_address" type="text" class="input-field">
            </div>
          </fieldset>

          <!-- Vehicle -->
          <fieldset class="space-y-4">
            <legend class="mb-3 text-xs font-bold uppercase tracking-wider text-secondary-500">Vehicle</legend>
            <div class="grid gap-4 sm:grid-cols-2">
              <div>
                <label for="fr-make" class="input-label">Vehicle make</label>
                <select id="fr-make" v-model="form.make_id" class="input-field cursor-pointer" :disabled="makesLoading" @change="onMakeChange">
                  <option value="" disabled>{{ makesLoading ? 'Loading…' : (form.vehicle_make ? `${form.vehicle_make} (not matched)` : 'Select make') }}</option>
                  <option v-for="m in makes" :key="m.id" :value="String(m.id)">{{ m.name }}</option>
                </select>
                <p v-if="errors.vehicle_make" class="mt-1 text-xs text-tertiary-600">{{ errors.vehicle_make }}</p>
              </div>
              <div>
                <label for="fr-model" class="input-label">Vehicle model</label>
                <select id="fr-model" v-model="form.model_id" class="input-field cursor-pointer" :disabled="!form.make_id" @change="onModelChange">
                  <option value="" disabled>{{ form.vehicle_model && !form.model_id ? `${form.vehicle_model} (not matched)` : 'Select model' }}</option>
                  <option v-for="m in modelOptions" :key="m.id" :value="String(m.id)">{{ m.name }}</option>
                </select>
                <p v-if="errors.vehicle_model" class="mt-1 text-xs text-tertiary-600">{{ errors.vehicle_model }}</p>
              </div>
              <div>
                <label for="fr-reg" class="input-label">Registration number</label>
                <input id="fr-reg" v-model="form.registration_number" type="text" class="input-field uppercase">
                <p v-if="errors.registration_number" class="mt-1 text-xs text-tertiary-600">{{ errors.registration_number }}</p>
              </div>
              <div>
                <label for="fr-chassis" class="input-label">Chassis number</label>
                <input id="fr-chassis" v-model="form.chasis_number" type="text" class="input-field uppercase">
                <p v-if="errors.chasis_number" class="mt-1 text-xs text-tertiary-600">{{ errors.chasis_number }}</p>
              </div>
              <div>
                <label for="fr-engine" class="input-label">Engine number</label>
                <input id="fr-engine" v-model="form.engine_number" type="text" class="input-field uppercase">
              </div>
              <div>
                <label for="fr-type" class="input-label">Vehicle type</label>
                <select id="fr-type" v-model="form.vehicle_type" class="input-field cursor-pointer">
                  <option value="">Select vehicle type</option>
                  <option v-for="o in vehicleTypeOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
                </select>
              </div>
              <div>
                <label for="fr-color" class="input-label">Vehicle colour</label>
                <input id="fr-color" v-model="form.vehicle_color" type="text" class="input-field">
              </div>
              <div>
                <label for="fr-year" class="input-label">Year of make</label>
                <input id="fr-year" v-model="form.year_of_make" type="text" inputmode="numeric" maxlength="4" class="input-field">
                <p v-if="errors.year_of_make" class="mt-1 text-xs text-tertiary-600">{{ errors.year_of_make }}</p>
              </div>
            </div>
          </fieldset>

          <!-- Cover -->
          <fieldset class="space-y-4">
            <legend class="mb-3 text-xs font-bold uppercase tracking-wider text-secondary-500">Cover</legend>
            <div class="grid gap-4 sm:grid-cols-2">
              <div>
                <label for="fr-variant" class="input-label">Variant</label>
                <select id="fr-variant" v-model="form.variance" class="input-field cursor-pointer">
                  <option value="" disabled>Select variant</option>
                  <option v-for="o in variantOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
                </select>
                <p v-if="errors.variance" class="mt-1 text-xs text-tertiary-600">{{ errors.variance }}</p>
              </div>
              <div>
                <label for="fr-value" class="input-label">Vehicle value (₦)</label>
                <input id="fr-value" v-model="form.car_value" type="text" inputmode="numeric" class="input-field">
                <p v-if="errors.car_value" class="mt-1 text-xs text-tertiary-600">{{ errors.car_value }}</p>
              </div>
              <div>
                <label for="fr-premium" class="input-label">Premium type</label>
                <select id="fr-premium" v-model="form.premium_type" class="input-field cursor-pointer">
                  <option value="" disabled>Select premium type</option>
                  <option v-for="o in premiumOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
                </select>
                <p v-if="errors.premium_type" class="mt-1 text-xs text-tertiary-600">{{ errors.premium_type }}</p>
              </div>
              <div>
                <label for="fr-policy" class="input-label">Policy type</label>
                <select id="fr-policy" v-model="form.policy_type" class="input-field cursor-pointer">
                  <option value="" disabled>Select policy type</option>
                  <option v-for="o in policyOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
                </select>
                <p v-if="errors.policy_type" class="mt-1 text-xs text-tertiary-600">{{ errors.policy_type }}</p>
              </div>
              <div>
                <label for="fr-sector" class="input-label">Sector</label>
                <select id="fr-sector" v-model="form.sector" class="input-field cursor-pointer">
                  <option value="">Select sector</option>
                  <option v-for="o in sectorOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
                </select>
              </div>
            </div>
          </fieldset>

          <div class="flex justify-end gap-2 pt-2">
            <button type="button" class="btn-ghost border border-secondary-100" :disabled="busy" @click="open = false">Cancel</button>
            <button type="submit" class="btn-primary gap-2" :disabled="busy || loadingData">
              <Loader2 v-if="busy" class="size-4 animate-spin" />
              Save record
            </button>
          </div>
        </form>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
