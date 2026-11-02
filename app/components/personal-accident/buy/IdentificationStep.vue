<script setup lang="ts">
import { ArrowLeft, ArrowRight, AlertTriangle, Upload, FileText, X } from 'lucide-vue-next'
import { storeToRefs } from 'pinia'
import {
  usePersonalAccidentApplicationStore,
  PERSONAL_ACCIDENT_ID_TYPES,
  type UploadedFile,
} from '~/stores/personal-accident/application'
import { useUpload } from '~/composables/useUpload'

const MAX_MB = 5
const UPLOAD_FOLDER = 'personal-accident'

const app = usePersonalAccidentApplicationStore()
const { identification, idNumber, identificationDocument, currentPhotograph, nin } = storeToRefs(app)
const { uploadFile } = useUpload()

type Slot = 'document' | 'photo'

const slots = {
  document: {
    label: 'Identification document',
    hint: `Image or PDF, up to ${MAX_MB} MB.`,
    accept: 'image/*,application/pdf',
    stored: identificationDocument,
  },
  photo: {
    label: 'Current photograph',
    hint: `A clear, recent photo of the customer's face. Image, up to ${MAX_MB} MB.`,
    accept: 'image/*',
    stored: currentPhotograph,
  },
} as const

// Newly picked files wait here until Continue uploads them; the store only keeps uploaded URLs.
const pending = reactive<Record<Slot, File | null>>({ document: null, photo: null })
const previews = reactive<Record<Slot, string>>({ document: '', photo: '' })
const errors = ref<Record<string, string>>({})
const uploading = ref(false)
const uploadError = ref<string | null>(null)

const isNin = computed(() => identification.value === 'NIN')

// The NIN was verified on the details step; use it unless something else was entered.
if (isNin.value && !idNumber.value) idNumber.value = nin.value

function matchesAccept(file: File, accept: string) {
  return accept.split(',').some((rule) => {
    const r = rule.trim()
    return r.endsWith('/*') ? file.type.startsWith(r.slice(0, -1)) : file.type === r
  })
}

function setPreview(slot: Slot, file: File | null) {
  if (previews[slot]) URL.revokeObjectURL(previews[slot])
  previews[slot] = file && file.type.startsWith('image/') ? URL.createObjectURL(file) : ''
}

function pick(slot: Slot, e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  // Reset so picking the same file again still fires `change`.
  input.value = ''
  delete errors.value[slot]
  if (!file) return
  if (!matchesAccept(file, slots[slot].accept)) {
    errors.value[slot] = `That file type isn't allowed. ${slots[slot].hint}`
    return
  }
  if (file.size > MAX_MB * 1024 * 1024) {
    errors.value[slot] = `File is larger than ${MAX_MB} MB.`
    return
  }
  pending[slot] = file
  setPreview(slot, file)
}

function remove(slot: Slot) {
  pending[slot] = null
  setPreview(slot, null)
  slots[slot].stored.value = null
}

function shown(slot: Slot): { name: string; src: string; isImage: boolean; uploaded: boolean } | null {
  const file = pending[slot]
  if (file) return { name: file.name, src: previews[slot], isImage: file.type.startsWith('image/'), uploaded: false }
  const stored = slots[slot].stored.value
  if (stored) return { name: stored.name, src: stored.url, isImage: stored.type.startsWith('image/'), uploaded: true }
  return null
}

onBeforeUnmount(() => {
  setPreview('document', null)
  setPreview('photo', null)
})

function validate() {
  const e: Record<string, string> = {}
  const id = idNumber.value.trim()
  if (!identification.value) e.identification = 'Please choose an ID type'
  if (!id) e.idNumber = 'ID number is required'
  else if (isNin.value && !/^\d{11}$/.test(id)) e.idNumber = 'NIN must be 11 digits'
  if (!pending.document && !identificationDocument.value) e.document = 'Please upload the identification document'
  if (!pending.photo && !currentPhotograph.value) e.photo = 'Please upload a current photograph'
  errors.value = e
  return Object.keys(e).length === 0
}

async function upload(file: File): Promise<UploadedFile> {
  return { url: await uploadFile(file, UPLOAD_FOLDER), name: file.name, type: file.type }
}

async function proceed() {
  uploadError.value = null
  if (!validate()) return
  uploading.value = true
  try {
    // Only upload what changed since the last Continue; earlier uploads are reused.
    if (pending.document) {
      identificationDocument.value = await upload(pending.document)
      pending.document = null
    }
    if (pending.photo) {
      currentPhotograph.value = await upload(pending.photo)
      pending.photo = null
    }
    app.next()
  }
  catch (err) {
    uploadError.value = err instanceof Error ? err.message : 'Upload failed. Please try again.'
  }
  finally {
    uploading.value = false
  }
}
</script>

