import { ref, reactive } from 'vue'
import { withBase, stripBase } from '../lib/paths'

type SidebarView = 'explorer' | 'blog' | 'events' | 'github' | 'publications' | 'decks' | 'achievements' | 'members'

const sidebarOpen = ref(false)
const activeSection = ref('hero')
const currentPage = ref('home')
const panelOpen = ref(false)
// Drives the breadcrumb bar's "Ln N" indicator, mirroring the editor
// gutter's line numbering (LINE_HEIGHT = 22px, VSCodeLayout.astro) so the
// displayed line stays aligned with what's actually at the top of the
// viewport as the user scrolls. Seeded to 1 for SSR/first-paint parity.
const cursorLine = ref(1)
const activePanelTab = ref<'contact' | 'output' | 'quickLinks' | 'newsletter'>('contact')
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
// Mirrors the same `lg` (1024px) breakpoint the width-based sidebarOpen/
// panelOpen defaults already use elsewhere in this file. Seeded false for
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

let observerInit = false
let homePanelsInit = false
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

export function useVSCodeLayout(initialPath?: string) {
  // Seeds currentPage/activeSidebarView from a server-known path (passed as
  // Astro.url.pathname down through an `initialPath` prop). Runs
  // unconditionally (including during SSR, where `window` doesn't exist)
  // so the very first render, server and client alike, already reflects
  // the real route, instead of the 'home'/'explorer' defaults. Because
  // every island on a page passes the same initialPath, this stays
  // consistent across the shared singleton regardless of mount order.
  if (initialPath) {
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

    sidebarOpen.value = !isMobile.value
    layoutInitialized.value = true

    const savedPanelOpen = localStorage.getItem('se-lab-panel-open')
    if (savedPanelOpen !== null) {
      panelOpen.value = savedPanelOpen === 'true'
    } else {
      // First visit: keep the panel closed so it does not take a fifth of
      // the screen from the content.
      panelOpen.value = false
    }

    const savedPanelTab = localStorage.getItem('se-lab-panel-tab')
    if (savedPanelTab) {
      const validTabs = ['contact', 'output', 'quickLinks', 'newsletter']
      if (validTabs.includes(savedPanelTab)) {
        activePanelTab.value = savedPanelTab as 'contact' | 'output' | 'quickLinks' | 'newsletter'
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

  // Resolves the current route into `currentPage`/`activeSidebarView`. Must
  // be called post-hydration (e.g. from a component's onMounted) for the
  // same reason as restorePanelState() above: mutating these during
  // setup() desyncs the first client render from the SSR-rendered defaults
  // ('home' / 'explorer') and can strand active-state UI (file tree,
  // activity bar icon, tab bar) on the SSR default.
  //
  // Deliberately NOT guarded behind a "restore once ever" flag like
  // restorePanelState(): unlike the one-time localStorage restore, route
  // state should always reflect window.location.pathname, so this always
  // recomputes from scratch. Safe and cheap to call from multiple islands
  // on every mount: they'll all independently arrive at the same value.
  function restoreRouteState() {
    if (typeof window === 'undefined') return

    const resolved = resolveRoute(stripBase(window.location.pathname))
    currentPage.value = resolved.page
    activeSidebarView.value = resolved.view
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

  function openPanel(tab: 'contact' | 'output' | 'quickLinks' | 'newsletter') {
    activePanelTab.value = tab
    panelOpen.value = true
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('se-lab-panel-tab', tab)
      localStorage.setItem('se-lab-panel-open', 'true')
    }
  }

  // Map views that belong to a dedicated page so setView can navigate when needed.
  const viewNav: Partial<Record<SidebarView, { href: string; page: string }>> = {
    explorer:     { href: '/',             page: 'home'         },
    blog:         { href: '/blog',         page: 'blog'         },
    events:       { href: '/events',       page: 'events'       },
    publications: { href: '/publications', page: 'publications' },
    decks:        { href: '/decks',        page: 'decks'        },
    achievements: { href: '/achievements', page: 'achievements' },
    members:      { href: '/members',      page: 'members'      },
  }

  // Activity Bar icons are direct navigation controls for routed sections.
  // If already on the target page, focus the matching sidebar view.
  function setView(view: SidebarView) {
    const nav = viewNav[view]
    if (nav && currentPage.value !== nav.page) {
      window.location.href = withBase(nav.href)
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

  // Matches VSCodeLayout.astro's editor-gutter line generation exactly, so
  // the breadcrumb bar's "Ln N" tracks whatever line number is actually at
  // the top of the visible editor viewport.
  const GUTTER_LINE_HEIGHT = 22

  function initObserver(root: HTMLElement) {
    if (observerInit) return
    observerInit = true

    function updateCursor() {
      cursorLine.value = Math.floor(root.scrollTop / GUTTER_LINE_HEIGHT) + 1
    }

    root.addEventListener('scroll', updateCursor, { passive: true })
    updateCursor()
  }

  // Shows one home panel and hides the rest. Returns false when the current
  // page has no such panel, so callers can navigate to the full page instead.
  function openSection(id: string, { push = true }: { push?: boolean } = {}): boolean {
    const panels = Array.from(document.querySelectorAll<HTMLElement>('[data-home-panel]'))
    if (!panels.some((p) => p.dataset.homePanel === id)) return false

    for (const panel of panels) {
      panel.toggleAttribute('data-inactive', panel.dataset.homePanel !== id)
    }
    activeSection.value = id

    const editor = document.getElementById('editor')
    if (editor) editor.scrollTop = 0

    const hash = id === 'hero' ? '' : `#${id}`
    if (push && window.location.hash !== hash) {
      history.pushState(null, '', hash || window.location.pathname + window.location.search)
    }

    // No page load happens here, so close the mobile drawer explicitly.
    if (isMobile.value) {
      sidebarOpen.value = false
    }
    return true
  }

  // Applies the URL hash to the home panels and follows Back/Forward. Call
  // post-hydration only, like restoreRouteState().
  function initHomePanels() {
    // The chrome islands sit above the panels in the HTML and can mount before
    // the parser has reached them.
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initHomePanels, { once: true })
      return
    }
    if (homePanelsInit || !document.querySelector('[data-home-panel]')) return
    homePanelsInit = true

    function applyHash() {
      const id = window.location.hash.slice(1)
      if (!openSection(id, { push: false })) openSection('hero', { push: false })
    }

    window.addEventListener('popstate', applyHash)
    window.addEventListener('hashchange', applyHash)
    applyHash()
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
    activeSection,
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
    initObserver,
    openSection,
    initHomePanels,
    setSidebarWidth,
    persistSidebarWidth,
    setPanelHeight,
    persistPanelHeight,
    panelMaxHeight,
  }
}
