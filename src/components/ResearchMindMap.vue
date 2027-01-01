<template>
  <div class="@container" @keydown.escape="clear">
    <p class="mb-4 text-xs font-mono text-neutral-400 dark:text-gray-500">{{ t.researchMap.hint }}</p>

    <div class="grid items-start gap-6 @6xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div class="min-w-0">
        <svg
          v-for="layout in layouts"
          :key="layout.id"
          :viewBox="`0 0 ${layout.width} ${layout.height}`"
          class="mind-map h-auto w-full"
          :class="[layout.visibility, `mind-map-${layout.id}`]"
          role="group"
          :aria-label="t.researchMap.mapLabel"
          @click.self="clear"
        >
          <g
            v-for="branch in layout.branches"
            :key="branch.area.id"
            class="branch"
            :class="{ dimmed: selected && selected.areaId !== branch.area.id }"
            :style="{ '--area': branch.color }"
          >
            <path :d="branch.trunk" class="edge edge-trunk" />
            <path v-for="topic in branch.topics" :key="topic.id" :d="topic.edge" class="edge" />

            <a
              :href="withBase(`/research/${branch.area.id}`)"
              class="node node-area"
              :class="{ active: selected?.areaId === branch.area.id && !selected.topicId }"
              :aria-current="selected?.areaId === branch.area.id && !selected.topicId ? 'true' : undefined"
              @click="onAreaClick($event, branch.area.id)"
              @keydown.space.prevent="select(branch.area.id)"
            >
              <rect v-bind="branch.box" rx="8" />
              <foreignObject v-bind="branch.box">
                <div class="label label-area">{{ name(branch.area) }}</div>
              </foreignObject>
            </a>

            <g
              v-for="topic in branch.topics"
              :key="topic.id"
              class="node node-topic"
              :class="{
                active: selected?.topicId === topic.id,
                faded: selected?.areaId === branch.area.id && selected.topicId && selected.topicId !== topic.id,
              }"
              role="button"
              tabindex="0"
              :aria-pressed="selected?.topicId === topic.id"
              @click="select(branch.area.id, topic.id)"
              @keydown.enter.prevent="select(branch.area.id, topic.id)"
              @keydown.space.prevent="select(branch.area.id, topic.id)"
            >
              <rect v-bind="topic.box" rx="6" />
              <foreignObject v-bind="topic.box">
                <div class="label">{{ name(topic) }}</div>
              </foreignObject>
            </g>
          </g>

          <g class="root" @click="clear">
            <circle :cx="layout.root.x" :cy="layout.root.y" :r="layout.root.r" />
            <text :x="layout.root.x" :y="layout.root.y" text-anchor="middle" dominant-baseline="central">SE Lab</text>
          </g>
        </svg>
      </div>

      <aside
        ref="panel"
        class="border border-neutral-200 bg-neutral-50 p-5 text-sm dark:border-gray-700 dark:bg-gray-800 @6xl:sticky @6xl:top-4"
        aria-live="polite"
      >
        <template v-if="area">
          <div class="mb-2 flex items-start justify-between gap-3">
            <div class="section-label">{{ topic ? t.researchMap.topic : t.researchMap.area }}</div>
            <button type="button" class="font-mono text-xs text-neutral-400 hover:text-primary dark:hover:text-gray-100" @click="clear">
              {{ t.researchMap.close }} ×
            </button>
          </div>
          <h2 class="font-serif text-lg font-semibold leading-snug text-primary dark:text-gray-100">
            {{ name(topic ?? area) }}
          </h2>

          <template v-if="topic">
            <p class="mt-3 text-neutral-500 dark:text-gray-400">{{ t.researchMap.partOf }}</p>
            <button type="button" class="panel-link text-left" @click="select(area.id)">{{ name(area) }}</button>
          </template>

          <template v-else>
            <p class="mt-2 leading-relaxed text-neutral-600 dark:text-gray-300">
              {{ lang === 'id' ? area.tagline.id : area.tagline.en }}
            </p>

            <h3 class="panel-heading">{{ t.researchMap.topics }}</h3>
            <ul class="space-y-1">
              <li v-for="item in area.topics" :key="item.id">
                <button type="button" class="panel-link text-left" @click="select(area.id, item.id)">{{ name(item) }}</button>
              </li>
            </ul>

            <h3 class="panel-heading">{{ t.researchMap.researchers }}</h3>
            <ul v-if="area.researchers.length" class="space-y-1">
              <li v-for="person in area.researchers" :key="person.id">
                <a class="panel-link" :href="withBase(`/researchers/${person.id}`)">{{ person.name }}</a>
              </li>
            </ul>
            <p v-else class="text-neutral-400 dark:text-gray-500">{{ t.researchMap.none }}</p>

            <h3 class="panel-heading">{{ t.researchMap.projects }}</h3>
            <ul v-if="area.projects.length" class="space-y-1">
              <li v-for="project in area.projects" :key="project.slug">
                <a class="panel-link" :href="withBase(`/projects/${project.slug}`)">
                  {{ lang === 'id' && project.nameId ? project.nameId : project.name }}
                </a>
              </li>
            </ul>
            <p v-else class="text-neutral-400 dark:text-gray-500">{{ t.researchMap.none }}</p>

            <a class="mt-5 inline-block bg-primary px-4 py-2 text-xs font-medium text-white hover:bg-accent hover:text-primary" :href="withBase(`/research/${area.id}`)">
              {{ t.researchMap.openArea }} →
            </a>
          </template>
        </template>
        <p v-else class="text-neutral-500 dark:text-gray-400">{{ t.researchMap.empty }}</p>
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useI18n } from '../composables/useI18n'
import { withBase } from '../lib/paths'

