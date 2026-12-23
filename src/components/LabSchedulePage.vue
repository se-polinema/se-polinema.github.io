<template>
  <div class="px-8 py-5">
    <h1>{{ t.schedule.heading }}</h1>
    <p class="text-neutral-500 dark:text-gray-400 text-sm mt-1 mb-5">{{ t.schedule.description }}</p>

    <div class="flex flex-wrap items-center gap-3 mb-8">
      <a
        v-if="webcalUrl"
        :href="webcalUrl"
        class="inline-flex items-center px-4 py-2 text-xs font-mono font-semibold text-white bg-accent hover:bg-accent/90 transition-colors"
      >
        {{ t.schedule.subscribe }}
      </a>
      <button
        v-if="webcalUrl"
        type="button"
        class="px-4 py-2 text-xs font-mono text-primary dark:text-gray-100 border border-primary/20 dark:border-gray-600 hover:bg-primary/5 dark:hover:bg-gray-700 transition-colors"
        @click="copyFeedUrl"
      >
        {{ copied ? t.schedule.copied : t.schedule.copyFeedUrl }}
      </button>
      <button
        type="button"
        :disabled="activities.length === 0"
        class="px-4 py-2 text-xs font-mono text-primary dark:text-gray-100 border border-primary/20 dark:border-gray-600 hover:bg-primary/5 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        @click="downloadIcs"
      >
        {{ t.schedule.download }}
      </button>
      <a :href="withBase('/events')" class="text-xs font-mono text-primary/50 dark:text-gray-400 hover:text-primary dark:hover:text-gray-100">
        {{ t.schedule.seeEvents }} →
      </a>
    </div>

    <p v-if="loading" class="py-10 text-center text-sm font-mono text-neutral-400 dark:text-gray-500">{{ t.schedule.loading }}</p>
    <p v-else-if="failed" class="py-10 text-center text-sm font-mono text-red-600 dark:text-red-400">{{ t.schedule.error }}</p>

    <template v-else>
      <section class="mb-12">
        <h2 class="font-mono text-xs uppercase tracking-wider text-primary/50 dark:text-gray-400 mb-1">{{ t.schedule.weeklyHeading }}</h2>
        <p class="text-xs font-mono text-neutral-400 dark:text-gray-500 mb-5">{{ t.schedule.timezoneNote }}</p>
        <p v-if="routine.length === 0" class="text-sm text-neutral-400 dark:text-gray-500">{{ t.schedule.noWeekly }}</p>
        <div v-else class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <div v-for="day in routine" :key="day.weekday" class="border border-primary/10 dark:border-gray-700 p-4">
            <h3 class="font-mono text-sm font-semibold text-primary dark:text-gray-100 mb-3">{{ weekdayName(day.weekday) }}</h3>
            <ul class="space-y-3">
              <li v-for="a in day.items" :key="a.id" class="border-l-4 border-accent pl-3">
                <p class="text-xs font-mono text-neutral-400 dark:text-gray-500">{{ timeRange(a) || t.schedule.allDay }}</p>
                <p class="font-serif font-semibold text-primary dark:text-gray-100 leading-snug">{{ pick(a.title, a.title_id) }}</p>
                <p v-if="a.description" class="text-sm text-neutral-500 dark:text-gray-400 whitespace-pre-line">{{ pick(a.description, a.description_id) }}</p>
                <p class="text-xs font-mono text-neutral-400 dark:text-gray-500 mt-1">
                  {{ t.schedule.categories[a.category] }}<span v-if="a.location"> · {{ pick(a.location, a.location_id) }}</span>
                  <a v-if="a.url" :href="a.url" target="_blank" rel="noopener" class="ml-2 underline">{{ t.schedule.moreInfo }}</a>
                </p>
              </li>
            </ul>
          </div>
        </div>
      </section>

      <section>
        <h2 class="font-mono text-xs uppercase tracking-wider text-primary/50 dark:text-gray-400 mb-5">{{ t.schedule.agendaHeading }}</h2>
        <p v-if="agenda.upcoming.length === 0" class="text-sm text-neutral-400 dark:text-gray-500">{{ t.schedule.noAgenda }}</p>

        <div v-for="group in upcomingByMonth" :key="group.month" class="mb-8">
          <h3 class="font-mono text-sm font-semibold text-primary/70 dark:text-gray-300 mb-3">{{ group.month }}</h3>
          <ul class="space-y-3">
            <li v-for="a in group.items" :key="a.id" class="border-l-4 border-accent bg-accent/5 dark:bg-accent/10 p-4">
              <p class="text-xs font-mono text-neutral-400 dark:text-gray-500">
                {{ formatDate(a.activity_date!) }}<span v-if="timeRange(a)"> · {{ timeRange(a) }}</span>
              </p>
              <p class="font-serif font-semibold text-primary dark:text-gray-100 leading-snug">{{ pick(a.title, a.title_id) }}</p>
              <p v-if="a.description" class="text-sm text-neutral-500 dark:text-gray-400 whitespace-pre-line">{{ pick(a.description, a.description_id) }}</p>
              <p class="text-xs font-mono text-neutral-400 dark:text-gray-500 mt-1">
                {{ t.schedule.categories[a.category] }}<span v-if="a.location"> · {{ pick(a.location, a.location_id) }}</span>
                <a v-if="a.url" :href="a.url" target="_blank" rel="noopener" class="ml-2 underline">{{ t.schedule.moreInfo }}</a>
              </p>
            </li>
          </ul>
        </div>

        <details v-if="agenda.past.length > 0" class="mt-6">
          <summary class="cursor-pointer text-xs font-mono text-primary/50 dark:text-gray-400">{{ t.schedule.pastHeading }} ({{ agenda.past.length }})</summary>
          <ul class="mt-3 space-y-1">
            <li v-for="a in agenda.past" :key="a.id" class="text-sm text-neutral-500 dark:text-gray-400">
              <span class="font-mono text-xs mr-2">{{ formatDate(a.activity_date!) }}</span>{{ pick(a.title, a.title_id) }}
            </li>
          </ul>
        </details>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from '../composables/useI18n'
