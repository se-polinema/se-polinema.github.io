<template>
  <!-- Tab strip: the same core tabs on every page, plus one for a page opened
       outside them, like a file in an editor. -->
  <div
    class="flex flex-shrink-0 overflow-hidden"
    style="height: 35px; background: var(--color-vscode-tabbar)"
  >
    <nav ref="strip" class="flex w-full items-end overflow-x-auto" aria-label="Main">
      <a
        v-for="tab in tabs"
        :key="tab.href"
        :href="withBase(tab.href)"
        class="flex items-center gap-2 px-4 py-2 text-[12px] font-mono flex-shrink-0 border-t-2 transition-colors duration-150 whitespace-nowrap h-full"
        :class="
          isActiveTab(tab)
            ? 'bg-white dark:bg-gray-900 text-primary dark:text-blue-300 border-t-accent'
            : 'bg-transparent text-[color:var(--color-vscode-chrome-fg-muted)] hover:text-[color:var(--color-vscode-chrome-fg)] hover:bg-[color:var(--color-vscode-chrome-border)] border-transparent'
        "
        :aria-current="isActiveTab(tab) ? 'page' : undefined"
      >
        <span class="w-1.5 h-1.5 rounded-full flex-shrink-0" :class="dotColor(tab.ext)" />
        {{ tab.label }}
      </a>

      <template v-if="openTab">
        <span
          class="flex items-center gap-2 pl-4 pr-1 text-[12px] font-mono flex-shrink-0 max-w-[260px] border-t-2 border-t-accent whitespace-nowrap h-full bg-white dark:bg-gray-900 text-primary dark:text-blue-300"
          aria-current="page"
        >
          <span class="w-1.5 h-1.5 rounded-full flex-shrink-0" :class="dotColor(openTab.ext)" />
          <span class="truncate min-w-0">{{ openTab.label }}</span>
        </span>
        <!-- "Closing" goes up to the list page, or home. -->
        <a
          :href="withBase(closeHref)"
          class="flex items-center justify-center w-6 h-full flex-shrink-0 text-[13px] leading-none text-[color:var(--color-vscode-chrome-fg-muted)] hover:text-[color:var(--color-vscode-chrome-fg)] transition-colors bg-white dark:bg-gray-900"
          :title="`Close ${openTab.label}`"
          :aria-label="`Close ${openTab.label}`"
        >×</a>
      </template>
    </nav>
  </div>

  <!-- Breadcrumb bar -->
  <div
    class="flex items-center justify-between px-4 flex-shrink-0 select-none overflow-hidden"
    style="
      height: 26px;
      background: var(--color-vscode-tabbar-breadcrumb);
      border-bottom: 1px solid var(--color-vscode-chrome-border);
    "
  >
    <Transition name="breadcrumb" mode="out-in">
      <div
        :key="currentBreadcrumb.path.join('/')"
        class="flex items-center gap-0.5 text-[11px] font-mono min-w-0 whitespace-nowrap"
      >
        <span
          v-for="(part, i) in currentBreadcrumb.path"
          :key="i"
          class="flex items-center gap-0.5 min-w-0"
        >
          <span v-if="i > 0" class="text-[color:var(--color-vscode-chrome-fg-muted)] mx-1 flex-shrink-0">›</span>
          <a
            v-if="isDetailPage && i === currentBreadcrumb.path.length - 2 && parentHref"
            :href="withBase(parentHref)"
            class="text-[color:var(--color-vscode-chrome-fg-muted)] hover:text-[color:var(--color-vscode-chrome-fg)] transition-colors truncate max-w-[200px] inline-block"
          >
            {{ part }}
          </a>
          <span
            v-else
            class="truncate max-w-[260px] inline-block align-bottom"
            :class="
              i === currentBreadcrumb.path.length - 1
                ? 'text-[color:var(--color-vscode-chrome-fg)]'
                : 'text-[color:var(--color-vscode-chrome-fg-muted)]'
            "
          >
            {{ part }}
          </span>
        </span>
      </div>
    </Transition>
    <div class="flex items-center gap-4 text-[11px] font-mono text-[color:var(--color-vscode-chrome-fg-muted)] flex-shrink-0">
      <span>Ln {{ cursorLine }}, Col 1</span>
      <span>{{ currentBreadcrumb.lang }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from "vue";
import { useVSCodeLayout } from "../../composables/useVSCodeLayout";
import { withBase, stripBase } from "../../lib/paths";

const props = defineProps<{ initialPath?: string }>();

const { currentPage, routePath, cursorLine, restoreRouteState } =
  useVSCodeLayout(props.initialPath);

// Seeded from the server-known path, so the server and first client render
// agree; routePath takes over once mounted.
const path = computed(() => stripBase(routePath.value.split("?")[0] || props.initialPath || "/"));
const segments = computed(() => path.value.split("/").filter(Boolean));
const isDetailPage = computed(() => segments.value.length > 1);
const slug = computed(() => (isDetailPage.value ? (segments.value.at(-1) ?? "") : ""));

const tabs = [
  { label: "index.html", ext: "html", pageId: "home", href: "/" },
  { label: "about.md", ext: "md", pageId: "about", href: "/about" },
  { label: "research.svg", ext: "svg", pageId: "research", href: "/research" },
  { label: "projects.json", ext: "json", pageId: "projects", href: "/projects" },
  { label: "publications.bib", ext: "bib", pageId: "publications", href: "/publications" },
  { label: "members.md", ext: "md", pageId: "members", href: "/members" },
  { label: "blog.md", ext: "md", pageId: "blog", href: "/blog" },
];

const innerPageTabMap: Record<string, { label: string; ext: string; href: string }> = {
  about:        { label: "about.md",         ext: "md",   href: "/about" },
  events:       { label: "upcoming.ics",     ext: "ics",  href: "/events" },
  achievements: { label: "achievements.json", ext: "json", href: "/achievements" },
  schedule:     { label: "schedule.ics",     ext: "ics",  href: "/schedule" },
  blog:         { label: "blog.md",          ext: "md",   href: "/blog" },
  publications: { label: "publications.bib", ext: "bib",  href: "/publications" },
  projects:     { label: "projects.json",    ext: "json", href: "/projects" },
  showcase:     { label: "showcase.json",    ext: "json", href: "/showcase" },
  books:        { label: "books.md",         ext: "md",   href: "/books" },
  decks:        { label: "decks.md",         ext: "md",   href: "/decks" },
  'learning-paths': { label: "learning-paths.astro", ext: "astro", href: "/learning-paths" },
  tools:        { label: "tools.json",         ext: "json", href: "/tools" },
  members:      { label: "members.md",         ext: "md"  , href: "/members" },
  research:     { label: "research.svg",       ext: "svg" , href: "/research" },
  contact:      { label: "contact.astro",      ext: "astro", href: "/contact" },
  impact:       { label: "impact.json",       ext: "json", href: "/impact" },
  faq:          { label: "faq.md",             ext: "md",   href: "/faq" },
  glossary:     { label: "glossary.json",      ext: "json", href: "/glossary" },
  join:         { label: "join.astro",         ext: "astro", href: "/join" },
  login:        { label: "login.astro",        ext: "astro", href: "/login" },
  newsletter:   { label: "newsletter.astro",   ext: "astro", href: "/newsletter" },
  partners:     { label: "partners.json",      ext: "json", href: "/partners" },
  privacy:      { label: "privacy.md",         ext: "md",   href: "/privacy" },
  register:     { label: "register.astro",     ext: "astro", href: "/register" },
  resources:    { label: "resources.json",     ext: "json", href: "/resources" },
  admin:        { label: "admin.astro",        ext: "astro", href: "/admin" },
  checkin:      { label: "checkin.astro",      ext: "astro", href: "/checkin" },
};

const pageParentHrefMap: Record<string, string> = {
  events:       "/events",
  blog:         "/blog",
  publications: "/publications",
  projects:     "/projects",
  showcase:     "/showcase",
  books:        "/books",
  decks:        "/decks",
  members:      "/members",
};

function isActiveTab(tab: (typeof tabs)[0]): boolean {
  return !isDetailPage.value && currentPage.value === tab.pageId;
}

const openTab = computed(() => {
  const base = innerPageTabMap[currentPage.value];
  if (!base || tabs.some(isActiveTab)) return null;
  if (!isDetailPage.value) return base;
  return { ...base, label: `${slug.value}.${base.ext}` };
});

const parentHref = computed(() => pageParentHrefMap[currentPage.value] ?? "");

const closeHref = computed(() => (isDetailPage.value && parentHref.value) || "/");

const pageBreadcrumbMap: Record<string, { path: string[]; lang: string }> = {
  about:        { path: ["se-lab", "src", "about.md"],                     lang: "Markdown" },
  events:       { path: ["se-lab", "src", "events", "upcoming.ics"],       lang: "Calendar" },
  achievements: { path: ["se-lab", "src", "achievements", "index.json"],   lang: "JSON" },
  schedule:     { path: ["se-lab", "src", "events", "schedule.ics"],       lang: "Calendar" },
  blog:         { path: ["se-lab", "src", "blog.md"],                     lang: "Markdown" },
  publications: { path: ["se-lab", "src", "publications.bib"],            lang: "BibTeX" },
  projects:     { path: ["se-lab", "src", "projects.json"],               lang: "JSON" },
  showcase:     { path: ["se-lab", "src", "showcase", "index.json"],       lang: "JSON" },
  books:        { path: ["se-lab", "src", "books", "index.md"],            lang: "Markdown" },
  decks:        { path: ["se-lab", "src", "decks", "index.md"],            lang: "Markdown" },
  'learning-paths': { path: ["se-lab", "src", "learning-paths.astro"],     lang: "Astro" },
  tools:        { path: ["se-lab", "src", "tools", "index.json"],           lang: "JSON" },
  members:      { path: ["se-lab", "src", "members.md"],                  lang: "Markdown" },
  research:     { path: ["se-lab", "src", "research.svg"],                lang: "SVG" },
  contact:      { path: ["se-lab", "src", "contact.astro"],                lang: "Astro" },
  impact:       { path: ["se-lab", "src", "impact.json"],                 lang: "JSON" },
  faq:          { path: ["se-lab", "src", "faq.md"],                       lang: "Markdown" },
  glossary:     { path: ["se-lab", "src", "glossary.json"],                lang: "JSON" },
  join:         { path: ["se-lab", "src", "join.astro"],                   lang: "Astro" },
  login:        { path: ["se-lab", "src", "login.astro"],                  lang: "Astro" },
  newsletter:   { path: ["se-lab", "src", "newsletter.astro"],             lang: "Astro" },
  partners:     { path: ["se-lab", "src", "partners.json"],                lang: "JSON" },
  privacy:      { path: ["se-lab", "src", "privacy.md"],                   lang: "Markdown" },
  register:     { path: ["se-lab", "src", "register.astro"],               lang: "Astro" },
  resources:    { path: ["se-lab", "src", "resources.json"],               lang: "JSON" },
  admin:        { path: ["se-lab", "src", "admin.astro"],                  lang: "Astro" },
  checkin:      { path: ["se-lab", "src", "checkin.astro"],                lang: "Astro" },
};

const currentBreadcrumb = computed(() => {
  const base = pageBreadcrumbMap[currentPage.value] ?? { path: ["se-lab", "index.html"], lang: "HTML" };
  if (!isDetailPage.value) return base;
  const ext = innerPageTabMap[currentPage.value]?.ext ?? "md";
  return { path: [...base.path.slice(0, -1), `${slug.value}.${ext}`], lang: base.lang };
});

function dotColor(ext: string): string {
  const map: Record<string, string> = {
    html: "bg-orange-400",
    md: "bg-blue-400",
    json: "bg-yellow-400",
    svg: "bg-pink-400",
    bib: "bg-green-400",
    ics: "bg-purple-400",
    astro: "bg-orange-500",
  };
  return map[ext] ?? "bg-[color:var(--color-vscode-chrome-fg-muted)]";
}

// The strip scrolls sideways on narrow screens; keep the open tab visible.
const strip = ref<HTMLElement | null>(null);

async function showActiveTab() {
  await nextTick();
  strip.value
    ?.querySelector('[aria-current="page"]')
    ?.scrollIntoView({ block: "nearest", inline: "nearest" });
}

watch(path, showActiveTab);

onMounted(() => {
  restoreRouteState();
  showActiveTab();
});
</script>

<style scoped>
.breadcrumb-enter-active,
.breadcrumb-leave-active {
  transition: opacity 0.1s ease;
}
.breadcrumb-enter-from,
.breadcrumb-leave-to {
  opacity: 0;
}
</style>
