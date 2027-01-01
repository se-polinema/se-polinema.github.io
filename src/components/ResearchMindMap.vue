<template>
  <div class="stage @container" @keydown.escape="clear">
    <div class="window-bar">
      <span class="dot bg-[#ff5f57]" /><span class="dot bg-[#febc2e]" /><span class="dot bg-[#28c840]" />
      <span class="ml-2">research.svg</span>
    </div>

    <header class="flex flex-col gap-4 px-5 pt-5 @2xl:px-8 @4xl:flex-row @4xl:items-end @4xl:justify-between">
      <div>
      <p class="eyebrow">{{ t.researchMap.label }}</p>
      <h1 class="title">{{ t.researchMap.title }}</h1>
      <p class="intro">{{ t.researchMap.intro }}</p>
      </div>
      <dl class="stats">
        <div v-for="stat in stats" :key="stat.label">
          <dt>{{ stat.label }}</dt>
          <dd>{{ stat.value }}</dd>
        </div>
      </dl>
    </header>

    <p class="hint">{{ t.researchMap.hint }}</p>

    <div class="grid items-start gap-6 p-3 @2xl:p-6 @6xl:grid-cols-[minmax(0,1fr)_18rem]">
      <div ref="canvas" class="min-w-0">
        <!-- Drawn at its real pixel size once mounted, so text is never scaled. -->
        <svg
          :width="layout.width"
          :height="layout.height"
          :viewBox="`0 0 ${layout.width} ${layout.height}`"
          class="mind-map mx-auto block h-auto max-w-full"
          :class="{ 'has-selection': selected }"
          role="group"
          :aria-label="t.researchMap.mapLabel"
          @click.self="clear"
        >
          <g
            v-for="branch in layout.branches"
            :key="branch.area.id"
            class="branch"
            :class="{ dimmed: selected && selected.areaId !== branch.area.id, lit: selected?.areaId === branch.area.id }"
            :style="{ '--area': branch.color.fill, '--line': branch.color.line }"
          >
            <path :d="branch.trunk" class="glow" />
            <path :d="branch.trunk" class="edge edge-trunk" pathLength="1" />
            <g v-for="item in branch.topics" :key="item.id">
              <path :d="item.edge" class="edge" pathLength="1" />
              <path :d="item.edge" class="flow" />
              <circle :cx="item.joint.x" :cy="item.joint.y" r="3.5" class="joint" />
            </g>

            <a
              :href="withBase(`/research/${branch.area.id}`)"
              class="node node-area"
              :class="{ active: selected?.areaId === branch.area.id && !selected.topicId }"
              :aria-current="selected?.areaId === branch.area.id && !selected.topicId ? 'true' : undefined"
              @click="onAreaClick($event, branch.area.id)"
              @keydown.space.prevent="select(branch.area.id)"
            >
              <rect v-bind="branch.box" rx="14" />
              <foreignObject v-bind="branch.box">
                <div class="label label-area">
                  <span>{{ name(branch.area) }}</span>
                  <small>{{ branch.area.topics.length }} {{ t.researchMap.topics }}</small>
                </div>
              </foreignObject>
            </a>

            <g
              v-for="item in branch.topics"
              :key="item.id"
              class="node node-topic"
              :class="{
                active: selected?.topicId === item.id,
                faded: selected?.areaId === branch.area.id && selected.topicId && selected.topicId !== item.id,
              }"
              role="button"
              tabindex="0"
              :aria-pressed="selected?.topicId === item.id"
              @click="select(branch.area.id, item.id)"
              @keydown.enter.prevent="select(branch.area.id, item.id)"
              @keydown.space.prevent="select(branch.area.id, item.id)"
            >
              <rect v-bind="item.box" rx="10" />
              <foreignObject v-bind="item.box">
                <div class="label">{{ name(item) }}</div>
              </foreignObject>
            </g>
          </g>

          <g class="root" @click="clear">
            <circle :cx="layout.root.x" :cy="layout.root.y" :r="layout.root.r + 10" class="ring" />
            <circle :cx="layout.root.x" :cy="layout.root.y" :r="layout.root.r" class="core" />
            <text :x="layout.root.x" :y="layout.root.y" text-anchor="middle" dominant-baseline="central">SE Lab</text>
          </g>
        </svg>
      </div>

      <aside
        ref="panel"
        class="detail @6xl:sticky @6xl:top-4"
        aria-live="polite"
      >
        <template v-if="area">
          <div class="mb-2 flex items-start justify-between gap-3">
            <div class="eyebrow">{{ topic ? t.researchMap.topic : t.researchMap.area }}</div>
            <button type="button" class="close" @click="clear">
              {{ t.researchMap.close }} ×
            </button>
          </div>
          <h2 class="detail-title">
            {{ name(topic ?? area) }}
          </h2>

          <template v-if="topic">
            <p class="muted mt-3">{{ t.researchMap.partOf }}</p>
            <button type="button" class="panel-link text-left" @click="select(area.id)">{{ name(area) }}</button>
          </template>

          <template v-else>
            <p class="mt-2 leading-relaxed text-slate-300">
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
            <p v-else class="muted">{{ t.researchMap.none }}</p>

            <h3 class="panel-heading">{{ t.researchMap.projects }}</h3>
            <ul v-if="area.projects.length" class="space-y-1">
              <li v-for="project in area.projects" :key="project.slug">
                <a class="panel-link" :href="withBase(`/projects/${project.slug}`)">
                  {{ lang === 'id' && project.nameId ? project.nameId : project.name }}
                </a>
              </li>
            </ul>
            <p v-else class="muted">{{ t.researchMap.none }}</p>

            <a class="open-area" :href="withBase(`/research/${area.id}`)">
              {{ t.researchMap.openArea }} →
            </a>
          </template>
        </template>
        <p v-else class="muted">{{ t.researchMap.empty }}</p>
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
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

