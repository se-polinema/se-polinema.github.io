<template>
  <div
    ref="preview"
    class="svg-preview"
    :class="{ wide: layout.radial }"
    :style="{ height: layout.radial && editorHeight ? `${editorHeight}px` : undefined }"
    @keydown.escape="clear"
  >
    <h1 class="sr-only">{{ t.researchMap.title }}</h1>
    <p class="sr-only">{{ t.researchMap.intro }}</p>

    <div class="viewer">
      <div ref="stage" class="sheet" @click.self="clear">
        <svg
          :width="layout.width * zoom"
          :height="layout.fullHeight * zoom"
          :viewBox="`0 0 ${layout.width} ${layout.fullHeight}`"
          class="drawing"
          :class="{ tree: !layout.radial }"
          role="group"
          :aria-label="t.researchMap.mapLabel"
          @click.self="clear"
        >
          <text :x="layout.radial ? layout.root.x : 14" y="20" :text-anchor="layout.radial ? 'middle' : 'start'" class="drawing-title">
            {{ t.researchMap.drawingTitle }}
          </text>
          <!-- HTML, so a long translation wraps on phones instead of being cut off. -->
          <foreignObject x="0" y="30" :width="layout.width" height="40">
            <div class="drawing-hint" :class="{ centred: layout.radial }">{{ t.researchMap.hint }}</div>
          </foreignObject>
          <g :transform="`translate(0 ${TITLE_HEIGHT})`">
            <g
              v-for="branch in layout.branches"
              :key="branch.area.id"
              class="branch"
              :style="{ '--hue': hueOf(branch.area.id) }"
              :class="{ dimmed: selected && selected.areaId !== branch.area.id, lit: selected?.areaId === branch.area.id }"
            >
              <path :d="branch.trunk" class="edge trunk" />
              <path v-for="item in branch.topics" :key="item.id" :d="item.edge" class="edge" />

              <a
                :href="withBase(`/research/${branch.area.id}`)"
                class="node node-area"
                :class="{ active: selected?.areaId === branch.area.id && !selected.topicId }"
                :aria-current="selected?.areaId === branch.area.id && !selected.topicId ? 'true' : undefined"
                @click="onAreaClick($event, branch.area.id)"
                @keydown.space.prevent="select(branch.area.id)"
              >
                <rect v-bind="branch.box" rx="4" />
                <foreignObject v-bind="branch.box">
                  <div class="label label-area">{{ name(branch.area) }}</div>
                </foreignObject>
              </a>

              <g
                v-for="item in branch.topics"
                :key="item.id"
                class="node node-topic"
                :class="{ active: selected?.topicId === item.id }"
                role="button"
                tabindex="0"
                :aria-pressed="selected?.topicId === item.id"
                @click="select(branch.area.id, item.id)"
                @keydown.enter.prevent="select(branch.area.id, item.id)"
                @keydown.space.prevent="select(branch.area.id, item.id)"
              >
                <rect v-bind="item.box" rx="4" />
                <foreignObject v-bind="item.box">
                  <div class="label">{{ name(item) }}</div>
                </foreignObject>
              </g>
            </g>

            <g class="root" @click="clear">
              <rect :x="layout.root.x - layout.root.r" :y="layout.root.y - 20" :width="layout.root.r * 2" height="40" rx="4" />
              <text :x="layout.root.x" :y="layout.root.y" text-anchor="middle" dominant-baseline="central">SE Lab</text>
            </g>
          </g>
        </svg>
      </div>

      <div v-if="layout.radial" class="zoom">
        <button type="button" :aria-label="t.researchMap.zoomOut" @click="zoomBy(-0.1)">−</button>
        <span>{{ Math.round(zoom * 100) }}%</span>
        <button type="button" :aria-label="t.researchMap.zoomIn" @click="zoomBy(0.1)">+</button>
        <button type="button" class="fit" @click="manualZoom = null">{{ t.researchMap.fit }}</button>
      </div>
    </div>

    <aside v-if="area" ref="panel" class="detail" :style="{ '--hue': hueOf(area.id) }" aria-live="polite">
        <template v-if="area">
          <div class="mb-2 flex items-start justify-between gap-3">
            <div class="kind">{{ topic ? t.researchMap.topic : t.researchMap.area }}</div>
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
            <p class="mt-2 leading-relaxed">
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
    </aside>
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

// A horizontal S-curve between two points.
const curve = (x1: number, y1: number, x2: number, y2: number) => {
  const mid = Math.round((x1 + x2) / 2)
  return `M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}`
}

