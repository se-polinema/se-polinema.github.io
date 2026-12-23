<template>
  <div>
    <div v-if="errorMessage" class="mb-4 px-4 py-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 text-sm font-mono">
      {{ errorMessage }}
    </div>

    <div class="flex flex-wrap items-center gap-2 mb-6">
      <button
        v-for="option in filterOptions"
        :key="option"
        type="button"
        class="px-3 py-1 text-xs font-mono uppercase tracking-wider border transition-colors"
        :class="filter === option
          ? 'bg-primary text-white border-primary'
          : 'text-primary/60 dark:text-gray-400 border-primary/20 dark:border-gray-600 hover:border-primary/40'"
        @click="filter = option"
      >
        {{ filterLabels[option] }}
      </button>
      <button
        type="button"
        class="ml-auto px-4 py-1.5 text-xs font-mono font-semibold text-white bg-accent hover:bg-accent/90 transition-colors"
        @click="openForm()"
      >
        {{ t.scheduleAdmin.addNew }}
      </button>
    </div>

    <form v-if="showForm" class="mb-8 p-5 border border-primary/10 dark:border-gray-700 grid sm:grid-cols-2 gap-4" @submit.prevent="save">
      <h2 class="sm:col-span-2 font-serif text-lg font-semibold text-primary dark:text-gray-100">
        {{ editingId ? t.scheduleAdmin.editEntry : t.scheduleAdmin.addNew }}
      </h2>

      <label>
        <span :class="labelClass">{{ t.scheduleAdmin.kindLabel }}</span>
        <select v-model="form.kind" :class="inputClass">
          <option value="recurring">{{ t.scheduleAdmin.kindRecurring }}</option>
          <option value="dated">{{ t.scheduleAdmin.kindDated }}</option>
        </select>
      </label>
      <label>
        <span :class="labelClass">{{ t.scheduleAdmin.categoryLabel }}</span>
        <select v-model="form.category" :class="inputClass">
          <option v-for="c in ACTIVITY_CATEGORIES" :key="c" :value="c">{{ t.schedule.categories[c] }}</option>
        </select>
      </label>
      <label>
        <span :class="labelClass">{{ t.scheduleAdmin.titleEnLabel }}</span>
        <input v-model="form.title" required maxlength="200" :class="inputClass" />
      </label>
      <label>
        <span :class="labelClass">{{ t.scheduleAdmin.titleIdLabel }}</span>
        <input v-model="form.title_id" maxlength="200" :class="inputClass" />
      </label>

      <template v-if="form.kind === 'recurring'">
        <label class="sm:col-span-2">
          <span :class="labelClass">{{ t.scheduleAdmin.weekdayLabel }}</span>
          <select v-model.number="form.weekday" :class="inputClass">
            <option v-for="d in 7" :key="d" :value="d">{{ weekdayName(d) }}</option>
          </select>
        </label>
        <label>
          <span :class="labelClass">{{ t.scheduleAdmin.validFromLabel }}</span>
          <input v-model="form.valid_from" type="date" :class="inputClass" />
        </label>
        <label>
          <span :class="labelClass">{{ t.scheduleAdmin.validUntilLabel }}</span>
          <input v-model="form.valid_until" type="date" :min="form.valid_from || undefined" :class="inputClass" />
        </label>
      </template>
      <label v-else class="sm:col-span-2">
        <span :class="labelClass">{{ t.scheduleAdmin.dateLabel }}</span>
        <input v-model="form.activity_date" type="date" required :class="inputClass" />
      </label>

      <label>
        <span :class="labelClass">{{ t.scheduleAdmin.startTimeLabel }}</span>
        <input v-model="form.start_time" type="time" :required="!!form.end_time" :class="inputClass" />
      </label>
      <label>
        <span :class="labelClass">{{ t.scheduleAdmin.endTimeLabel }}</span>
        <input v-model="form.end_time" type="time" :class="inputClass" />
      </label>
      <label>
        <span :class="labelClass">{{ t.scheduleAdmin.locationEnLabel }}</span>
        <input v-model="form.location" :class="inputClass" />
      </label>
      <label>
        <span :class="labelClass">{{ t.scheduleAdmin.locationIdLabel }}</span>
        <input v-model="form.location_id" :class="inputClass" />
      </label>
      <label class="sm:col-span-2">
        <span :class="labelClass">{{ t.scheduleAdmin.descriptionEnLabel }}</span>
        <textarea v-model="form.description" rows="2" maxlength="2000" :class="inputClass" />
      </label>
      <label class="sm:col-span-2">
        <span :class="labelClass">{{ t.scheduleAdmin.descriptionIdLabel }}</span>
        <textarea v-model="form.description_id" rows="2" maxlength="2000" :class="inputClass" />
      </label>
      <label class="sm:col-span-2">
        <span :class="labelClass">{{ t.scheduleAdmin.urlLabel }}</span>
        <input v-model="form.url" type="url" pattern="https?://.+" :class="inputClass" />
      </label>

      <label class="sm:col-span-2 inline-flex items-center gap-2 text-sm font-mono text-primary dark:text-gray-100">
        <input v-model="form.published" type="checkbox" class="h-4 w-4" />
        {{ t.scheduleAdmin.publishedLabel }}
      </label>

      <div class="sm:col-span-2 flex gap-2">
        <button type="submit" :disabled="saving" class="px-4 py-1.5 text-xs font-mono font-semibold text-white bg-accent hover:bg-accent/90 disabled:opacity-50 transition-colors">
          {{ saving ? t.scheduleAdmin.saving : t.scheduleAdmin.save }}
        </button>
        <button type="button" class="px-4 py-1.5 text-xs font-mono text-primary dark:text-gray-100 border border-primary/20 dark:border-gray-600" @click="showForm = false">
          {{ t.scheduleAdmin.cancel }}
        </button>
      </div>
    </form>

    <p v-if="loading" class="py-10 text-center text-sm font-mono text-neutral-400 dark:text-gray-500">{{ t.schedule.loading }}</p>
    <p v-else-if="visible.length === 0" class="py-10 text-center text-sm font-mono text-neutral-400 dark:text-gray-500">{{ t.scheduleAdmin.empty }}</p>

    <ul v-else class="divide-y divide-primary/10 dark:divide-gray-700">
      <li v-for="a in visible" :key="a.id" class="py-3 flex flex-wrap items-center gap-3">
        <div class="flex-1 min-w-0">
          <p class="font-serif font-semibold text-primary dark:text-gray-100">
            {{ a.title }}
            <span v-if="!a.published" class="ml-2 text-[10px] font-mono uppercase text-neutral-400">{{ t.scheduleAdmin.draft }}</span>
          </p>
          <p class="text-xs font-mono text-neutral-400 dark:text-gray-500">
            {{ a.kind === 'recurring' ? weekdayName(a.weekday!) : a.activity_date }}
            <span v-if="timeRange(a)"> · {{ timeRange(a) }}</span>
            <span v-if="a.valid_until"> · {{ t.scheduleAdmin.until }} {{ a.valid_until }}</span>
          </p>
        </div>
        <button type="button" class="text-xs font-mono text-primary/60 dark:text-gray-400 hover:text-primary" @click="togglePublished(a)">
          {{ a.published ? t.scheduleAdmin.unpublish : t.scheduleAdmin.publish }}
        </button>
        <button type="button" class="text-xs font-mono text-primary/60 dark:text-gray-400 hover:text-primary" @click="openForm(a)">
          {{ t.scheduleAdmin.edit }}
        </button>
        <button type="button" class="text-xs font-mono text-red-600 dark:text-red-400" @click="remove(a)">
          {{ t.scheduleAdmin.delete }}
        </button>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useI18n } from '../composables/useI18n'