// `fill` carries white text, `line` stands out on the dark canvas.
const COLORS = [
  { fill: '#1d4ed8', line: '#60a5fa' },
  { fill: '#b45309', line: '#fbbf24' },
  { fill: '#0f766e', line: '#2dd4bf' },
  { fill: '#6d28d9', line: '#a78bfa' },
  { fill: '#be123c', line: '#fb7185' },
]

const stats = computed(() => {
  const unique = (values: string[]) => new Set(values).size
  return [
    { label: t.value.researchMap.areas, value: props.areas.length },
    { label: t.value.researchMap.topics, value: props.areas.reduce((sum, a) => sum + a.topics.length, 0) },
    { label: t.value.researchMap.researchers, value: unique(props.areas.flatMap((a) => a.researchers.map((r) => r.id))) },
    { label: t.value.researchMap.projects, value: unique(props.areas.flatMap((a) => a.projects.map((p) => p.slug))) },
  ]
})

// A horizontal S-curve between two points.
const curve = (x1: number, y1: number, x2: number, y2: number) => {
  const mid = Math.round((x1 + x2) / 2)
  return `M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}`
}

// Below this canvas width the two-sided map has no room for its labels.
const RADIAL_MIN_WIDTH = 820
const TOPIC_HEIGHT = 58
const TOPIC_STEP = 68
const GROUP_GAP = 24
const AREA_HEIGHT = 92

// Areas radiate to both sides of the centre. Each area goes to the side with
// fewer topics so far, which keeps the two columns level.
function radialLayout(available: number) {
  const width = Math.min(Math.round(available), 1100)
  const sides: { area: Area; color: (typeof COLORS)[number] }[][] = [[], []]
  const counts = [0, 0]
  props.areas.forEach((area, index) => {
    const side = counts[0] <= counts[1] ? 0 : 1
    sides[side].push({ area, color: COLORS[index % COLORS.length] })
    counts[side] += area.topics.length
  })

  const sideHeight = (side: { area: Area }[]) =>
    side.reduce((sum, { area }) => sum + area.topics.length * TOPIC_STEP, 0) + (side.length - 1) * GROUP_GAP
  const height = Math.max(...sides.map(sideHeight)) + 24
  const root = { x: Math.round(width / 2), y: Math.round(height / 2), r: 44 }
  const areaWidth = 156
  const gap = 24
  const areaStart = root.x + root.r + 28
  const topicStart = areaStart + areaWidth + gap
  const topicWidth = Math.min(width - topicStart - 2, 250)

  const branches = sides.flatMap((side, sideIndex) => {
    const right = sideIndex === 0
    // Mirrors an x position for the left-hand side.
    const x = (value: number, boxWidth = 0) => (right ? value : 2 * root.x - value - boxWidth)
    let y = Math.round((height - sideHeight(side)) / 2)
    return side.map(({ area, color }) => {
      const groupHeight = area.topics.length * TOPIC_STEP
      const centre = y + groupHeight / 2
      const box: Box = { x: x(areaStart, areaWidth), y: centre - AREA_HEIGHT / 2, width: areaWidth, height: AREA_HEIGHT }
      const topics = area.topics.map((item, i) => {
        const topicY = y + i * TOPIC_STEP + TOPIC_STEP / 2
        return {
          ...item,
          box: { x: x(topicStart, topicWidth), y: topicY - TOPIC_HEIGHT / 2, width: topicWidth, height: TOPIC_HEIGHT },
          edge: curve(x(areaStart + areaWidth), centre, x(topicStart), topicY),
          joint: { x: x(topicStart), y: topicY },
        }
      })
      y += groupHeight + GROUP_GAP
      return { area, color, box, topics, trunk: curve(x(root.x + root.r), root.y, x(areaStart), centre) }
    })
  })
  return { width, height, root, branches }
}

