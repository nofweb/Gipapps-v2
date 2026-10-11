<script setup lang="ts">
import { Check } from 'lucide-vue-next'
import {
  MPE_OWN_DAMAGE_INTRO,
  MPE_OWN_DAMAGE_LIMITATIONS,
  type MotorVariantMeta,
} from '~/utils/motor-constants'
import { formatNaira } from '~/utils/format'

defineProps<{ meta: MotorVariantMeta }>()
</script>

<template>
  <div class="card p-6 sm:p-8">
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h2 class="text-base font-semibold text-secondary-900">{{ meta.displayName }}</h2>
        <p class="mt-1 text-sm text-secondary-500">{{ meta.description }}</p>
      </div>
      <p class="text-sm font-semibold text-secondary-700">
        Annual premium · <span class="text-secondary-900">{{ formatNaira(meta.basePremium ?? 0) }}</span>
      </p>
    </div>

    <div class="mt-6 grid gap-6 lg:grid-cols-2">
      <div>
        <h3 class="text-sm font-semibold text-secondary-900">Own Damage Benefits:</h3>
        <p class="mt-1 text-xs leading-relaxed text-secondary-600">{{ MPE_OWN_DAMAGE_INTRO }}</p>

        <ul class="mt-4 space-y-2">
          <li
            v-for="benefit in meta.benefits"
            :key="benefit"
            class="flex items-start gap-2 text-xs text-secondary-600"
          >
            <Check class="size-3.5 mt-0.5 shrink-0 text-primary-600" />
            <span>{{ benefit }}</span>
          </li>
        </ul>
      </div>

      <div>
        <h3 class="text-sm font-semibold text-secondary-900">Limitation to Own Damage Benefits:</h3>

        <ul class="mt-4 space-y-2">
          <li
            v-for="limitation in MPE_OWN_DAMAGE_LIMITATIONS"
            :key="limitation"
            class="flex items-start gap-2 text-xs text-secondary-600"
          >
            <Check class="size-3.5 mt-0.5 shrink-0 text-primary-600" />
            <span>{{ limitation }}</span>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>