import { useConfirmDialog } from '../composables/useConfirmDialog'
import { supabase } from '../lib/supabase'
import {
  ACTIVITY_CATEGORIES,
  fetchLabActivities,
  timeRange,
  type ActivityCategory,
  type ActivityKind,
  type LabActivity,
} from '../lib/labSchedule'

const { t, lang } = useI18n()
const { confirm } = useConfirmDialog()

const labelClass = 'block text-[10px] font-mono uppercase tracking-wider text-neutral-400 dark:text-gray-500 mb-1.5'
const inputClass = 'w-full px-3 py-2 text-sm font-mono bg-white dark:bg-gray-900 border border-primary/20 dark:border-gray-600 text-primary dark:text-gray-100 focus:outline-none focus:border-accent dark:focus:border-accent transition-colors'

const activities = ref<LabActivity[]>([])
const loading = ref(true)
const saving = ref(false)
const errorMessage = ref('')
const showForm = ref(false)
const editingId = ref<string | null>(null)

const filterOptions = ['all', 'recurring', 'dated'] as const
const filter = ref<(typeof filterOptions)[number]>('all')
const filterLabels = computed(() => ({
  all: t.value.scheduleAdmin.filterAll,
  recurring: t.value.scheduleAdmin.kindRecurring,
  dated: t.value.scheduleAdmin.kindDated,
}))
const visible = computed(() =>
  activities.value
    .filter((a) => filter.value === 'all' || a.kind === filter.value)
    .sort((a, b) =>
      a.kind.localeCompare(b.kind) * -1 ||
      (a.weekday ?? 0) - (b.weekday ?? 0) ||
      (a.activity_date ?? '').localeCompare(b.activity_date ?? ''),
    ),
)

