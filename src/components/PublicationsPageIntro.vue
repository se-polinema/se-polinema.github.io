<template>
  <PageHeader :label="t.publications.label" :title="t.publications.archiveHeading">
    <template #intro>
      {{ t.publications.archiveDescription }}
      <span v-if="formattedDate" class="mt-2 block text-xs text-neutral-400 dark:text-gray-500">{{ t.publications.lastUpdated }}: {{ formattedDate }}</span>
    </template>
  </PageHeader>
</template>

<script setup lang="ts">
import PageHeader from './PageHeader.vue'
import { computed } from 'vue'
import { useI18n } from '../composables/useI18n'

const props = defineProps<{
  lastUpdated?: string | null
}>()

const { t } = useI18n()

const formattedDate = computed(() => {
  if (!props.lastUpdated) return null
  return new Date(props.lastUpdated).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
})
</script>