// Below this canvas width the two-sided map has no room for its labels.
const RADIAL_MIN_WIDTH = 820
// One flat hue per area, each dark enough to carry white text.
const HUES = ['#2f5d9f', '#9c5b0e', '#1f7469', '#754591', '#a93f37']
const hueOf = (areaId?: string) => HUES[props.areas.findIndex((a) => a.id === areaId) % HUES.length]

const TOPIC_HEIGHT = 54
const TOPIC_STEP = 64
const GROUP_GAP = 24
const AREA_HEIGHT = 88
// Room for the drawing's own title and instruction.
const TITLE_HEIGHT = 74

// Areas radiate to both sides of the centre. Each area goes to the side with
// fewer topics so far, which keeps the two columns level.
function radialLayout(available: number) {
  const width = Math.min(Math.round(available), 1100)
  const sides: { area: Area }[][] = [[], []]
  const counts = [0, 0]
  props.areas.forEach((area) => {
    const side = counts[0] <= counts[1] ? 0 : 1
    sides[side].push({ area })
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
    return side.map(({ area }) => {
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
      return { area, box, topics, trunk: curve(x(root.x + root.r), root.y, x(areaStart), centre) }
    })
  })
  return { width, height, root, branches }
}

// Narrow screens: the same map as one vertical tree.
function treeLayout(available: number) {
  const width = Math.max(Math.round(available), 260)
  const root = { x: 44, y: 44, r: 30 }
  let y = 98
  const branches = props.areas.map((area) => {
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
      box,
      topics,
      trunk: `M14,${root.y} V${box.y + box.height / 2} H30`,
    }
  })
  return { width, height: y, root, branches }
}

// The preview fills the editor. Both are measured after mount.
const preview = ref<HTMLElement | null>(null)
const stage = ref<HTMLElement | null>(null)
const previewWidth = ref(960)
const editorHeight = ref(0)
const stageSize = ref({ width: 960, height: 640 })
let observer: ResizeObserver | undefined

onMounted(() => {
  const editor = document.getElementById('editor')
  observer = new ResizeObserver(() => {
    if (preview.value) previewWidth.value = preview.value.clientWidth
    if (stage.value) stageSize.value = { width: stage.value.clientWidth, height: stage.value.clientHeight }
    if (editor) editorHeight.value = editor.clientHeight
  })
  for (const el of [editor, preview.value, stage.value]) if (el) observer.observe(el)
})
onBeforeUnmount(() => observer?.disconnect())

// Based on the whole preview, so opening the details panel never rearranges it.
const layout = computed(() => {
  const available = previewWidth.value - 48
  const drawing = available >= RADIAL_MIN_WIDTH ? radialLayout(available) : treeLayout(available)
  return { ...drawing, radial: available >= RADIAL_MIN_WIDTH, fullHeight: drawing.height + TITLE_HEIGHT }
})

// Fit the window, but never shrink the labels below a readable size.
const fitZoom = computed(() => {
  if (!layout.value.radial) return 1
  const { width, height } = stageSize.value
  return Math.max(0.85, Math.min(1, (width - 32) / layout.value.width, (height - 32) / layout.value.fullHeight))
})
const manualZoom = ref<number | null>(null)
const zoom = computed(() => manualZoom.value ?? fitZoom.value)

function zoomBy(step: number) {
  manualZoom.value = Math.min(2, Math.max(0.5, Math.round((zoom.value + step) * 20) / 20))
}

const selected = ref<{ areaId: string; topicId?: string } | null>(null)
const area = computed(() => props.areas.find((a) => a.id === selected.value?.areaId))
const topic = computed(() => area.value?.topics.find((item) => item.id === selected.value?.topicId))
const panel = ref<HTMLElement | null>(null)

