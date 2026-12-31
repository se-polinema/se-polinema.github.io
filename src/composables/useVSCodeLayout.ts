import { ref, reactive } from 'vue'
import { navigate } from 'astro:transitions/client'
import { withBase, stripBase } from '../lib/paths'

type PanelTab = 'contact' | 'output' | 'newsletter'
type SidebarView = 'explorer' | 'blog' | 'events' | 'github' | 'publications' | 'decks' | 'achievements' | 'members'

const sidebarOpen = ref(false)
// Current URL path and query, empty until the first island mounts. The chrome
// persists across client-side navigation, so it reacts to this instead of
// reading window.location once.
const routePath = ref('')
const currentPage = ref('home')
const panelOpen = ref(false)
// Drives the breadcrumb bar's "Ln N" indicator, mirroring the editor
// gutter's line numbering (LINE_HEIGHT = 22px, VSCodeLayout.astro) so the
// displayed line stays aligned with what's actually at the top of the
// viewport as the user scrolls. Seeded to 1 for SSR/first-paint parity.
const cursorLine = ref(1)
const activePanelTab = ref<PanelTab>('contact')
const activeSidebarView = ref<SidebarView>('explorer')
const layoutInitialized = ref(false)
const SIDEBAR_MIN_WIDTH = 180
const SIDEBAR_MAX_WIDTH = 480
const SIDEBAR_DEFAULT_WIDTH = 256
const PANEL_MIN_HEIGHT = 80
const PANEL_MAX_HEIGHT_HARD = 480
const PANEL_DEFAULT_HEIGHT = 180
const sidebarWidth = ref(SIDEBAR_DEFAULT_WIDTH)
const panelHeight = ref(PANEL_DEFAULT_HEIGHT)
// Below 1024px the sidebar is an overlay drawer. Seeded false for
// SSR/first-paint parity (same discipline as sidebarOpen/panelOpen below);
// corrected post-hydration in restorePanelState() and kept in sync via a
// resize listener registered there.
const isMobile = ref(false)
const activeFilters = reactive<{
  category: string | null
  year: number | null
  type: string | null
  tag: string | null
  stream: string | null
}>({ category: null, year: null, type: null, tag: null, stream: null })

// Below this width the sidebar and bottom panel start closed. Sidebar.vue's
// server-rendered width class uses the same breakpoint.
const WIDE_SCREEN = 1440

let panelStateRestored = false

// Pure path → {page, view} resolver, shared by the server-side initialPath
// seed (useVSCodeLayout below) and the client-side restoreRouteState().
// Keeping this pure (no reads of `window`/reactive state) lets it run
// identically during Astro SSR and in the browser.
export function resolveRoute(pathname: string): { page: string; view: SidebarView } {
  if (pathname.startsWith('/events')) return { page: 'events', view: 'events' }
  if (pathname.startsWith('/blog')) return { page: 'blog', view: 'blog' }
  if (pathname.startsWith('/publications')) return { page: 'publications', view: 'publications' }
  if (pathname.startsWith('/researchers')) return { page: 'members', view: 'members' }
  if (pathname.startsWith('/projects')) return { page: 'projects', view: 'explorer' }
  if (pathname.startsWith('/showcase')) return { page: 'showcase', view: 'explorer' }
  if (pathname.startsWith('/books')) return { page: 'books', view: 'explorer' }
  if (pathname.startsWith('/decks')) return { page: 'decks', view: 'decks' }
  if (pathname.startsWith('/achievements')) return { page: 'achievements', view: 'achievements' }
  if (pathname.startsWith('/impact')) return { page: 'impact', view: 'explorer' }
  if (pathname.startsWith('/schedule')) return { page: 'schedule', view: 'events' }
  if (pathname.startsWith('/learning-paths')) return { page: 'learning-paths', view: 'explorer' }
  if (pathname.startsWith('/tools')) return { page: 'tools', view: 'explorer' }
  if (pathname.startsWith('/alumni')) return { page: 'members', view: 'members' }
  if (pathname.startsWith('/members') || pathname.startsWith('/profile')) return { page: 'members', view: 'members' }
  if (pathname.startsWith('/research')) return { page: 'research', view: 'explorer' }
  if (pathname.startsWith('/about')) return { page: 'about', view: 'explorer' }
  if (pathname.startsWith('/contact')) return { page: 'contact', view: 'explorer' }
  if (pathname.startsWith('/faq')) return { page: 'faq', view: 'explorer' }
  if (pathname.startsWith('/glossary')) return { page: 'glossary', view: 'explorer' }
  if (pathname.startsWith('/join')) return { page: 'join', view: 'explorer' }
  if (pathname.startsWith('/login')) return { page: 'login', view: 'explorer' }
  if (pathname.startsWith('/newsletter')) return { page: 'newsletter', view: 'explorer' }
  if (pathname.startsWith('/partners')) return { page: 'partners', view: 'explorer' }
  if (pathname.startsWith('/privacy')) return { page: 'privacy', view: 'explorer' }
  if (pathname.startsWith('/register')) return { page: 'register', view: 'explorer' }
  if (pathname.startsWith('/resources')) return { page: 'resources', view: 'explorer' }
  if (pathname.startsWith('/admin')) return { page: 'admin', view: 'explorer' }
  if (pathname.startsWith('/checkin')) return { page: 'checkin', view: 'explorer' }
  return { page: 'home', view: 'explorer' }
}

