<template>
  <!-- Backdrop: mobile-only, dims the content behind the sidebar when it's
       acting as an overlay drawer; tapping it closes the drawer. Sits
       below the sidebar (z-40) and the Activity Bar (z-30, stays usable)
       but above the editor content (z-0/20). -->
  <div
    v-if="isMobile && sidebarOpen"
    class="fixed inset-0 z-20 bg-black/50"
    aria-hidden="true"
    @click="closeMobileSidebar"
  />

  <!-- Sidebar panel: in-flow split panel on desktop; an overlay drawer
       (fixed, floating over the content column) on mobile -->
  <aside
    class="flex-shrink-0 flex flex-col overflow-hidden"
    :class="[
      sidebarOpen ? 'w-64' : layoutInitialized ? 'w-0' : 'w-0 min-[1440px]:w-64',
      isResizing ? '' : 'transition-[width] duration-200',
      isMobile && layoutInitialized
        ? 'fixed top-7 bottom-6 left-10 sm:left-12 z-40 shadow-2xl max-w-[85vw]'
        : 'relative z-20',
    ]"
    :style="sidebarOpen && layoutInitialized ? { width: sidebarWidth + 'px' } : {}"
    style="background: var(--color-vscode-sidebar);"
    aria-label="Explorer Sidebar"
  >
    <!-- Header -->
    <div
      class="flex items-center px-4 h-9 flex-shrink-0"
      style="border-bottom: 1px solid var(--color-vscode-chrome-border);"
    >
      <span class="text-[10px] font-mono uppercase tracking-[0.2em] text-[color:var(--color-vscode-chrome-fg-muted)] select-none">
        {{ activeSidebarView === 'github' ? 'Source Control'
          : activeSidebarView === 'publications' ? 'Publications'
          : activeSidebarView === 'decks' ? 'Decks'
          : activeSidebarView === 'blog' ? 'Blog'
          : activeSidebarView === 'events' ? 'Events'
          : activeSidebarView === 'achievements' ? 'Achievements'
          : activeSidebarView === 'members' ? 'Members'
          : 'Explorer' }}
      </span>
    </div>

    <!-- Panel area: transitions between views -->
    <Transition name="panel" mode="out-in">

    <!-- GitHub / Source Control panel -->
    <nav v-if="activeSidebarView === 'github'" key="github" class="flex-1 overflow-y-auto p-4 space-y-5">
      <div class="space-y-1">
        <div class="text-[12px] font-mono text-[color:var(--color-vscode-chrome-fg)] font-medium">se-polinema</div>
        <div class="text-[11px] font-mono text-[color:var(--color-vscode-chrome-fg-muted)] leading-relaxed">
          Software Engineering Laboratory, Politeknik Negeri Malang
        </div>
      </div>
      <div class="space-y-1">
        <a
          href="https://github.com/se-polinema"
          target="_blank"
          rel="noopener"
          class="flex items-center gap-2 text-[11px] font-mono text-[color:var(--color-vscode-chrome-fg-muted)] hover:text-[color:var(--color-vscode-chrome-fg)] transition-colors py-1"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6"/>
            <polyline points="15 3 21 3 21 9"/>
            <line x1="10" y1="14" x2="21" y2="3"/>
          </svg>
          View on GitHub
        </a>
        <a
          href="https://github.com/se-polinema/se-polinema.github.io"
          target="_blank"
          rel="noopener"
          class="flex items-center gap-2 text-[11px] font-mono text-[color:var(--color-vscode-chrome-fg-muted)] hover:text-[color:var(--color-vscode-chrome-fg)] transition-colors py-1"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
          </svg>
          Star this repo
        </a>
        <a
          href="https://github.com/se-polinema/se-polinema.github.io/releases"
          target="_blank"
          rel="noopener"
          class="flex items-center gap-2 text-[11px] font-mono text-[color:var(--color-vscode-chrome-fg-muted)] hover:text-[color:var(--color-vscode-chrome-fg)] transition-colors py-1"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10"/>
            <polyline points="12 8 12 12 14 14"/>
          </svg>
          Releases
        </a>
      </div>
    </nav>

    <!-- Explorer panel (home) -->
    <div v-else-if="activeSidebarView === 'explorer'" key="explorer" class="flex flex-col flex-1 overflow-hidden min-h-0">
      <!-- Folder heading -->
      <div class="flex items-center gap-1.5 px-3 py-1.5 select-none flex-shrink-0">
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" class="text-[color:var(--color-vscode-chrome-fg-muted)] flex-shrink-0">
          <path d="M2 3l3 3 3-3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <span class="text-[11px] font-mono uppercase tracking-wider text-[color:var(--color-vscode-chrome-fg-muted)]">SE-LAB</span>
      </div>

      <!-- File tree -->
      <nav class="flex-1 overflow-y-auto pb-4" aria-label="Site navigation">
        <template v-for="item in fileTree" :key="item.id">
          <!-- Folder -->
          <div
            v-if="item.type === 'folder'"
            class="flex items-center gap-2 py-[3px] text-[color:var(--color-vscode-chrome-fg-muted)] select-none"
            :style="{ paddingLeft: `${item.indent * 12 + 8}px` }"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" class="flex-shrink-0">
              <path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z"/>
            </svg>
            <span class="text-[12px] font-mono truncate">{{ item.name }}</span>
          </div>

          <!-- File -->
          <a
            v-else
            :href="withBase(item.href)"
            class="w-full flex items-center gap-2 py-[3px] transition-colors duration-100 text-[12px] font-mono"
            :style="{ paddingLeft: `${item.indent * 12 + 8}px` }"
            :class="isActive(item)
              ? 'text-[color:var(--color-vscode-chrome-fg)] bg-[color:var(--color-vscode-chrome-border)]'
              : 'text-[color:var(--color-vscode-chrome-fg-muted)] hover:text-[color:var(--color-vscode-chrome-fg)] hover:bg-[color:var(--color-vscode-chrome-border)]'"
            :aria-current="isActive(item) ? 'page' : undefined"
          >
            <span class="w-2 h-2 rounded-full flex-shrink-0" :class="dotColor(item.ext)" />
            <span class="truncate flex-1">{{ item.name }}</span>
            <span
              v-if="isActive(item)"
              class="w-1.5 h-1.5 rounded-full mr-2 flex-shrink-0"
              style="background: var(--color-accent)"
            />
          </a>
        </template>
      </nav>
    </div>

    <!-- Members panel -->
    <nav v-else-if="activeSidebarView === 'members'" key="members" class="flex-1 overflow-y-auto pb-4 px-4 pt-3" aria-label="Members">
      <div class="filter-header">Members</div>
      <div class="mt-3 text-[11px] font-mono text-[color:var(--color-vscode-chrome-fg-muted)] space-y-2">
        <a
          :href="withBase('/members')"
          class="flex items-center gap-2 py-1 transition-colors text-[color:var(--color-vscode-chrome-fg-muted)] hover:text-[color:var(--color-vscode-chrome-fg)]"
        >
          <span class="w-1.5 h-1.5 rounded-full flex-shrink-0 bg-[color:var(--color-vscode-chrome-fg-muted)]" />
          All
        </a>
        <a
          :href="withBase('/members?filter=researchers')"
          class="flex items-center gap-2 py-1 transition-colors text-[color:var(--color-vscode-chrome-fg-muted)] hover:text-[color:var(--color-vscode-chrome-fg)]"
        >
          <span class="w-1.5 h-1.5 rounded-full flex-shrink-0 bg-blue-400" />
          Researchers
        </a>
        <a
          :href="withBase('/members?filter=students')"
          class="flex items-center gap-2 py-1 transition-colors text-[color:var(--color-vscode-chrome-fg-muted)] hover:text-[color:var(--color-vscode-chrome-fg)]"
        >
          <span class="w-1.5 h-1.5 rounded-full flex-shrink-0 bg-green-400" />
          Students
        </a>
        <a
          :href="withBase('/members?filter=alumni')"
          class="flex items-center gap-2 py-1 transition-colors text-[color:var(--color-vscode-chrome-fg-muted)] hover:text-[color:var(--color-vscode-chrome-fg)]"
        >
          <span class="w-1.5 h-1.5 rounded-full flex-shrink-0 bg-purple-400" />
          Alumni
        </a>
      </div>

      <div class="filter-header mt-5">Researchers</div>
      <a
        v-for="r in researcherList"
        :key="r.id"
        :href="withBase(`/researchers/${r.id}`)"
        class="flex items-center gap-2 py-[5px] mt-1 text-[12px] font-mono transition-colors duration-100"
        :class="currentPath.endsWith(r.id)
          ? 'bg-[color:var(--color-vscode-chrome-border)] text-[color:var(--color-vscode-chrome-fg)]'
          : 'text-[color:var(--color-vscode-chrome-fg-muted)] hover:text-[color:var(--color-vscode-chrome-fg)] hover:bg-[color:var(--color-vscode-chrome-border)]'"
      >
        <span class="w-1.5 h-1.5 rounded-full flex-shrink-0 bg-blue-400" />
        <span class="truncate">{{ r.name }}</span>
      </a>
    </nav>

    <!-- Publications filter panel -->
    <nav v-else-if="activeSidebarView === 'publications'" key="publications" class="flex-1 overflow-y-auto pb-4 px-4 pt-3 space-y-5" aria-label="Publication filters">
      <div>
        <div class="filter-header">Year</div>
        <div class="flex flex-wrap gap-1 mt-2">
          <button
            v-for="year in pubYears"
            :key="year"
            @click="toggleFilter('year', year)"
            class="filter-chip"
            :class="activeFilters.year === year ? 'chip-active' : 'chip-inactive'"
          >
            {{ year }}
          </button>
        </div>
      </div>
      <div>
        <div class="filter-header">Type</div>
        <div class="flex flex-wrap gap-1 mt-2">
          <button
            v-for="type in pubTypes"
            :key="type"
            @click="toggleFilter('type', type)"
            class="filter-chip"
            :class="activeFilters.type === type ? 'chip-active' : 'chip-inactive'"
          >
            {{ type }}
          </button>
        </div>
      </div>
      <div v-if="pubStreams.length > 0">
        <div class="filter-header">{{ t.publications.filterStream }}</div>
        <div class="flex flex-wrap gap-1 mt-2">
          <button
            v-for="stream in pubStreams"
            :key="stream.id"
            @click="toggleFilter('stream', stream.id)"
            class="filter-chip"
            :class="activeFilters.stream === stream.id ? 'chip-active' : 'chip-inactive'"
          >
            {{ lang === 'id' ? stream.nameId : stream.nameEn }}
          </button>
        </div>
      </div>
    </nav>

    <!-- Blog / News filter panel -->
    <nav v-else-if="activeSidebarView === 'blog'" key="blog" class="flex-1 overflow-y-auto pb-4 px-4 pt-3 space-y-5" aria-label="Blog filters">
      <div>
        <div class="filter-header">Category</div>
        <div class="flex flex-wrap gap-1 mt-2">
          <button
            v-for="cat in blogCategories"
            :key="cat"
            @click="toggleFilter('category', cat)"
            class="filter-chip"
            :class="activeFilters.category === cat ? 'chip-active' : 'chip-inactive'"
          >
            {{ cat }}
          </button>
        </div>
      </div>
      <div v-if="blogTags.length > 0">
        <div class="filter-header">{{ t.blog.tags }}</div>
        <div class="flex flex-wrap gap-1 mt-2">
          <button
            v-for="tag in blogTags"
            :key="tag"
            @click="toggleFilter('tag', tag)"
            class="filter-chip"
            :class="activeFilters.tag === tag ? 'chip-active' : 'chip-inactive'"
          >
            {{ tag }}
          </button>
        </div>
      </div>
    </nav>

    <!-- Events sidebar -->
    <nav v-else-if="activeSidebarView === 'events'" key="events" class="flex-1 overflow-y-auto pb-4 px-4 pt-3" aria-label="Events">
      <div class="filter-header">Events</div>
      <div class="mt-3 text-[11px] font-mono text-[color:var(--color-vscode-chrome-fg-muted)] space-y-2">
        <a :href="withBase('/events')" class="flex items-center gap-2 text-[color:var(--color-vscode-chrome-fg-muted)] hover:text-[color:var(--color-vscode-chrome-fg)] transition-colors py-1">
          <span class="w-1.5 h-1.5 rounded-full flex-shrink-0 bg-purple-400" />
          Upcoming Events
        </a>
        <a :href="withBase('/events')" class="flex items-center gap-2 text-[color:var(--color-vscode-chrome-fg-muted)] hover:text-[color:var(--color-vscode-chrome-fg)] transition-colors py-1">
          <span class="w-1.5 h-1.5 rounded-full flex-shrink-0 bg-[color:var(--color-vscode-chrome-fg-muted)]" />
          Past Events
        </a>
        <a :href="withBase('/schedule')" class="flex items-center gap-2 text-[color:var(--color-vscode-chrome-fg-muted)] hover:text-[color:var(--color-vscode-chrome-fg)] transition-colors py-1">
          <span class="w-1.5 h-1.5 rounded-full flex-shrink-0 bg-purple-400" />
          Lab Schedule
        </a>
      </div>
    </nav>

    <!-- Decks panel -->
    <nav v-else-if="activeSidebarView === 'decks'" key="decks" class="flex-1 overflow-y-auto pb-4 px-4 pt-3 space-y-5" aria-label="Decks filters">
      <div>
        <div class="filter-header">Member</div>
        <div class="flex flex-wrap gap-1 mt-2">
          <a
            v-for="m in deckMembers"
            :key="m.id"
            :href="withBase('/decks')"
            class="filter-chip chip-inactive"
          >{{ m.name }}</a>
        </div>
      </div>
      <div>
        <div class="filter-header">Type</div>
        <div class="flex flex-wrap gap-1 mt-2">
          <span
            v-for="t in deckTypes"
            :key="t"
            class="filter-chip chip-inactive"
          >{{ t }}</span>
        </div>
      </div>
    </nav>

    <!-- Achievements filter panel -->
    <nav v-else-if="activeSidebarView === 'achievements'" key="achievements" class="flex-1 overflow-y-auto pb-4 px-4 pt-3" aria-label="Achievement filters">
      <div class="filter-header">Type</div>
      <div class="flex flex-wrap gap-1 mt-2">
        <button
          v-for="type in achievementTypes"
          :key="type"
          @click="toggleAchievementFilter(type)"
          class="filter-chip"
          :class="activeAchievementType === type ? 'chip-active' : 'chip-inactive'"
        >
          {{ type }}
        </button>
      </div>
    </nav>

    </Transition>

    <!-- Quick links: pages without a tab, reachable from every sidebar view -->
    <nav
      class="flex flex-col flex-shrink-0 min-h-0 max-h-[55%] mt-auto"
      style="border-top: 1px solid var(--color-vscode-chrome-border);"
      :aria-label="t.panel.quickLinks"
    >
      <button
        type="button"
        class="flex items-center gap-1.5 px-3 py-1.5 select-none flex-shrink-0 text-[11px] font-mono uppercase tracking-wider text-[color:var(--color-vscode-chrome-fg)]"
        :aria-expanded="quickLinksOpen"
        @click="toggleQuickLinks"
      >
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" class="flex-shrink-0 transition-transform" :class="quickLinksOpen ? '' : '-rotate-90'">
          <path d="M2 3l3 3 3-3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <span class="whitespace-nowrap">{{ t.panel.quickLinks }}</span>
      </button>
      <ul v-show="quickLinksOpen" class="overflow-y-auto pb-2">
        <li v-for="link in quickLinks" :key="link.href">
          <a
            :href="withBase(link.href)"
            class="block truncate py-[3px] pl-7 pr-3 text-[12px] font-mono text-[color:var(--color-vscode-chrome-fg-muted)] hover:text-[color:var(--color-vscode-chrome-fg)] hover:bg-[color:var(--color-vscode-chrome-border)] aria-[current=page]:text-[color:var(--color-vscode-chrome-fg)] aria-[current=page]:bg-[color:var(--color-vscode-chrome-border)]"
            :aria-current="currentPath === link.href ? 'page' : undefined"
          >{{ link.label }}</a>
        </li>
      </ul>
    </nav>

    <!-- Resize handle: flush with the inner right edge. Desktop only:
         a fixed-max-width overlay drawer isn't a resizable surface on
         mobile the way the in-flow split panel is on desktop. -->
    <div
      v-if="sidebarOpen && !isMobile"
      class="sidebar-resize-handle"
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize sidebar"
      :aria-valuenow="sidebarWidth"
      aria-valuemin="180"
      aria-valuemax="480"
      tabindex="0"
      @pointerdown="onResizePointerDown"
      @keydown="onResizeKeydown"
    />
  </aside>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useVSCodeLayout } from '../../composables/useVSCodeLayout'