const emptyForm = () => ({
  kind: 'recurring' as ActivityKind,
  category: 'meeting' as ActivityCategory,
  title: '',
  title_id: '',
  description: '',
  description_id: '',
  weekday: 1,
  valid_from: '',
  valid_until: '',
  activity_date: '',
  start_time: '',
  end_time: '',
  location: '',
  location_id: '',
  url: '',
  published: true,
})
const form = reactive(emptyForm())

// 2024-01-01 was a Monday.
function weekdayName(weekday: number): string {
  return new Intl.DateTimeFormat(lang.value === 'id' ? 'id-ID' : 'en-US', { weekday: 'long', timeZone: 'UTC' })
    .format(new Date(`2024-01-0${weekday}T00:00:00Z`))
}

function openForm(a?: LabActivity) {
  const next = emptyForm()
  if (a) {
    Object.assign(next, {
      kind: a.kind,
      category: a.category,
      title: a.title,
      title_id: a.title_id ?? '',
      description: a.description ?? '',
      description_id: a.description_id ?? '',
      weekday: a.weekday ?? 1,
      valid_from: a.valid_from ?? '',
      valid_until: a.valid_until ?? '',
      activity_date: a.activity_date ?? '',
      start_time: a.start_time?.slice(0, 5) ?? '',
      end_time: a.end_time?.slice(0, 5) ?? '',
      location: a.location ?? '',
      location_id: a.location_id ?? '',
      url: a.url ?? '',
      published: a.published,
    })
  }
  Object.assign(form, next)
  editingId.value = a?.id ?? null
  errorMessage.value = ''
  showForm.value = true
}

async function load() {
  try {
    activities.value = await fetchLabActivities()
  } catch (error) {
    errorMessage.value = (error as { message: string }).message
  } finally {
    loading.value = false
  }
}

const table = () => supabase.schema('se').from('lab_activities')
const orNull = (value: string) => value.trim() || null

async function save() {
  if (form.end_time && form.end_time <= form.start_time) {
    errorMessage.value = t.value.scheduleAdmin.timeOrderError
    return
  }

  saving.value = true
  errorMessage.value = ''
  const recurring = form.kind === 'recurring'
  const payload = {
    kind: form.kind,
    category: form.category,
    title: form.title.trim(),
    title_id: orNull(form.title_id),
    description: orNull(form.description),
    description_id: orNull(form.description_id),
    weekday: recurring ? form.weekday : null,
    valid_from: recurring ? orNull(form.valid_from) : null,
    valid_until: recurring ? orNull(form.valid_until) : null,
    activity_date: recurring ? null : form.activity_date,
    start_time: orNull(form.start_time),
    end_time: orNull(form.end_time),
    location: orNull(form.location),
    location_id: orNull(form.location_id),
    url: orNull(form.url),
    published: form.published,
  }

  const { error } = editingId.value
    ? await table().update(payload).eq('id', editingId.value)
    : await table().insert(payload)
  saving.value = false

  if (error) {
    errorMessage.value = error.message
    return
  }
  showForm.value = false
  await load()
}

async function togglePublished(a: LabActivity) {
  const { error } = await table().update({ published: !a.published }).eq('id', a.id)
  if (error) {
    errorMessage.value = error.message
    return
  }
  await load()
}

async function remove(a: LabActivity) {
  const ok = await confirm({
    title: t.value.confirmDialog.deleteTitle,
    message: t.value.confirmDialog.deleteMessage,
    confirmLabel: t.value.confirmDialog.deleteConfirmLabel,
    cancelLabel: t.value.confirmDialog.cancelLabel,
    variant: 'danger',
  })
  if (!ok) return

  const { error } = await table().delete().eq('id', a.id)
  if (error) {
    errorMessage.value = error.message
    return
  }
  await load()
}

onMounted(load)
</script>