function clampSidebarWidth(px: number): number {
  return Math.min(Math.max(px, SIDEBAR_MIN_WIDTH), SIDEBAR_MAX_WIDTH)
}

// Caps the panel at half the viewport height on desktop (tighter, 40%, on
// mobile, since a short phone screen can't afford as much), never more than the
// hard 480px ceiling, so a drag (or a persisted desktop value loaded on a
// narrow phone) can't swallow the screen. Falls back to the hard ceiling
// during SSR, where `window` doesn't exist.
function panelMaxHeight(): number {
  if (typeof window === 'undefined') return PANEL_MAX_HEIGHT_HARD
  const viewportFraction = isMobile.value ? 0.4 : 0.5
  return Math.min(window.innerHeight * viewportFraction, PANEL_MAX_HEIGHT_HARD)
}

function clampPanelHeight(px: number): number {
  return Math.min(Math.max(px, PANEL_MIN_HEIGHT), panelMaxHeight())
}

// Resolves window.location into the route state shared by the chrome.
function syncRoute() {
  routePath.value = window.location.pathname + window.location.search
  const resolved = resolveRoute(stripBase(window.location.pathname))
  currentPage.value = resolved.page
  activeSidebarView.value = resolved.view
}

// Must match VSCodeLayout.astro's gutter line height, so the breadcrumb's
// "Ln N" is the line at the top of the editor.
const GUTTER_LINE_HEIGHT = 22

if (typeof document !== 'undefined') {
  // Capture on document: #editor is replaced on every client-side navigation.
  document.addEventListener('scroll', (event) => {
    const el = event.target as HTMLElement
    if (el.id !== 'editor') return
    cursorLine.value = Math.floor(el.scrollTop / GUTTER_LINE_HEIGHT) + 1
  }, { capture: true, passive: true })

  document.addEventListener('astro:after-swap', () => {
    syncRoute()
    cursorLine.value = 1
    Object.assign(activeFilters, { category: null, year: null, type: null, tag: null, stream: null })
    if (isMobile.value) sidebarOpen.value = false
  })
}

