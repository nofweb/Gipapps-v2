<script setup lang="ts">
import { storeToRefs } from 'pinia'
import {
  Truck,
  Download,
  UploadCloud,
  FileSpreadsheet,
  Loader2,
  X,
  CheckCircle2,
  ArrowRight,
  ListChecks,
} from 'lucide-vue-next'
import { useFleetStore } from '~/stores/motor/fleet'
import { humanize, fleetStatusClass } from '~/utils/fleet'

definePageMeta({ layout: 'default', middleware: 'auth' })

const fleet = useFleetStore()
const { templateLoading, uploading, lastUpload } = storeToRefs(fleet)

const ACCEPT = '.xlsx,.xls,.csv'
const MAX_MB = 10

const fileInput = ref<HTMLInputElement | null>(null)
const file = ref<File | null>(null)
const fileError = ref<string | null>(null)
const dragging = ref(false)

// Clear the previous result when the page is opened afresh.
lastUpload.value = null

function pick(f: File | undefined | null) {
  fileError.value = null
  if (!f) return
  const ext = f.name.split('.').pop()?.toLowerCase() ?? ''
  if (!['xlsx', 'xls', 'csv'].includes(ext)) {
    fileError.value = 'Upload an Excel (.xlsx, .xls) or CSV file.'
    return
  }
  if (f.size > MAX_MB * 1024 * 1024) {
    fileError.value = `File is larger than ${MAX_MB}MB.`
    return
  }
  file.value = f
  lastUpload.value = null
}

function onChange(e: Event) {
  const input = e.target as HTMLInputElement
  pick(input.files?.[0])
  input.value = ''
}

function onDrop(e: DragEvent) {
  dragging.value = false
  pick(e.dataTransfer?.files?.[0])
}

