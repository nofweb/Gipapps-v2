<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { X, Loader2, UploadCloud, FileText, IdCard, Building2 } from 'lucide-vue-next'
import {
  DialogRoot,
  DialogPortal,
  DialogOverlay,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from 'reka-ui'
import { useFleetStore } from '~/stores/motor/fleet'
import type { FleetRecord, FleetDocumentType } from '~/types/fleet'
import { documentTypeForHolder, humanize } from '~/utils/fleet'

/**
 * Upload the record's identity document. The document type follows the record's
 * holder_type: individual → NIN, corporate → CAC.
 * Open by setting v-model:record; closes by setting it to null.
 */
const props = defineProps<{ fleetBatchId: string }>()
const record = defineModel<FleetRecord | null>('record', { required: true })

const fleet = useFleetStore()
const { uploadingDocsRecordId } = storeToRefs(fleet)

const ACCEPT = '.pdf,.jpg,.jpeg,.png'
const MAX_MB = 5

const DOC_LABEL: Record<FleetDocumentType, string> = {
  nin: 'NIN document',
  cac: 'CAC document',
}

const open = computed({
  get: () => record.value !== null,
  set: (v: boolean) => { if (!v && uploadingDocsRecordId.value === null) record.value = null },
})

const holderType = ref<string | null>(null)
const holderLoading = ref(false)
const documentType = ref<FleetDocumentType | null>(null)
const file = ref<File | null>(null)
const error = ref<string | null>(null)
const input = ref<HTMLInputElement | null>(null)

const identification = ref<string | null>(null)
const idNumber = ref<string | null>(null)

/**
 * The batch's record list has no holder type or ID details, so use the full record:
 * the one already loaded on the vehicle page, otherwise fetch it.
 */
watch(record, async (r) => {
  file.value = null
  error.value = null
  holderType.value = null
  documentType.value = null
  identification.value = null
  idNumber.value = null
  if (!r) return

  let detail = fleet.record?.record_id === r.record_id ? fleet.record : null
  if (!detail) {
    holderLoading.value = true
    try {
      detail = await fleet.fetchRecord(props.fleetBatchId, r.record_id)
    }
    catch {
      // Fall back to letting the user pick the document type.
    }
    finally {
      holderLoading.value = false
    }
  }
  if (record.value?.record_id !== r.record_id) return
  holderType.value = detail?.data?.holder_type ?? r.holder_type ?? null
  identification.value = detail?.data?.identification ?? null
  idNumber.value = detail?.data?.id_number ?? null
  documentType.value = documentTypeForHolder(holderType.value)
}, { immediate: true })

/** True when holder_type didn't map to a document type and the user must choose. */
const mustChoose = computed(() => !holderLoading.value && documentTypeForHolder(holderType.value) === null)

function pick(e: Event) {
  const el = e.target as HTMLInputElement
  const f = el.files?.[0]
  el.value = ''
  error.value = null
  if (!f) return
  const ext = f.name.split('.').pop()?.toLowerCase() ?? ''
  if (!['pdf', 'jpg', 'jpeg', 'png'].includes(ext)) {
    error.value = 'Only PDF, JPG or PNG files are allowed.'
    return
  }
  if (f.size > MAX_MB * 1024 * 1024) {
    error.value = `File is larger than ${MAX_MB}MB.`
    return
  }
  file.value = f
}

async function submit() {
  const r = record.value
  if (!r || !file.value || !documentType.value) return
  try {
    await fleet.uploadRecordDocument(props.fleetBatchId, r.record_id, file.value, documentType.value)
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
        class="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-3xl border border-secondary-100 bg-card p-6 shadow-2xl focus:outline-none data-[state=open]:animate-scale-in"
      >
        <DialogTitle class="text-base font-bold text-secondary-900">
          {{ documentType ? `Upload ${DOC_LABEL[documentType]}` : 'Upload document' }}
        </DialogTitle>
        <DialogDescription class="mt-1 text-sm text-secondary-600">
          Row {{ record?.row_number }} · <span class="uppercase">{{ record?.registration_number }}</span>. PDF, JPG or PNG, up to {{ MAX_MB }}MB.
        </DialogDescription>

        <!-- Working out the holder type -->
        <div v-if="holderLoading" class="mt-5 flex items-center gap-2 text-sm text-secondary-500">
          <Loader2 class="size-4 animate-spin" /> Loading policyholder details…
        </div>

        <template v-else>
          <!-- Means of identification on the record -->
          <dl class="mt-5 grid grid-cols-2 gap-3 rounded-2xl border border-secondary-100 px-4 py-3 text-sm">
            <div>
              <dt class="text-xs text-secondary-500">Means of identification</dt>
              <dd class="font-semibold uppercase text-secondary-900">{{ identification || '—' }}</dd>
            </div>
            <div>
              <dt class="text-xs text-secondary-500">ID number</dt>
              <dd class="break-all font-mono text-secondary-900">{{ idNumber || '—' }}</dd>
            </div>
          </dl>

          <!-- Required document -->
          <div v-if="!mustChoose && documentType" class="mt-3 flex items-center gap-3 rounded-2xl bg-secondary-50 px-4 py-3">
            <div class="flex size-10 items-center justify-center rounded-xl bg-primary-100">
              <component :is="documentType === 'cac' ? Building2 : IdCard" class="size-5 text-primary-700" />
            </div>
            <div class="min-w-0">
              <p class="text-sm font-semibold text-secondary-900">{{ DOC_LABEL[documentType] }} required</p>
              <p class="text-xs text-secondary-500">
                {{ humanize(holderType) }} policyholder
              </p>
            </div>
          </div>

          <!-- Holder type unknown: let the user choose -->
          <div v-else class="mt-3">
            <p class="input-label">Document type</p>
            <p class="mb-2 text-xs text-secondary-500">We couldn't tell if this policyholder is an individual or a corporate. Choose the document to upload.</p>
            <div class="grid grid-cols-2 gap-2">
              <button
                v-for="t in (['nin', 'cac'] as const)"
                :key="t"
                type="button"
                :class="[
                  'flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors cursor-pointer',
                  documentType === t ? 'border-primary bg-primary-50 text-primary-800' : 'border-secondary-200 text-secondary-700 hover:bg-secondary-50',
                ]"
                @click="documentType = t"
              >
                <component :is="t === 'cac' ? Building2 : IdCard" class="size-4" />
                {{ t.toUpperCase() }}
              </button>
            </div>
          </div>

          <!-- File -->
          <button
            v-if="!file"
            type="button"
            class="mt-4 flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-secondary-200 px-4 py-6 text-center hover:border-primary/60 hover:bg-secondary-50 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            :disabled="!documentType"
            @click="input?.click()"
          >
            <UploadCloud class="size-6 text-primary-700" />
            <span class="text-sm font-semibold text-secondary-900">
              Choose {{ documentType ? DOC_LABEL[documentType] : 'file' }}
            </span>
          </button>
          <div v-else class="mt-4 flex items-center gap-2 rounded-xl bg-secondary-50 px-3 py-2">
            <FileText class="size-4 shrink-0 text-secondary-500" />
            <span class="min-w-0 flex-1 truncate text-sm text-secondary-800">{{ file.name }}</span>
            <button
              type="button"
              class="flex size-6 items-center justify-center rounded-md text-secondary-500 hover:bg-secondary-100 cursor-pointer"
              aria-label="Remove file"
              :disabled="uploadingDocsRecordId !== null"
              @click="file = null"
            >
              <X class="size-3.5" />
            </button>
          </div>
          <input ref="input" type="file" :accept="ACCEPT" class="hidden" @change="pick">
          <p v-if="error" class="mt-2 text-xs text-tertiary-600">{{ error }}</p>
        </template>

        <div class="mt-6 flex justify-end gap-2">
          <button type="button" class="btn-ghost border border-secondary-100" :disabled="uploadingDocsRecordId !== null" @click="open = false">Cancel</button>
          <button
            type="button"
            class="btn-primary gap-2"
            :disabled="!file || !documentType || holderLoading || uploadingDocsRecordId !== null"
            @click="submit"
          >
            <Loader2 v-if="uploadingDocsRecordId !== null" class="size-4 animate-spin" />
            Upload
          </button>
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
