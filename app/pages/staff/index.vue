<script setup lang="ts">
import { storeToRefs } from 'pinia'
import {
  Users,
  UserPlus,
  Pencil,
  KeyRound,
  RefreshCw,
  AlertTriangle,
  Inbox,
  Search,
  ChevronLeft,
  ChevronRight,
  X,
  Loader2,
} from 'lucide-vue-next'
import {
  DialogRoot,
  DialogPortal,
  DialogOverlay,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from 'reka-ui'
import { useStaffStore } from '~/stores/staff'
import { STAFF_ROLES, type StaffRole, type StaffUser, type StaffPayload } from '~/types/staff'
import { formatDate } from '~/utils/format'

definePageMeta({ layout: 'default', middleware: 'auth' })

const staff = useStaffStore()
const { users, loading, error, page, lastPage, total, saving, resettingId } = storeToRefs(staff)

await staff.fetchUsers(1).catch(() => {})

// ── Filtering (client-side, current page) ─────────────────────────────
const query = ref('')
const roleFilter = ref<StaffRole | ''>('')

const filteredUsers = computed(() => {
  const q = query.value.trim().toLowerCase()
  return users.value.filter((u) => {
    if (roleFilter.value && u.role !== roleFilter.value) return false
    if (!q) return true
    return [u.first_name, u.last_name, u.email, u.phone_number]
      .filter(Boolean)
      .some(v => String(v).toLowerCase().includes(q))
  })
})

function fullName(u: StaffUser) {
  return [u.first_name, u.last_name].filter(Boolean).join(' ') || '—'
}

function initials(u: StaffUser) {
  return ((u.first_name?.[0] ?? '') + (u.last_name?.[0] ?? '')).toUpperCase() || '?'
}

function roleLabel(role: StaffUser['role']) {
  return STAFF_ROLES.find(r => r.value === role)?.label ?? (role ? String(role).replace(/_/g, ' ') : '—')
}

function roleClass(role: StaffUser['role']) {
  switch (role) {
    case 'broker_admin': return 'bg-primary-50 text-primary-700'
    case 'supervisor': return 'bg-secondary-800 text-white'
    case 'sales': return 'bg-warning/15 text-warning'
    case 'accounts': return 'bg-tertiary-50 text-tertiary-600'
    default: return 'bg-secondary-100 text-secondary-700'
  }
}

async function refresh() {
  await staff.fetchUsers(page.value).catch(() => {})
}

async function goToPage(p: number) {
  if (p < 1 || p > lastPage.value || p === page.value) return
  await staff.fetchUsers(p).catch(() => {})
}

// ── Create / edit dialog ─────────────────────────────────────────────
const formOpen = ref(false)
const editing = ref<StaffUser | null>(null)
const form = reactive<StaffPayload>({
  first_name: '',
  last_name: '',
  email: '',
  phone_number: '',
  role: 'sales',
})
const errors = reactive<Partial<Record<keyof StaffPayload, string>>>({})

function resetErrors() {
  for (const k of Object.keys(errors) as (keyof StaffPayload)[]) delete errors[k]
}

function openCreate() {
  editing.value = null
  Object.assign(form, { first_name: '', last_name: '', email: '', phone_number: '', role: 'sales' })
  resetErrors()
  formOpen.value = true
}

function openEdit(u: StaffUser) {
  editing.value = u
  const role = STAFF_ROLES.some(r => r.value === u.role) ? (u.role as StaffRole) : 'sales'
  Object.assign(form, {
    first_name: u.first_name ?? '',
    last_name: u.last_name ?? '',
    email: u.email ?? '',
    phone_number: u.phone_number ?? '',
    role,
  })
  resetErrors()
  formOpen.value = true
}

function validate(): boolean {
  resetErrors()
  if (!form.first_name.trim()) errors.first_name = 'First name is required'
  if (!form.last_name.trim()) errors.last_name = 'Last name is required'
  if (!form.email.trim()) errors.email = 'Email is required'
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errors.email = 'Enter a valid email'
  if (!form.phone_number.trim()) errors.phone_number = 'Phone number is required'
  else if (!/^\+?\d{10,14}$/.test(form.phone_number.replace(/\s/g, ''))) errors.phone_number = 'Enter a valid phone number'
  if (!form.role) errors.role = 'Select a role'
  return Object.keys(errors).length === 0
}

async function submitForm() {
  if (!validate()) return
  const payload: StaffPayload = {
    first_name: form.first_name.trim(),
    last_name: form.last_name.trim(),
    email: form.email.trim(),
    phone_number: form.phone_number.replace(/\s/g, ''),
    role: form.role,
  }
  try {
    if (editing.value) await staff.updateUser(editing.value.id, payload)
    else await staff.createUser(payload)
    formOpen.value = false
  }
  catch {
    // Error toast is shown by the axios interceptor.
  }
}

// ── Reset password confirm ───────────────────────────────────────────
const resetTarget = ref<StaffUser | null>(null)
const resetOpen = computed({
  get: () => resetTarget.value !== null,
  set: (v: boolean) => { if (!v && resettingId.value === null) resetTarget.value = null },
})

async function confirmReset() {
  if (!resetTarget.value) return
  try {
    await staff.resetPassword(resetTarget.value.id)
    resetTarget.value = null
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
          <Users class="size-6 text-primary-700" />
        </div>
        <div>
          <p class="text-xs font-semibold uppercase tracking-widest text-secondary-500">
            Organisation
          </p>
          <h1 class="mt-1 text-2xl font-bold text-secondary-900 sm:text-3xl">Staff management</h1>
          <p class="mt-1 max-w-xl text-sm text-secondary-500">
            Add broker users, update their details and roles, and reset their passwords.
          </p>
        </div>
      </div>
      <div class="flex flex-wrap gap-2">
        <button
          type="button"
          class="btn-ghost border border-secondary-100 text-sm"
          :disabled="loading"
          @click="refresh"
        >
          <RefreshCw :class="['size-4', loading && 'animate-spin']" />
          Refresh
        </button>
        <button type="button" class="btn-primary text-sm gap-2" @click="openCreate">
          <UserPlus class="size-4" />
          Add staff
        </button>
      </div>
    </div>

    <!-- Card -->
    <div class="card overflow-hidden">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-secondary-100 px-4 py-4">
        <div>
          <h2 class="text-base font-semibold text-secondary-900">Broker users</h2>
          <p class="text-xs text-secondary-500">{{ total }} total</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <div class="relative">
            <Search class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-secondary-400" />
            <input
              v-model="query"
              type="search"
              placeholder="Search name, email, phone"
              class="h-9 w-64 rounded-xl border border-secondary-200 bg-card pl-9 pr-3 text-sm text-foreground placeholder:text-secondary-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/40"
            >
          </div>
          <select
            v-model="roleFilter"
            class="h-9 rounded-xl border border-secondary-200 bg-card px-3 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/40 cursor-pointer"
          >
            <option value="">All roles</option>
            <option v-for="r in STAFF_ROLES" :key="r.value" :value="r.value">{{ r.label }}</option>
          </select>
        </div>
      </div>

      <!-- Loading -->
      <div v-if="loading && users.length === 0" class="divide-y divide-secondary-100">
        <div v-for="i in 5" :key="i" class="grid grid-cols-12 gap-4 px-4 py-4">
          <div class="col-span-4 h-4 animate-pulse rounded bg-secondary-100" />
          <div class="col-span-3 h-4 animate-pulse rounded bg-secondary-100" />
          <div class="col-span-2 h-4 animate-pulse rounded bg-secondary-100" />
          <div class="col-span-3 h-4 animate-pulse rounded bg-secondary-100" />
        </div>
      </div>

      <!-- Error -->
      <div v-else-if="error" class="flex flex-col items-center gap-3 px-6 py-16 text-center">
        <div class="flex size-12 items-center justify-center rounded-full bg-tertiary-50">
          <AlertTriangle class="size-6 text-tertiary-500" />
        </div>
        <p class="text-sm font-semibold text-secondary-900">Couldn't load staff</p>
        <p class="max-w-md text-sm text-secondary-500">{{ error }}</p>
        <button type="button" class="btn-outline text-sm mt-2 gap-2" @click="refresh">
          <RefreshCw class="size-4" /> Try again
        </button>
      </div>

      <!-- Empty -->
      <div v-else-if="filteredUsers.length === 0" class="flex flex-col items-center gap-3 px-6 py-16 text-center">
        <div class="flex size-12 items-center justify-center rounded-full bg-secondary-100">
          <Inbox class="size-6 text-secondary-500" />
        </div>
        <template v-if="users.length === 0">
          <p class="text-sm font-semibold text-secondary-900">No staff yet</p>
          <p class="max-w-md text-sm text-secondary-500">Add your first broker user to get started.</p>
          <button type="button" class="btn-primary text-sm mt-2 gap-2" @click="openCreate">
            <UserPlus class="size-4" /> Add staff
          </button>
        </template>
        <template v-else>
          <p class="text-sm font-semibold text-secondary-900">No matches</p>
          <p class="max-w-md text-sm text-secondary-500">No staff match your search or role filter.</p>
        </template>
      </div>

      <!-- Table -->
      <div v-else class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead class="bg-secondary-50 text-left text-xs font-semibold uppercase tracking-wider text-secondary-500">
            <tr>
              <th class="px-4 py-3">Name</th>
              <th class="px-4 py-3">Phone</th>
              <th class="px-4 py-3">Role</th>
              <th class="px-4 py-3">Added</th>
              <th class="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-secondary-100">
            <tr v-for="u in filteredUsers" :key="u.id" class="transition-colors hover:bg-secondary-50/50">
              <td class="px-4 py-4">
                <div class="flex items-center gap-3">
                  <div class="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-100 text-xs font-bold text-primary-800">
                    {{ initials(u) }}
                  </div>
                  <div class="min-w-0">
                    <p class="font-semibold text-secondary-900 capitalize">{{ fullName(u) }}</p>
                    <p class="truncate text-xs text-secondary-500">{{ u.email || '—' }}</p>
                  </div>
                </div>
              </td>
              <td class="px-4 py-4 tabular-nums text-secondary-700">{{ u.phone_number || '—' }}</td>
              <td class="px-4 py-4">
                <span :class="['inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize', roleClass(u.role)]">
                  {{ roleLabel(u.role) }}
                </span>
              </td>
              <td class="px-4 py-4 text-xs text-secondary-600">
                {{ u.created_at ? formatDate(u.created_at) : '—' }}
              </td>
              <td class="px-4 py-4">
                <div class="flex justify-end gap-1">
                  <button
                    type="button"
                    class="inline-flex size-8 items-center justify-center rounded-lg text-secondary-500 hover:bg-secondary-100 hover:text-secondary-800 cursor-pointer"
                    aria-label="Edit staff"
                    title="Edit"
                    @click="openEdit(u)"
                  >
                    <Pencil class="size-4" />
                  </button>
                  <button
                    type="button"
                    class="inline-flex size-8 items-center justify-center rounded-lg text-secondary-500 hover:bg-secondary-100 hover:text-secondary-800 cursor-pointer disabled:opacity-50"
                    aria-label="Reset password"
                    title="Reset password"
                    :disabled="resettingId === u.id"
                    @click="resetTarget = u"
                  >
                    <Loader2 v-if="resettingId === u.id" class="size-4 animate-spin" />
                    <KeyRound v-else class="size-4" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Pagination -->
      <div
        v-if="users.length > 0 && lastPage > 1"
        class="flex flex-wrap items-center justify-between gap-3 border-t border-secondary-100 px-4 py-4"
      >
        <p class="text-xs text-secondary-500">
          Page <span class="font-semibold text-secondary-900">{{ page }}</span>
          of <span class="font-semibold text-secondary-900">{{ lastPage }}</span>
          · {{ total }} users
        </p>
        <div class="flex gap-2">
          <button
            type="button"
            class="btn-ghost border border-secondary-100 text-sm"
            :disabled="loading || page <= 1"
            @click="goToPage(page - 1)"
          >
            <ChevronLeft class="size-4" /> Previous
          </button>
          <button
            type="button"
            class="btn-ghost border border-secondary-100 text-sm"
            :disabled="loading || page >= lastPage"
            @click="goToPage(page + 1)"
          >
            Next <ChevronRight class="size-4" />
          </button>
        </div>
      </div>
    </div>

    <!-- Create / edit dialog -->
    <DialogRoot v-model:open="formOpen">
      <DialogPortal>
        <DialogOverlay
          class="fixed inset-0 z-50 bg-secondary-900/50 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0"
        />
        <DialogContent
          class="fixed left-1/2 top-1/2 z-50 max-h-[calc(100vh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl border border-secondary-100 bg-card shadow-2xl focus:outline-none data-[state=open]:animate-scale-in"
          @escape-key-down="(e: Event) => saving && e.preventDefault()"
          @pointer-down-outside="(e: Event) => saving && e.preventDefault()"
        >
          <div class="relative overflow-hidden bg-gradient-to-br from-primary-100 to-primary-50 px-6 pt-6 pb-5">
            <div class="relative flex items-center gap-3">
              <div class="flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg">
                <component :is="editing ? Pencil : UserPlus" class="size-6" />
              </div>
              <div class="min-w-0">
                <DialogTitle class="text-lg font-bold leading-tight text-secondary-900">
                  {{ editing ? 'Edit staff' : 'Add staff' }}
                </DialogTitle>
                <DialogDescription class="mt-0.5 text-xs text-secondary-600">
                  {{ editing ? `Update ${fullName(editing)}'s details and role.` : 'Create a new broker user for your organisation.' }}
                </DialogDescription>
              </div>
            </div>
            <DialogClose
              class="absolute right-3 top-3 flex size-8 items-center justify-center rounded-xl text-secondary-500 hover:bg-card/60 hover:text-secondary-800 cursor-pointer disabled:opacity-50"
              aria-label="Close"
              :disabled="saving"
            >
              <X class="size-4" />
            </DialogClose>
          </div>

          <form class="space-y-4 px-6 py-5" novalidate @submit.prevent="submitForm">
            <div class="grid gap-4 sm:grid-cols-2">
              <div>
                <label for="staff-first-name" class="input-label">First name</label>
                <input id="staff-first-name" v-model="form.first_name" type="text" class="input-field" autocomplete="off">
                <p v-if="errors.first_name" class="mt-1 text-xs text-tertiary-600">{{ errors.first_name }}</p>
              </div>
              <div>
                <label for="staff-last-name" class="input-label">Last name</label>
                <input id="staff-last-name" v-model="form.last_name" type="text" class="input-field" autocomplete="off">
                <p v-if="errors.last_name" class="mt-1 text-xs text-tertiary-600">{{ errors.last_name }}</p>
              </div>
            </div>
            <div>
              <label for="staff-email" class="input-label">Email</label>
              <input id="staff-email" v-model="form.email" type="email" class="input-field" autocomplete="off">
              <p v-if="errors.email" class="mt-1 text-xs text-tertiary-600">{{ errors.email }}</p>
            </div>
            <div>
              <label for="staff-phone" class="input-label">Phone number</label>
              <input id="staff-phone" v-model="form.phone_number" type="tel" inputmode="tel" placeholder="08012345678" class="input-field" autocomplete="off">
              <p v-if="errors.phone_number" class="mt-1 text-xs text-tertiary-600">{{ errors.phone_number }}</p>
            </div>
            <div>
              <label for="staff-role" class="input-label">Role</label>
              <select id="staff-role" v-model="form.role" class="input-field cursor-pointer">
                <option v-for="r in STAFF_ROLES" :key="r.value" :value="r.value">{{ r.label }}</option>
              </select>
              <p v-if="errors.role" class="mt-1 text-xs text-tertiary-600">{{ errors.role }}</p>
            </div>

            <div class="flex justify-end gap-2 pt-2">
              <button type="button" class="btn-ghost border border-secondary-100" :disabled="saving" @click="formOpen = false">
                Cancel
              </button>
              <button type="submit" class="btn-primary gap-2" :disabled="saving">
                <Loader2 v-if="saving" class="size-4 animate-spin" />
                {{ editing ? 'Save changes' : 'Create staff' }}
              </button>
            </div>
          </form>
        </DialogContent>
      </DialogPortal>
    </DialogRoot>

    <!-- Reset password confirm -->
    <DialogRoot v-model:open="resetOpen">
      <DialogPortal>
        <DialogOverlay
          class="fixed inset-0 z-50 bg-secondary-900/50 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0"
        />
        <DialogContent
          class="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-3xl border border-secondary-100 bg-card p-6 shadow-2xl focus:outline-none data-[state=open]:animate-scale-in"
        >
          <div class="flex items-start gap-3">
            <div class="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-warning/15">
              <KeyRound class="size-5 text-warning" />
            </div>
            <div class="min-w-0">
              <DialogTitle class="text-base font-bold text-secondary-900">Reset password?</DialogTitle>
              <DialogDescription class="mt-1 text-sm text-secondary-600">
                <template v-if="resetTarget">
                  This resets the password for <span class="font-semibold text-secondary-900 capitalize">{{ fullName(resetTarget) }}</span>
                  ({{ resetTarget.email }}). They will need the new credentials to sign in.
                </template>
              </DialogDescription>
            </div>
          </div>
          <div class="mt-6 flex justify-end gap-2">
            <button type="button" class="btn-ghost border border-secondary-100" :disabled="resettingId !== null" @click="resetOpen = false">
              Cancel
            </button>
            <button type="button" class="btn-primary gap-2" :disabled="resettingId !== null" @click="confirmReset">
              <Loader2 v-if="resettingId !== null" class="size-4 animate-spin" />
              Reset password
            </button>
          </div>
        </DialogContent>
      </DialogPortal>
    </DialogRoot>
  </div>
</template>