import { withBase } from '../lib/paths'
import {
  buildLabScheduleIcs,
  datedAgenda,
  fetchLabActivities,
  LAB_SCHEDULE_FEED_URL,
  timeRange,
  weeklyRoutine,
  type LabActivity,
} from '../lib/labSchedule'

const { t, lang } = useI18n()

const activities = ref<LabActivity[]>([])
const loading = ref(true)
const failed = ref(false)
const copied = ref(false)

const feedUrl = computed(() =>
  LAB_SCHEDULE_FEED_URL && `${LAB_SCHEDULE_FEED_URL}${lang.value === 'id' ? '?lang=id' : ''}`,
)
const webcalUrl = computed(() => feedUrl.value?.replace(/^https?:/, 'webcal:'))

const routine = computed(() => weeklyRoutine(activities.value))
const agenda = computed(() => datedAgenda(activities.value))

const locale = computed(() => (lang.value === 'id' ? 'id-ID' : 'en-US'))

// Dates are plain calendar dates, so format them in UTC to avoid a day shift.
function format(date: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(locale.value, { ...options, timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`))
}

const formatDate = (date: string) => format(date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

// 2024-01-01 was a Monday.
const weekdayName = (weekday: number) => format(`2024-01-0${weekday}`, { weekday: 'long' })

const upcomingByMonth = computed(() => {
  const groups: { month: string; items: LabActivity[] }[] = []
  for (const a of agenda.value.upcoming) {
    const month = format(a.activity_date!, { month: 'long', year: 'numeric' })
    const last = groups[groups.length - 1]
    if (last?.month === month) last.items.push(a)
    else groups.push({ month, items: [a] })
  }
  return groups
})

function pick(en: string | null, id: string | null): string | null {
  return lang.value === 'id' && id ? id : en
}

async function copyFeedUrl() {
  if (!feedUrl.value) return
  await navigator.clipboard.writeText(feedUrl.value)
  copied.value = true
  setTimeout(() => (copied.value = false), 2000)
}

function downloadIcs() {
  const ics = buildLabScheduleIcs(activities.value.filter((a) => a.published), lang.value)
  const href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = href
  link.download = 'se-lab-schedule.ics'
  link.click()
  URL.revokeObjectURL(href)
}

onMounted(async () => {
  try {
    // An admin's session can read drafts; the public page never shows them.
    activities.value = (await fetchLabActivities()).filter((a) => a.published)
  } catch (error) {
    console.error('[LabSchedule] failed to load', error)
    failed.value = true
  } finally {
    loading.value = false
  }
})
</script>
