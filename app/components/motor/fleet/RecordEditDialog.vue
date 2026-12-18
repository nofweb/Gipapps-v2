<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { X, Loader2, Info } from 'lucide-vue-next'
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
import type { FleetRecord, FleetRecordUpdate } from '~/types/fleet'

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

const form = reactive({
  owner_name: '',
  make_id: '',
  make_name: '',
  model_id: '',
  model_name: '',
  registration_number: '',
  chasis_number: '',
})
const errors = reactive<Record<string, string>>({})

const modelOptions = computed(() => (form.make_id ? motor.modelsFor(form.make_id) : []))

watch(record, async (r) => {
  if (!r) return
  for (const k of Object.keys(errors)) delete errors[k]
  Object.assign(form, {
    owner_name: r.owner_name ?? '',
    make_id: r.vehicle_make_id != null ? String(r.vehicle_make_id) : '',
    make_name: r.vehicle_make ?? '',
    model_id: r.vehicle_model_id != null ? String(r.vehicle_model_id) : '',
    model_name: r.vehicle_model ?? '',
    registration_number: r.registration_number ?? '',
    chasis_number: r.chasis_number ?? '',
  })
  await motor.fetchMakes().catch(() => {})
}, { immediate: true })

function onMakeChange() {
  form.make_name = makes.value.find(m => String(m.id) === form.make_id)?.name ?? ''
  form.model_id = ''
  form.model_name = ''
}

function onModelChange() {
  form.model_name = modelOptions.value.find(m => String(m.id) === form.model_id)?.name ?? ''
}

async function save() {
  const r = record.value
  if (!r) return
  for (const k of Object.keys(errors)) delete errors[k]
  if (!form.owner_name.trim()) errors.owner_name = 'Owner name is required'
  if (!form.make_id) errors.make = 'Select a vehicle make'
  if (!form.model_id) errors.model = 'Select a vehicle model'
  if (!form.registration_number.trim()) errors.registration_number = 'Registration number is required'
  if (!form.chasis_number.trim()) errors.chasis_number = 'Chassis number is required'
  if (Object.keys(errors).length) return

  const payload: FleetRecordUpdate = {
    owner_name: form.owner_name.trim(),
    vehicle_make: form.make_name,
    vehicle_make_id: Number(form.make_id),
    vehicle_make_match_status: 'matched',
    vehicle_model: form.model_name,
    vehicle_model_id: Number(form.model_id),
    vehicle_model_match_status: 'matched',
    registration_number: form.registration_number.trim(),
    chasis_number: form.chasis_number.trim(),
    document_status: r.document_status,
    documents: r.documents ?? [],
  }
  try {
    await fleet.updateRecord(props.fleetBatchId, r.record_id, payload)
    record.value = null
  }
  catch {
    // Error toast is shown by the axios interceptor.
  }
}
</script>

<template>
  <DialogRoot v-model:open="open">
    <DialogPortal>
      <DialogOverlay class="fixed inset-0 z-50 bg-secondary-900/50 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
      <DialogContent
        class="fixed left-1/2 top-1/2 z-50 max-h-[calc(100vh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl border border-secondary-100 bg-card shadow-2xl focus:outline-none data-[state=open]:animate-scale-in"
      >
        <div class="relative bg-gradient-to-br from-primary-100 to-primary-50 px-6 pt-6 pb-5">
          <DialogTitle class="text-lg font-bold text-secondary-900">Edit record</DialogTitle>
          <DialogDescription class="mt-0.5 text-xs text-secondary-600">
            Row {{ record?.row_number }} · correct the vehicle details for this record.
          </DialogDescription>
          <DialogClose
            class="absolute right-3 top-3 flex size-8 items-center justify-center rounded-xl text-secondary-500 hover:bg-card/60 hover:text-secondary-800 cursor-pointer disabled:opacity-50"
            aria-label="Close"
            :disabled="savingRecordId !== null"
          >
            <X class="size-4" />
          </DialogClose>
        </div>

        <form class="space-y-4 px-6 py-5" novalidate @submit.prevent="save">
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

          <div>
            <label for="fr-owner" class="input-label">Owner name</label>
            <input id="fr-owner" v-model="form.owner_name" type="text" class="input-field">
            <p v-if="errors.owner_name" class="mt-1 text-xs text-tertiary-600">{{ errors.owner_name }}</p>
          </div>
          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label for="fr-make" class="input-label">Vehicle make</label>
              <select id="fr-make" v-model="form.make_id" class="input-field cursor-pointer" :disabled="makesLoading" @change="onMakeChange">
                <option value="" disabled>{{ makesLoading ? 'Loading…' : 'Select make' }}</option>
                <option v-for="m in makes" :key="m.id" :value="String(m.id)">{{ m.name }}</option>
              </select>
              <p v-if="errors.make" class="mt-1 text-xs text-tertiary-600">{{ errors.make }}</p>
            </div>
            <div>
              <label for="fr-model" class="input-label">Vehicle model</label>
              <select id="fr-model" v-model="form.model_id" class="input-field cursor-pointer" :disabled="!form.make_id" @change="onModelChange">
                <option value="" disabled>Select model</option>
                <option v-for="m in modelOptions" :key="m.id" :value="String(m.id)">{{ m.name }}</option>
              </select>
              <p v-if="errors.model" class="mt-1 text-xs text-tertiary-600">{{ errors.model }}</p>
            </div>
          </div>
          <div class="grid gap-4 sm:grid-cols-2">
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
          </div>

          <div class="flex justify-end gap-2 pt-2">
            <button type="button" class="btn-ghost border border-secondary-100" :disabled="savingRecordId !== null" @click="open = false">Cancel</button>
            <button type="submit" class="btn-primary gap-2" :disabled="savingRecordId !== null">
              <Loader2 v-if="savingRecordId !== null" class="size-4 animate-spin" />
              Save record
            </button>
          </div>
        </form>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