export function useVSCodeLayout(initialPath?: string) {
  // Seeds currentPage/activeSidebarView from a server-known path (passed as
  // Astro.url.pathname down through an `initialPath` prop). Runs
  // unconditionally (including during SSR, where `window` doesn't exist)
  // so the very first render, server and client alike, already reflects
  // the real route, instead of the 'home'/'explorer' defaults. Because
  // every island on a page passes the same initialPath, this stays
  // consistent across the shared singleton regardless of mount order.
  // Skipped once the client knows the route: an island that hydrates late
  // still holds the path of the page it was first rendered on.
  if (initialPath && !routePath.value) {
    const resolved = resolveRoute(stripBase(initialPath))
    currentPage.value = resolved.page
    activeSidebarView.value = resolved.view
  }

  // sidebarOpen/layoutInitialized/panelOpen's width-based defaults are
  // deliberately NOT set here in useVSCodeLayout() itself (they used to be,
  // synchronously, on first call: that desynced the very first client
  // render, including the hydration pass itself, from SSR's false/false
  // defaults, producing real "check-only" Vue hydration mismatches on
  // Sidebar's width class, BottomPanel's height style, and StatusBar's
  // panel-toggle title/class). Deferred to restorePanelState() below
  // instead, same post-hydration timing discipline as panelOpen's
  // localStorage restore already used.

  // Restores persisted panel/sidebar state. Must be called post-hydration
  // (e.g. from a component's onMounted) so the initial client render matches
  // the server render before we mutate reactive state from window.innerWidth
  // or localStorage.
  function updateIsMobile() {
    isMobile.value = window.innerWidth < 1024
  }

  function restorePanelState() {
    if (typeof window === 'undefined' || panelStateRestored) return
    panelStateRestored = true

    updateIsMobile()
    window.addEventListener('resize', updateIsMobile)

    const wide = window.innerWidth >= WIDE_SCREEN
    sidebarOpen.value = wide
    layoutInitialized.value = true

    // Closed unless a wide screen's visitor left it open.
    panelOpen.value = wide && localStorage.getItem('se-lab-panel-open') === 'true'

    const savedPanelTab = localStorage.getItem('se-lab-panel-tab')
    if (savedPanelTab) {
      const validTabs = ['contact', 'output', 'newsletter']
      if (validTabs.includes(savedPanelTab)) {
        activePanelTab.value = savedPanelTab as PanelTab
      }
    }

    const savedSidebarWidth = Number(localStorage.getItem('se-lab-sidebar-width'))
    if (!Number.isNaN(savedSidebarWidth) && savedSidebarWidth > 0) {
      sidebarWidth.value = clampSidebarWidth(savedSidebarWidth)
    }

    const savedPanelHeight = Number(localStorage.getItem('se-lab-panel-height'))
    if (!Number.isNaN(savedPanelHeight) && savedPanelHeight > 0) {
      panelHeight.value = clampPanelHeight(savedPanelHeight)
    }
  }

  // Call post-hydration (from onMounted) so the first client render matches
  // the server's. Safe to call from every island.
  function restoreRouteState() {
    if (typeof window !== 'undefined') syncRoute()
  }

  function toggleSidebar() {
    sidebarOpen.value = !sidebarOpen.value
  }

  function togglePanel() {
    panelOpen.value = !panelOpen.value
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('se-lab-panel-open', String(panelOpen.value))
    }
  }

  function openPanel(tab: PanelTab) {
    activePanelTab.value = tab
    panelOpen.value = true
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('se-lab-panel-tab', tab)
      localStorage.setItem('se-lab-panel-open', 'true')
    }
  }

  // Map views that belong to a dedicated page so setView can navigate when needed.
  const viewNav: Partial<Record<SidebarView, { href: string; page: string }>> = {
    blog:         { href: '/blog',         page: 'blog'         },
    events:       { href: '/events',       page: 'events'       },
    publications: { href: '/publications', page: 'publications' },
    decks:        { href: '/decks',        page: 'decks'        },
    achievements: { href: '/achievements', page: 'achievements' },
    members:      { href: '/members',      page: 'members'      },
  }

  // Activity Bar icons open routed sections. Explorer, or an icon for the
  // current page, only opens or closes the sidebar.
  function setView(view: SidebarView) {
    const nav = viewNav[view]
    if (nav && currentPage.value !== nav.page) {
      if (!isMobile.value) sidebarOpen.value = true
      navigate(withBase(nav.href))
      return
    }
    // Clicking the already-active icon while the sidebar is open toggles
    // it closed, matching VS Code's own Activity Bar behavior: a second
    // click on the same icon (or any icon while closed) reopens it via
    // the fallthrough below.
    if (activeSidebarView.value === view && sidebarOpen.value) {
      sidebarOpen.value = false
      return
    }
    activeSidebarView.value = view
    sidebarOpen.value = true
  }

  // Live-updates during a drag (see useDragResize) without touching
  // localStorage on every pointermove; persistSidebarWidth()/
  // persistPanelHeight() write the final value once the drag ends.
  function setSidebarWidth(px: number) {
    sidebarWidth.value = clampSidebarWidth(px)
  }

  function persistSidebarWidth() {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem('se-lab-sidebar-width', String(sidebarWidth.value))
  }

  function setPanelHeight(px: number) {
    panelHeight.value = clampPanelHeight(px)
  }

  function persistPanelHeight() {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem('se-lab-panel-height', String(panelHeight.value))
  }

  return {
    sidebarOpen,
    routePath,
    currentPage,
    layoutInitialized,
    panelOpen,
    activePanelTab,
    activeSidebarView,
    activeFilters,
    cursorLine,
    sidebarWidth,
    panelHeight,
    isMobile,
    toggleSidebar,
    togglePanel,
    openPanel,
    restorePanelState,
    restoreRouteState,
    setView,
    setSidebarWidth,
    persistSidebarWidth,
    setPanelHeight,
    persistPanelHeight,
    panelMaxHeight,
  }
}