function clearFile() {
  file.value = null
  fileError.value = null
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

async function downloadSample() {
  await fleet.downloadTemplate().catch(() => {})
}

async function submit() {
  if (!file.value) return
  try {
    await fleet.uploadFleet(file.value)
    file.value = null
  }
  catch {
    // Error toast is shown by the axios interceptor.
  }
}
</script>

<template>
  <div class="space-y-6 animate-fade-in">
    <!-- Header -->
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div class="flex items-start gap-4">
        <div class="flex size-12 items-center justify-center rounded-2xl bg-primary-100">
          <Truck class="size-6 text-primary-700" />
        </div>
        <div>
          <p class="text-xs font-semibold uppercase tracking-widest text-secondary-500">
            Comprehensive · Fleet service
          </p>
          <h1 class="mt-1 text-2xl font-bold text-secondary-900 sm:text-3xl">Upload fleet</h1>
          <p class="mt-1 max-w-xl text-sm text-secondary-500">
            Insure several EZ Drive vehicles at once. Download the sample file, fill in one vehicle per row, then upload it.
          </p>
        </div>
      </div>
      <NuxtLink to="/motor/fleet/batches" class="btn-ghost border border-secondary-100 text-sm gap-2">
        <ListChecks class="size-4" />
        Fleet batches
      </NuxtLink>
    </div>

    <div class="grid gap-6 lg:grid-cols-5">
      <!-- Sample file -->
      <div class="card flex flex-col p-6 lg:col-span-2">
        <div class="flex size-11 items-center justify-center rounded-2xl bg-secondary-100">
          <FileSpreadsheet class="size-5 text-secondary-700" />
        </div>
        <h2 class="mt-4 text-base font-semibold text-secondary-900">Get sample fleet file</h2>
        <p class="mt-1 text-sm text-secondary-500">
          Use this template so your columns match what we expect. Keep the header row and add one vehicle per row.
        </p>
        <ol class="mt-4 space-y-2 text-sm text-secondary-600">
          <li class="flex gap-2"><span class="font-semibold text-primary-700">1.</span> Download the sample file.</li>
          <li class="flex gap-2"><span class="font-semibold text-primary-700">2.</span> Fill in owner and vehicle details.</li>
          <li class="flex gap-2"><span class="font-semibold text-primary-700">3.</span> Upload it on the right.</li>
        </ol>
        <div class="mt-auto pt-6">
          <button
            type="button"
            class="btn-outline w-full gap-2 text-sm"
            :disabled="templateLoading"
            @click="downloadSample"
          >
            <Loader2 v-if="templateLoading" class="size-4 animate-spin" />
            <Download v-else class="size-4" />
            Download sample file
          </button>
        </div>
      </div>

      <!-- Upload -->
      <div class="card flex flex-col p-6 lg:col-span-3">
        <h2 class="text-base font-semibold text-secondary-900">Upload fleet</h2>
        <p class="mt-1 text-sm text-secondary-500">Excel or CSV, up to {{ MAX_MB }}MB.</p>

        <!-- Success -->
        <div v-if="lastUpload" class="mt-5 rounded-2xl border border-primary-200 bg-primary-50 p-5">
          <div class="flex items-start gap-3">
            <CheckCircle2 class="size-6 shrink-0 text-primary-700" />
            <div class="min-w-0 flex-1">
              <p class="font-semibold text-secondary-900">Fleet schedule uploaded</p>
              <p class="mt-1 text-sm text-secondary-600">
                {{ lastUpload.record_count }} vehicle{{ lastUpload.record_count === 1 ? '' : 's' }} received.
                Review the records, add documents and fix any errors before generating policies.
              </p>
              <dl class="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                <div>
                  <dt class="text-secondary-500">Batch ID</dt>
                  <dd class="break-all font-mono text-secondary-900">{{ lastUpload.fleet_batch_id }}</dd>
                </div>
                <div>
                  <dt class="text-secondary-500">Status</dt>
                  <dd>
                    <span :class="['inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold', fleetStatusClass(lastUpload.status)]">
                      {{ humanize(lastUpload.status) }}
                    </span>
                  </dd>
                </div>
              </dl>
              <div class="mt-4 flex flex-wrap gap-2">
                <NuxtLink :to="`/motor/fleet/batches/${lastUpload.fleet_batch_id}`" class="btn-primary gap-2 text-sm">
                  View batch <ArrowRight class="size-4" />
                </NuxtLink>
                <button type="button" class="btn-ghost border border-secondary-100 text-sm" @click="lastUpload = null">
                  Upload another
                </button>
              </div>
            </div>
          </div>
        </div>

        <template v-else>
          <!-- Drop zone -->
          <div
            role="button"
            tabindex="0"
            :class="[
              'mt-5 flex flex-1 cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors',
              dragging ? 'border-primary bg-primary-50' : 'border-secondary-200 hover:border-primary/60 hover:bg-secondary-50',
            ]"
            @click="fileInput?.click()"
            @keydown.enter.prevent="fileInput?.click()"
            @keydown.space.prevent="fileInput?.click()"
            @dragover.prevent="dragging = true"
            @dragleave.prevent="dragging = false"
            @drop.prevent="onDrop"
          >
            <div class="flex size-12 items-center justify-center rounded-full bg-primary-100">
              <UploadCloud class="size-6 text-primary-700" />
            </div>
            <p class="text-sm font-semibold text-secondary-900">
              Drop your fleet file here, or <span class="text-primary-700 underline">browse</span>
            </p>
            <p class="text-xs text-secondary-500">.xlsx, .xls or .csv</p>
            <input ref="fileInput" type="file" :accept="ACCEPT" class="hidden" @change="onChange">
          </div>

          <p v-if="fileError" class="mt-2 text-xs text-tertiary-600">{{ fileError }}</p>

          <!-- Selected file -->
          <div v-if="file" class="mt-4 flex items-center gap-3 rounded-xl border border-secondary-100 bg-secondary-50 px-4 py-3">
            <FileSpreadsheet class="size-5 shrink-0 text-primary-700" />
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-medium text-secondary-900">{{ file.name }}</p>
              <p class="text-xs text-secondary-500">{{ formatSize(file.size) }}</p>
            </div>
            <button
              type="button"
              class="flex size-8 items-center justify-center rounded-lg text-secondary-500 hover:bg-secondary-100 hover:text-secondary-800 cursor-pointer disabled:opacity-50"
              aria-label="Remove file"
              :disabled="uploading"
              @click="clearFile"
            >
              <X class="size-4" />
            </button>
          </div>

          <div class="mt-5 flex justify-end">
            <button type="button" class="btn-primary gap-2 text-sm" :disabled="!file || uploading" @click="submit">
              <Loader2 v-if="uploading" class="size-4 animate-spin" />
              <UploadCloud v-else class="size-4" />
              {{ uploading ? 'Uploading…' : 'Upload fleet' }}
            </button>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>