<template>
  <div class="space-y-6">
    <header>
      <h2 class="text-xl font-bold text-secondary-900">Means of identification</h2>
      <p class="mt-1 text-sm text-secondary-500">
        Upload a valid ID and a recent photograph of the customer.
      </p>
    </header>

    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div>
        <label class="input-label" for="pa-id-type">ID type</label>
        <select id="pa-id-type" v-model="identification" class="input-field">
          <option v-for="t in PERSONAL_ACCIDENT_ID_TYPES" :key="t.value" :value="t.value">{{ t.label }}</option>
        </select>
        <p v-if="errors.identification" class="mt-1 text-xs text-tertiary-500">{{ errors.identification }}</p>
      </div>
      <div>
        <label class="input-label" for="pa-id-number">ID number</label>
        <input
          id="pa-id-number"
          v-model="idNumber"
          type="text"
          :inputmode="isNin ? 'numeric' : 'text'"
          class="input-field"
          :placeholder="isNin ? '12345678901' : 'ID number'"
        >
        <p v-if="errors.idNumber" class="mt-1 text-xs text-tertiary-500">{{ errors.idNumber }}</p>
      </div>
    </div>

    <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div v-for="slot in (['document', 'photo'] as const)" :key="slot">
        <p class="input-label">{{ slots[slot].label }}</p>

        <div
          v-if="shown(slot)"
          :class="[
            'flex items-center gap-4 rounded-2xl border-2 bg-card p-4',
            errors[slot] ? 'border-tertiary-200' : 'border-secondary-100',
          ]"
        >
          <img
            v-if="shown(slot)!.isImage"
            :src="shown(slot)!.src"
            :alt="`Preview of ${shown(slot)!.name}`"
            class="size-16 shrink-0 overflow-hidden rounded-xl bg-secondary-50 object-cover text-[0px]"
          >
          <div v-else class="flex size-16 shrink-0 items-center justify-center rounded-xl bg-secondary-50">
            <FileText class="size-7 text-secondary-400" />
          </div>
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-semibold text-secondary-900">{{ shown(slot)!.name }}</p>
            <p class="text-xs text-secondary-500">{{ shown(slot)!.uploaded ? 'Uploaded' : 'Ready to upload' }}</p>
          </div>
          <label :for="`pa-file-${slot}`" class="btn-ghost h-9 cursor-pointer border border-secondary-100 text-xs">Replace</label>
          <button
            type="button"
            class="btn-ghost h-9 border border-secondary-100 text-xs text-tertiary-600"
            :aria-label="`Remove ${shown(slot)!.name}`"
            @click="remove(slot)"
          >
            <X class="size-3.5" />
          </button>
        </div>

        <label
          v-else
          :for="`pa-file-${slot}`"
          :class="[
            'flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-8 text-center transition-colors focus-within:ring-2 focus-within:ring-primary',
            errors[slot] ? 'border-tertiary-200 bg-tertiary-50/40' : 'border-secondary-200 bg-secondary-50/60 hover:border-primary-200',
          ]"
        >
          <Upload class="size-6 text-secondary-400" />
          <span class="text-sm font-semibold text-secondary-700">Choose a file</span>
          <span class="text-xs text-secondary-500">{{ slots[slot].hint }}</span>
        </label>

        <input
          :id="`pa-file-${slot}`"
          type="file"
          class="sr-only"
          :accept="slots[slot].accept"
          @change="pick(slot, $event)"
        >
        <p v-if="errors[slot]" class="mt-1 text-xs text-tertiary-500">{{ errors[slot] }}</p>
      </div>
    </div>

    <div
      v-if="uploadError"
      class="flex items-start gap-3 rounded-xl border border-tertiary-200 bg-tertiary-50 p-4"
    >
      <AlertTriangle class="size-5 shrink-0 text-tertiary-500" />
      <p class="text-sm font-medium text-tertiary-700">{{ uploadError }}</p>
    </div>

    <div class="flex justify-between">
      <button type="button" class="btn-ghost border border-secondary-100" :disabled="uploading" @click="app.prev()">
        <ArrowLeft class="size-4" /> Back
      </button>
      <button type="button" class="btn-primary" :disabled="uploading" @click="proceed">
        <span
          v-if="uploading"
          class="size-4 rounded-full border-2 border-current border-t-transparent animate-spin"
          aria-hidden="true"
        />
        {{ uploading ? 'Uploading…' : 'Continue' }}
        <ArrowRight v-if="!uploading" class="size-4" />
      </button>
    </div>
  </div>
</template>