// Narrow screens: the same map as one vertical tree.
function treeLayout(available: number) {
  const width = Math.max(Math.round(available), 260)
  const root = { x: 44, y: 44, r: 30 }
  let y = 98
  const branches = props.areas.map((area, index) => {
    const box: Box = { x: 30, y, width: width - 31, height: 78 }
    const areaBottom = y + box.height
    y = areaBottom + 10
    const topics = area.topics.map((item) => {
      const topicBox = { x: 56, y, width: width - 57, height: TOPIC_HEIGHT }
      const middle = y + TOPIC_HEIGHT / 2
      y += TOPIC_STEP
      return { ...item, box: topicBox, edge: `M42,${areaBottom} V${middle} H56`, joint: { x: 56, y: middle } }
    })
    y += GROUP_GAP
    return {
      area,
      color: COLORS[index % COLORS.length],
      box,
      topics,
      trunk: `M14,${root.y} V${box.y + box.height / 2} H30`,
    }
  })
  return { width, height: y, root, branches }
}

const canvas = ref<HTMLElement | null>(null)
const canvasWidth = ref(900)
let observer: ResizeObserver | undefined

onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    canvasWidth.value = Math.floor(entry.contentRect.width)
  })
  if (canvas.value) observer.observe(canvas.value)
})
onBeforeUnmount(() => observer?.disconnect())