import { useI18n } from '../../composables/useI18n'
import { withBase, stripBase } from '../../lib/paths'
import { useDragResize } from '../../composables/useDragResize'

const props = defineProps<{ initialPath?: string }>()

const {
  sidebarOpen, currentPage, routePath, layoutInitialized,
  activeSidebarView, activeFilters, sidebarWidth, isMobile,
  restoreRouteState,
  setSidebarWidth, persistSidebarWidth,
} = useVSCodeLayout(props.initialPath)

const { t, lang } = useI18n()

const {
  dragging: isResizing,
  onPointerDown: onResizePointerDown,
  onKeydown: onResizeKeydown,
} = useDragResize(() => sidebarWidth.value, {
  axis: 'x',
  min: 180,
  max: () => 480,
  onChange: setSidebarWidth,
  onCommit: persistSidebarWidth,
})

function closeMobileSidebar() {
  sidebarOpen.value = false
}

interface FileItem {
  id: string
  name: string
  ext: string
  type: 'file' | 'folder'
  pageId: string
  indent: number
  href: string
}

// The same pages as the tabs (TabBar.vue); everything else is a quick link.
const fileTree: FileItem[] = [
  { id: 'index',    name: 'index.html',       ext: 'html', type: 'file',   pageId: 'home',         indent: 1, href: '/' },
  { id: 'src',      name: 'src/',             ext: '',     type: 'folder', pageId: '',             indent: 1, href: '' },
  { id: 'about',    name: 'about.md',         ext: 'md',   type: 'file',   pageId: 'about',        indent: 2, href: '/about' },
  { id: 'research', name: 'research.svg',     ext: 'svg',  type: 'file',   pageId: 'research',     indent: 2, href: '/research' },
  { id: 'projects', name: 'projects.json',    ext: 'json', type: 'file',   pageId: 'projects',     indent: 2, href: '/projects' },
  { id: 'pubs',     name: 'publications.bib', ext: 'bib',  type: 'file',   pageId: 'publications', indent: 2, href: '/publications' },
  { id: 'members',  name: 'members.md',       ext: 'md',   type: 'file',   pageId: 'members',      indent: 2, href: '/members' },
  { id: 'blog',     name: 'blog.md',          ext: 'md',   type: 'file',   pageId: 'blog',         indent: 2, href: '/blog' },
]