interface Named {
  id: string
  name: { en: string; id: string }
}

interface Area extends Named {
  tagline: { en: string; id: string }
  topics: Named[]
  researchers: { id: string; name: string }[]
  projects: { slug: string; name: string; nameId?: string }[]
}

interface Box {
  x: number
  y: number
  width: number
  height: number
}

const props = defineProps<{ areas: Area[] }>()
const { t, lang } = useI18n()

const name = (item: Named) => (lang.value === 'id' ? item.name.id : item.name.en)

const COLORS = ['var(--color-primary-500)', 'var(--color-accent-500)', '#0d9488', '#7c3aed', '#e11d48']

// A horizontal S-curve between two points.
const curve = (x1: number, y1: number, x2: number, y2: number) => {
  const mid = (x1 + x2) / 2
  return `M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}`
}

const TOPIC_HEIGHT = 44
const TOPIC_STEP = 52
const GROUP_GAP = 20
const AREA_HEIGHT = 72

// Wide screens: areas radiate to both sides of the centre. Each area goes to
// the side with fewer topics so far, which keeps the two columns level.
function radialLayout() {
  const width = 1000
  const sides: { area: Area; color: string }[][] = [[], []]
  const counts = [0, 0]
  props.areas.forEach((area, index) => {
    const side = counts[0] <= counts[1] ? 0 : 1
    sides[side].push({ area, color: COLORS[index % COLORS.length] })
    counts[side] += area.topics.length
  })

  const sideHeight = (side: { area: Area }[]) =>
    side.reduce((sum, { area }) => sum + area.topics.length * TOPIC_STEP, 0) + (side.length - 1) * GROUP_GAP
  const height = Math.max(...sides.map(sideHeight)) + 16
  const root = { x: width / 2, y: height / 2, r: 46 }

  const branches = sides.flatMap((side, sideIndex) => {
    const right = sideIndex === 0
    // Mirrors an x position for the left-hand side.
    const x = (value: number, boxWidth = 0) => (right ? value : width - value - boxWidth)
    let y = (height - sideHeight(side)) / 2
    return side.map(({ area, color }) => {
      const groupHeight = area.topics.length * TOPIC_STEP
      const centre = y + groupHeight / 2
      const box: Box = { x: x(578, 168), y: centre - AREA_HEIGHT / 2, width: 168, height: AREA_HEIGHT }
      const topics = area.topics.map((topic, i) => {
        const topicY = y + i * TOPIC_STEP + TOPIC_STEP / 2
        return {
          ...topic,
          box: { x: x(780, 216), y: topicY - TOPIC_HEIGHT / 2, width: 216, height: TOPIC_HEIGHT },
          edge: curve(x(746), centre, x(780), topicY),
        }
      })
      y += groupHeight + GROUP_GAP
      return { area, color, box, topics, trunk: curve(x(500 + root.r), root.y, x(578), centre) }
    })
  })
  return { id: 'radial', visibility: 'hidden @2xl:block', width, height, root, branches }
}