async function select(areaId: string, topicId?: string) {
  selected.value = { areaId, topicId }
  await nextTick()
  // Below the drawing on narrow screens, so bring it into view.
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
.svg-preview {
  --paper: #fff;
  --ink: #1f2937;
  --soft: #6b7280;
  --edge: #e5e7eb;
  --tint: 13%;
  --link: var(--color-primary);
  display: flex;
  flex-direction: column;
  color: var(--ink);
  background: var(--paper);
}
:global(.dark .svg-preview) {
  --paper: #111827;
  --ink: #f3f4f6;
  --soft: #9ca3af;
  --edge: #374151;
  --tint: 34%;
  --link: #93c5fd;
}
/* An image preview has no line numbers. */
:global(.editor-wrap:has(.svg-preview) .editor-gutter) {
  display: none;
}
:global(.editor-wrap:has(.svg-preview) .editor-body) {
  margin-left: 0;
}
.svg-preview.wide {
  flex-direction: row;
}
.viewer {
  position: relative;
  display: flex;
  min-width: 0;
  min-height: 0;
  flex: 1;
}
.sheet {
  display: flex;
  flex: 1;
  overflow: auto;
  padding: 16px;
}
.drawing {
  flex-shrink: 0;
  margin: auto;
  text-rendering: optimizeLegibility;
}
.drawing-title {
  fill: var(--ink);
  font-size: 16px;
  font-weight: 600;
}
.drawing-hint {
  padding: 0 14px;
  color: var(--soft);
  font-size: 13px;
  line-height: 1.4;
}
.drawing-hint.centred {
  text-align: center;
}
.edge {
  fill: none;
  stroke: var(--hue);
  stroke-width: 2;
}
/* Lift the dark hues so thin strokes stay visible on a dark sheet. */
:global(.dark .svg-preview .edge) {
  stroke: color-mix(in srgb, var(--hue) 60%, #fff);
}
/* In the phone tree every trunk shares one vertical line, so no area owns its colour. */
.drawing.tree .trunk {
  stroke: var(--soft);
}
.branch.dimmed {
  opacity: 0.35;
}
.branch.lit .edge {
  stroke-width: 3;
}
.node {
  cursor: pointer;
  outline: none;
}
.node rect {
  stroke: transparent;
  stroke-width: 2;
}
.node-topic rect {
  fill: color-mix(in srgb, var(--hue) var(--tint), var(--paper));
}
.node-area rect {
  fill: var(--hue);
}
.node-topic:hover rect,
.node-topic:focus-visible rect {
  stroke: var(--hue);
}
.node-area:hover rect,
.node-area:focus-visible rect,
.node-area.active rect {
  stroke: var(--ink);
}
.node-topic.active rect {
  fill: var(--hue);
}
.label {
  display: flex;
  height: 100%;
  align-items: center;
  justify-content: center;
  padding: 0 10px;
  text-align: center;
  font-size: 14px;
  line-height: 1.25;
  color: var(--ink);
}
.label-area {
  font-weight: 600;
  color: #fff;
}
.node-topic.active .label {
  color: #fff;
}
.root {
  cursor: pointer;
}
.root rect {
  fill: var(--ink);
}
.root text {
  fill: var(--paper);
  font-size: 15px;
  font-weight: 600;
}
.zoom {
  position: absolute;
  right: 12px;
  bottom: 12px;
  display: flex;
  align-items: center;
  border: 1px solid var(--edge);
  background: var(--paper);
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--soft);
}
.zoom button {
  min-width: 30px;
  padding: 4px 8px;
}
.zoom button:hover {
  color: var(--ink);
}
.zoom span {
  min-width: 44px;
  text-align: center;
}
.zoom .fit {
  border-left: 1px solid var(--edge);
}
.detail {
  overflow-y: auto;
  border-top: 1px solid var(--edge);
  background: var(--paper);
  padding: 20px;
  font-size: 14px;
}
.wide .detail {
  width: 20rem;
  flex-shrink: 0;
  border-top: 0;
  border-left: 1px solid var(--edge);
}
.kind,
.panel-heading {
  font-family: var(--font-mono);
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: var(--soft);
}
.kind {
  display: inline-block;
  background: var(--hue);
  padding: 2px 8px;
  color: #fff;
}
.panel-heading {
  margin: 1.25rem 0 0.35rem;
}
.detail-title {
  font-family: var(--font-sans);
  font-size: 1.125rem;
  font-weight: 600;
  line-height: 1.3;
}
.close {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--soft);
}
.close:hover {
  color: var(--ink);
}
.muted {
  color: var(--soft);
}
.panel-link {
  color: var(--link);
  text-decoration: underline;
  text-decoration-color: color-mix(in srgb, currentColor 30%, transparent);
  text-underline-offset: 3px;
}
.open-area {
  display: inline-block;
  margin-top: 20px;
  border: 1px solid var(--edge);
  padding: 7px 12px;
  font-size: 13px;
  color: var(--ink);
}
.open-area:hover {
  border-color: var(--link);
  color: var(--link);
}
</style>