const quickLinks = computed(() => [
  { href: '/books', label: t.value.nav.books },
  { href: '/showcase', label: t.value.nav.showcase },
  { href: '/events', label: t.value.nav.events },
  { href: '/schedule', label: t.value.nav.schedule },
  { href: '/join', label: t.value.nav.join },
  { href: '/achievements', label: t.value.achievements.label },
  { href: '/impact', label: t.value.nav.impact },
  { href: '/learning-paths', label: t.value.learningPaths.label },
  { href: '/tools', label: t.value.nav.tools },
  { href: '/resources', label: t.value.nav.resources },
  { href: '/faq', label: t.value.nav.faq },
  { href: '/contact', label: t.value.nav.contact },
])

const quickLinksOpen = ref(true)

function toggleQuickLinks() {
  quickLinksOpen.value = !quickLinksOpen.value
  localStorage.setItem('se-lab-quick-links', String(quickLinksOpen.value))
}

// Panel data (lazily fetched)
const researcherList = ref<{ id: string; name: string }[]>([])
const pubYears = ref<number[]>([])
const pubTypes = ref<string[]>([])
const pubStreams = ref<{ id: string; nameEn: string; nameId: string }[]>([])
const blogCategories = ref<string[]>([])
const blogTagsByLang = ref<{ en: string[]; id: string[] }>({ en: [], id: [] })
const blogTags = computed(() => blogTagsByLang.value[lang.value] ?? blogTagsByLang.value.en ?? [])
const deckMembers = ref<{ id: string; name: string }[]>([])
const deckTypes = ref<string[]>([])
const achievementTypes = ref(['Grant', 'Award', 'Certification', 'Milestone'])
const activeAchievementType = ref<string | null>(null)
// Empty until mounted: another island may set routePath first, and hydration
// does not repaint a mismatched attribute.
const mounted = ref(false)
const currentPath = computed(() =>
  mounted.value ? stripBase(routePath.value.split('?')[0] ?? '').replace(/(.)\/$/, '$1') : '',
)

