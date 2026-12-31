<template>
  <header class="mb-8">
    <div class="section-label mb-2">
      <slot name="label">{{ label }}</slot>
    </div>
    <div class="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
      <component :is="as" class="font-serif text-3xl md:text-4xl font-bold text-primary dark:text-gray-100 leading-tight">
        <slot name="title">{{ title }}</slot>
      </component>
      <slot name="action" />
    </div>
    <p v-if="intro || $slots.intro" class="mt-3 max-w-2xl text-sm leading-relaxed text-neutral-500 dark:text-gray-400">
      <slot name="intro">{{ intro }}</slot>
    </p>
  </header>
</template>

<script setup lang="ts">
// The one heading used by every tab page and landing section.
withDefaults(defineProps<{ label?: string; title?: string; intro?: string; as?: 'h1' | 'h2' }>(), {
  label: '',
  title: '',
  intro: '',
  as: 'h1',
})
</script>