// Phones: the same map as one vertical tree, so text stays readable.
function treeLayout() {
  const width = 360
  const root = { x: 40, y: 40, r: 34 }
  let y = 92
  const branches = props.areas.map((area, index) => {
    const box: Box = { x: 34, y, width: 322, height: 52 }
    const areaBottom = y + box.height
    y = areaBottom + 8
    const topics = area.topics.map((topic) => {
      const topicBox = { x: 72, y, width: 284, height: TOPIC_HEIGHT }
      const middle = y + TOPIC_HEIGHT / 2
      y += TOPIC_STEP
      return { ...topic, box: topicBox, edge: `M50,${areaBottom} V${middle} H72` }
    })
    y += GROUP_GAP
    return {
      area,
      color: COLORS[index % COLORS.length],
      box,
      topics,
      trunk: `M14,${root.y + root.r} V${box.y + box.height / 2} H34`,
    }
  })
  return { id: 'tree', visibility: 'block @2xl:hidden', width, height: y, root, branches }
}

const layouts = computed(() => [radialLayout(), treeLayout()])

const selected = ref<{ areaId: string; topicId?: string } | null>(null)
const area = computed(() => props.areas.find((a) => a.id === selected.value?.areaId))
const topic = computed(() => area.value?.topics.find((item) => item.id === selected.value?.topicId))
const panel = ref<HTMLElement | null>(null)

async function select(areaId: string, topicId?: string) {
  selected.value = { areaId, topicId }
  await nextTick()
  // Below the map on narrow screens, so bring it into view.
  panel.value?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
}

function clear() {
  selected.value = null
}

// Area nodes are real links for search engines and new-tab clicks.
function onAreaClick(event: MouseEvent, areaId: string) {
  if (event.metaKey || event.ctrlKey || event.shiftKey) return
  event.preventDefault()
  select(areaId)
}
</script>

<style scoped>
.mind-map {
  --node-bg: #fff;
  overflow: visible;
}
:global(.dark .mind-map) {
  --node-bg: #111827;
}
.branch,
.node {
  transition: opacity 0.2s ease;
}
.branch.dimmed {
  opacity: 0.28;
}
.node.faded {
  opacity: 0.45;
}
.edge {
  fill: none;
  stroke: var(--area);
  stroke-width: 1.5;
  opacity: 0.55;
}
.edge-trunk {
  stroke-width: 3;
}
.node {
  cursor: pointer;
  outline: none;
}
.node rect {
  fill: color-mix(in srgb, var(--area) 7%, var(--node-bg));
  stroke: color-mix(in srgb, var(--area) 45%, var(--node-bg));
  stroke-width: 1.25;
}
.node-area rect {
  fill: color-mix(in srgb, var(--area) 16%, var(--node-bg));
  stroke: var(--area);
  stroke-width: 2;
}
.node:hover rect,
.node:focus-visible rect,
.node.active rect {
  fill: color-mix(in srgb, var(--area) 28%, var(--node-bg));
  stroke: var(--area);
  stroke-width: 2.5;
}
.label {
  display: flex;
  height: 100%;
  align-items: center;
  justify-content: center;
  padding: 0 8px;
  text-align: center;
  font-size: 14px;
  line-height: 1.2;
  color: var(--color-neutral-700);
}
.label-area {
  font-family: var(--font-serif);
  font-weight: 700;
  font-size: 16px;
  color: var(--color-neutral-900);
}
:global(.dark .mind-map .label) {
  color: #e5e7eb;
}
.mind-map-tree .label {
  font-size: 15px;
}
.mind-map-tree .label-area {
  font-size: 16px;
}
.root {
  cursor: pointer;
}
.root circle {
  fill: var(--color-primary);
}
.root text {
  fill: #fff;
  font-family: var(--font-serif);
  font-weight: 700;
  font-size: 17px;
}
.panel-heading {
  margin: 1.25rem 0 0.35rem;
  font-family: var(--font-mono);
  font-size: 0.65rem;
  text-transform: uppercase;
  letter-spacing: 0.15em;
  color: var(--color-neutral-400);
}
.panel-link {
  color: var(--color-primary);
  text-decoration: underline;
  text-decoration-color: color-mix(in srgb, currentColor 25%, transparent);
  text-underline-offset: 3px;
}
:global(.dark .panel-link) {
  color: #93c5fd;
}
</style>