function isActive(item: FileItem): boolean {
  return currentPage.value === item.pageId
}

function dotColor(ext: string): string {
  const map: Record<string, string> = {
    html: 'bg-orange-400',
    md:   'bg-blue-400',
    json: 'bg-yellow-400',
    svg:  'bg-pink-400',
    bib:  'bg-green-400',
    ics:  'bg-purple-400',
    astro: 'bg-orange-500',
  }
  return map[ext] ?? 'bg-[color:var(--color-vscode-chrome-fg-muted)]'
}

function toggleFilter(key: 'year' | 'type' | 'category' | 'tag' | 'stream', value: number | string) {
  if (activeFilters[key] === value) (activeFilters as Record<string, unknown>)[key] = null
  else (activeFilters as Record<string, unknown>)[key] = value
}

function toggleAchievementFilter(type: string) {
  if (activeAchievementType.value === type) activeAchievementType.value = null
  else activeAchievementType.value = type
}

// The filter lists are an enhancement: a failed fetch leaves them empty
// instead of throwing.
async function loadFilterData(page: string) {
  const getJson = async (path: string) => {
    const res = await fetch(withBase(path))
    if (!res.ok) throw new Error(`${path}: ${res.status}`)
    return res.json()
  }
  try {
    if (page === 'members' && !researcherList.value.length) {
      researcherList.value = await getJson('/api/researchers.json')
    } else if (page === 'publications' && !pubYears.value.length) {
      const meta = await getJson('/api/publications-meta.json')
      pubYears.value = meta.years
      pubTypes.value = meta.types
      pubStreams.value = meta.streams ?? []
    } else if (page === 'blog' && !blogCategories.value.length) {
      const meta = await getJson('/api/posts-meta.json')
      blogCategories.value = meta.categories
      blogTagsByLang.value = meta.tags || { en: [], id: [] }
    } else if (page === 'decks' && !deckMembers.value.length) {
      const meta = await getJson('/api/decks-meta.json')
      deckMembers.value = meta.members
      deckTypes.value = meta.types
    }
  } catch (err) {
    console.warn('Sidebar: could not load filter data', err)
  }
}