const layout = computed(() =>
  canvasWidth.value >= RADIAL_MIN_WIDTH ? radialLayout(canvasWidth.value) : treeLayout(canvasWidth.value),
)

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
/* The map has its own dark canvas in both themes, like a preview pane. */
.stage {
  overflow: clip;
  border: 1px solid #1e2b45;
  border-radius: 14px;
  color: #e2e8f0;
  background-color: #0b1222;
  background-image:
    radial-gradient(60rem 30rem at 50% 55%, rgb(59 130 246 / 0.14), transparent 70%),
    radial-gradient(rgb(148 163 184 / 0.16) 1px, transparent 1.5px);
  background-size: 100% 100%, 22px 22px;
}
.window-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 9px 14px;
  border-bottom: 1px solid #1e2b45;
  background: #111a2e;
  font-family: var(--font-mono);
  font-size: 12px;
  color: #cbd5e1;
}
.dot {
  width: 10px;
  height: 10px;
  border-radius: 9999px;
}
.eyebrow {
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.16em;
  color: #fbbf24;
}
/* DM Serif Display ships one weight, so never ask for bold. */
.title,
.detail-title {
  font-family: var(--font-serif);
  font-weight: 400;
  color: #fff;
}
.title {
  margin-top: 6px;
  font-size: clamp(2rem, 4.5cqi, 2.75rem);
  line-height: 1.05;
}
.detail-title {
  font-size: 1.4rem;
  line-height: 1.25;
}
.intro {
  margin-top: 8px;
  max-width: 38rem;
  font-size: 0.9375rem;
  line-height: 1.55;
  color: #cbd5e1;
}
.stats {
  display: flex;
  flex-shrink: 0;
  gap: 24px;
}
.stats div {
  display: flex;
  flex-direction: column-reverse;
}
.stats dd {
  font-family: var(--font-serif);
  font-size: 1.75rem;
  line-height: 1.1;
  color: #fff;
}
.stats dt {
  font-size: 13px;
  color: #94a3b8;
}
.hint {
  padding: 12px 20px 0;
  font-size: 13px;
  color: #94a3b8;
}
@container (min-width: 42rem) {
  .hint {
    padding-inline: 32px;
  }
}
.mind-map {
  overflow: visible;
  text-rendering: optimizeLegibility;
}
.branch,
.node {
  transition: opacity 0.25s ease;
}
.branch.dimmed {
  opacity: 0.42;
}
.node.faded {
  opacity: 0.55;
}
.edge,
.flow,
.glow {
  fill: none;
  stroke: var(--line);
  stroke-linecap: round;
}
.edge {
  stroke-width: 2;
  stroke-opacity: 0.7;
  stroke-dasharray: 1;
  animation: draw 0.9s ease-out both;
}
.edge-trunk {
  stroke-width: 3.5;
  stroke-opacity: 1;
}
.glow {
  stroke-width: 12;
  stroke-opacity: 0.14;
}
.flow {
  stroke-width: 2.5;
  stroke-dasharray: 3 12;
  opacity: 0;
}
.lit .flow {
  opacity: 1;
  animation: flow 0.9s linear infinite;
}
.lit .glow {
  stroke-opacity: 0.32;
}
.joint {
  fill: var(--line);
}
@keyframes draw {
  from { stroke-dashoffset: 1; }
  to { stroke-dashoffset: 0; }
}
@keyframes flow {
  to { stroke-dashoffset: -30; }
}
.node {
  cursor: pointer;
  outline: none;
}
.node rect {
  fill: #141f38;
  stroke: color-mix(in srgb, var(--line) 55%, #141f38);
  stroke-width: 1.5;
  transition: fill 0.15s ease, stroke 0.15s ease;
}
.node-area rect {
  fill: var(--area);
  stroke: var(--line);
  stroke-width: 2;
}
.node:hover rect,
.node:focus-visible rect {
  stroke: var(--line);
  stroke-width: 2.5;
}
.node-topic:hover rect,
.node-topic:focus-visible rect {
  fill: #1e2c4d;
}
.node-area:focus-visible rect,
.node.active rect {
  stroke: #fff;
  stroke-width: 2.5;
}
.node-topic.active rect {
  fill: var(--area);
}
.label {
  display: flex;
  height: 100%;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 0 10px;
  text-align: center;
  font-size: 14px;
  font-weight: 500;
  line-height: 1.25;
  color: #f1f5f9;
}
.label-area {
  font-size: 14.5px;
  font-weight: 600;
  color: #fff;
}
.label-area small {
  margin-top: 4px;
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 400;
  text-transform: lowercase;
}
.root {
  cursor: pointer;
}
.core {
  fill: #fff;
}
.ring {
  fill: none;
  stroke: #60a5fa;
  stroke-width: 1.5;
  stroke-dasharray: 2 7;
  transform-box: fill-box;
  transform-origin: center;
  animation: spin 40s linear infinite;
}
@keyframes spin {
  to { transform: rotate(360deg); }
}
.root text {
  fill: #0b1222;
  font-size: 17px;
  font-weight: 600;
}
.detail {
  border: 1px solid #2a3a5c;
  border-radius: 12px;
  background: #111a2e;
  padding: 20px;
  font-size: 14px;
  color: #e2e8f0;
}
.close {
  font-family: var(--font-mono);
  font-size: 12px;
  color: #94a3b8;
}
.close:hover {
  color: #fff;
}
.muted {
  color: #94a3b8;
}
.panel-heading {
  margin: 1.25rem 0 0.35rem;
  font-family: var(--font-mono);
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.14em;
  color: #94a3b8;
}
.panel-link {
  color: #93c5fd;
  text-decoration: underline;
  text-decoration-color: rgb(147 197 253 / 0.3);
  text-underline-offset: 3px;
}
.panel-link:hover {
  color: #fff;
}
.open-area {
  display: inline-block;
  margin-top: 20px;
  border-radius: 8px;
  background: #fff;
  padding: 8px 14px;
  font-size: 13px;
  font-weight: 600;
  color: #0b1222;
}
.open-area:hover {
  background: #fbbf24;
}
@media (prefers-reduced-motion: reduce) {
  .edge,
  .ring,
  .lit .flow {
    animation: none;
  }
}
</style>