onMounted(() => {
  mounted.value = true
  restoreRouteState()
  quickLinksOpen.value = localStorage.getItem('se-lab-quick-links') !== 'false'
  watch(currentPage, loadFilterData, { immediate: true })
})
</script>

<style scoped>
.panel-enter-active,
.panel-leave-active {
  transition: opacity 0.12s ease;
}
.panel-enter-from,
.panel-leave-to {
  opacity: 0;
}

.sidebar-resize-handle {
  /* Flush with the inner edge (not overflowing outside it): the aside
     clips overflow, which would silently eat pointer events on any
     sliver positioned outside its own bounds. */
  position: absolute;
  top: 0;
  right: 0;
  width: 4px;
  height: 100%;
  cursor: col-resize;
  z-index: 25;
  touch-action: none;
}
.sidebar-resize-handle:hover,
.sidebar-resize-handle:focus-visible {
  background: var(--color-accent);
  opacity: 0.5;
  outline: none;
}

.filter-header {
  font-size: 10px;
  font-family: monospace;
  text-transform: uppercase;
  letter-spacing: 0.15em;
  color: var(--color-vscode-chrome-fg-muted);
}

.filter-chip {
  font-size: 11px;
  font-family: monospace;
  padding: 2px 8px;
  border-radius: 3px;
  transition: background 0.1s, color 0.1s;
  cursor: pointer;
}

.chip-active {
  background: var(--color-accent);
  color: var(--color-accent-950);
  font-weight: 600;
}

.chip-inactive {
  background: var(--color-vscode-chrome-border);
  color: var(--color-vscode-chrome-fg-muted);
}

.chip-inactive:hover {
  background: var(--color-vscode-chrome-border);
  color: var(--color-vscode-chrome-fg);
}
</style>
