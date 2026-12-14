<script setup lang="ts">
import { computed, onMounted, onUnmounted, watch } from "vue";
import { ClientOnly, usePageData, useRoute } from "vuepress/client";
import AiAssistant from "./aiAssistant.vue";
import { useAiAssistant } from "../composables/useAiAssistant";

const route = useRoute();
const pageData = usePageData();

const {
  isDrawerOpen,
  hasDrawerEverOpened,
  showContextFullDialog,
  hydrateAiState,
  fetchAiConfig,
  openDrawer,
  closeDrawer,
} = useAiAssistant();

const isAiPage = computed(
  () => route.path === "/ai.html" || route.path === "/ai/"
);

const isHomePage = computed(
  () => route.path === "/" || route.path === "/index.html"
);

const isHiddenRoute = computed(() => isAiPage.value || isHomePage.value);

const currentPage = computed(() => {
  if (isHiddenRoute.value) return null;
  const title = (pageData.value?.title || "").trim();
  if (!title) return null;
  return {
    routePath: route.path,
    title,
  };
});

const DOCKED_CLASS = "tgwiki-ai-docked";
const showFab = computed(() => !isHiddenRoute.value && !isDrawerOpen.value);
const showDrawerPanel = computed(
  () => !isHiddenRoute.value && isDrawerOpen.value
);
const shouldMountDrawerAssistant = computed(
  () => hasDrawerEverOpened.value && !isHiddenRoute.value
);
const isDockedDocPage = computed(
  () => Boolean(currentPage.value) && showDrawerPanel.value
);

const syncDockedClass = (active: boolean) => {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle(DOCKED_CLASS, active);
};

watch(
  isDockedDocPage,
  (active) => {
    syncDockedClass(active);
  },
  { immediate: true }
);

const handleDrawerNavigate = () => {
  if (typeof window !== "undefined" && window.innerWidth < 1280) {
    closeDrawer();
  }
};

const handleKeydown = (event: KeyboardEvent) => {
  if (
    event.key === "Escape" &&
    showDrawerPanel.value &&
    !showContextFullDialog.value
  ) {
    closeDrawer();
  }
};

onMounted(() => {
  hydrateAiState();
  syncDockedClass(isDockedDocPage.value);
  if (isDrawerOpen.value && !isHiddenRoute.value) {
    void fetchAiConfig();
  }
  document.addEventListener("keydown", handleKeydown);
});

onUnmounted(() => {
  syncDockedClass(false);
  document.removeEventListener("keydown", handleKeydown);
});
</script>

<template>
  <ClientOnly>
    <Teleport to="body">
      <div class="tgwiki-ai-sidepanel">
        <button
          v-if="showFab"
          type="button"
          class="tgwiki-ai-fab"
          aria-label="打开 TGwikiAI 侧边助手"
          title="向 TGwikiAI 提问"
          @click="openDrawer"
        >
          <svg
            class="tgwiki-ai-fab-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M12 8V4H8" />
            <rect width="16" height="12" x="4" y="8" rx="2" />
            <path d="M2 14h2" />
            <path d="M20 14h2" />
            <path d="M15 13v2" />
            <path d="M9 13v2" />
          </svg>
        </button>

        <Transition name="tgwiki-ai-fade">
          <div
            v-if="showDrawerPanel"
            class="tgwiki-ai-drawer-backdrop"
            aria-hidden="true"
            @click="closeDrawer"
          />
        </Transition>

        <aside
          v-if="shouldMountDrawerAssistant"
          v-show="showDrawerPanel"
          class="tgwiki-ai-drawer"
          role="dialog"
          aria-label="TGwikiAI 侧边问答助手"
        >
          <AiAssistant
            mode="drawer"
            :current-page="currentPage"
            @close="closeDrawer"
            @navigate="handleDrawerNavigate"
          />
        </aside>
      </div>
    </Teleport>
  </ClientOnly>
</template>

<style scoped>
.tgwiki-ai-sidepanel {
  font-family: var(--vp-font);
}

/* 悬浮按钮：与右下角回到顶部按钮（外环 52px，inset-inline-end: 1rem - 2px，<= 959px 等比缩放 0.8）保持尺寸与中心对齐 */
.tgwiki-ai-sidepanel .tgwiki-ai-fab {
  box-sizing: border-box;
  position: fixed;
  inset-inline-end: calc(1rem - 2px);
  bottom: calc(4rem + 52px + 12px + env(safe-area-inset-bottom, 0px));
  z-index: 100;
  width: 52px;
  height: 52px;
  padding: 0;
  border: 1px solid var(--vp-c-divider);
  border-radius: 50%;
  background-color: var(--vp-c-bg);
  color: var(--vp-c-accent);
  box-shadow: 2px 2px 10px 4px var(--vp-c-shadow);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  -webkit-transition: background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease, -webkit-transform 0.2s ease;
  transition: background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease, transform 0.2s ease;
}

.tgwiki-ai-sidepanel .tgwiki-ai-fab:hover {
  border-color: var(--vp-c-accent);
  background-color: var(--vp-c-accent-bg);
  color: var(--vp-c-accent-text);
  -webkit-transform: translateY(-2px);
  transform: translateY(-2px);
}

.tgwiki-ai-sidepanel .tgwiki-ai-fab:focus-visible {
  outline: 2px solid var(--vp-c-accent);
  outline-offset: 2px;
}

.tgwiki-ai-sidepanel .tgwiki-ai-fab-icon {
  width: 24px;
  height: 24px;
}

/* 窄屏与移动端遮罩层（桌面宽屏 >= 1280px 隐藏遮罩，不阻挡阅读和切换侧边栏） */
.tgwiki-ai-sidepanel .tgwiki-ai-drawer-backdrop {
  position: fixed;
  inset: 0;
  z-index: 300;
  background-color: rgb(0 0 0 / 28%);
}

@media (min-width: 1280px) {
  .tgwiki-ai-sidepanel .tgwiki-ai-drawer-backdrop {
    display: none;
  }
}

/* 右侧覆盖式抽屉 */
.tgwiki-ai-sidepanel .tgwiki-ai-drawer {
  position: fixed;
  top: 0;
  inset-inline-end: 0;
  bottom: 0;
  z-index: 310;
  width: 420px;
  max-width: calc(100vw - 2rem);
  height: 100vh;
  height: 100dvh;
  background-color: var(--vp-c-bg);
  border-inline-start: 1px solid var(--vp-c-divider);
  box-shadow: -6px 0 24px var(--vp-c-shadow);
  display: flex;
  flex-direction: column;
  min-height: 0;
  box-sizing: border-box;
}

@media (min-width: 1280px) {
  .tgwiki-ai-sidepanel .tgwiki-ai-drawer {
    top: var(--navbar-height, 3.75rem);
    height: calc(100vh - var(--navbar-height, 3.75rem));
    height: calc(100dvh - var(--navbar-height, 3.75rem));
  }
}

@media (min-width: 1440px) {
  .tgwiki-ai-sidepanel .tgwiki-ai-drawer {
    width: var(--tgwiki-ai-dock-width, 420px);
    box-shadow: -2px 0 12px var(--vp-c-shadow);
  }
}

@media (max-width: 959px) {
  .tgwiki-ai-sidepanel .tgwiki-ai-fab {
    bottom: calc(4rem + 52px + env(safe-area-inset-bottom, 0px));
    -webkit-transform: scale(0.8);
    transform: scale(0.8);
    -webkit-transform-origin: 100% 100%;
    transform-origin: 100% 100%;
  }

  .tgwiki-ai-sidepanel .tgwiki-ai-fab:hover {
    -webkit-transform: scale(0.8) translateY(-2px);
    transform: scale(0.8) translateY(-2px);
  }
}

@media (max-width: 719px) {
  .tgwiki-ai-sidepanel .tgwiki-ai-drawer {
    width: 100vw;
    max-width: 100vw;
    border-inline-start: none;
    padding-bottom: env(safe-area-inset-bottom, 0px);
  }
}

@media print {
  .tgwiki-ai-sidepanel {
    display: none !important;
  }
}

.tgwiki-ai-fade-enter-active,
.tgwiki-ai-fade-leave-active {
  transition: opacity 0.2s ease;
}

.tgwiki-ai-fade-enter-from,
.tgwiki-ai-fade-leave-to {
  opacity: 0;
}
</style>

<style>
/* 宽屏（>= 1440px）普通文档页展开侧边 AI 时采用推挤布局，避免遮挡正文 */
@media (min-width: 1440px) {
  html.tgwiki-ai-docked {
    --tgwiki-ai-dock-width: 400px;
  }

  html.tgwiki-ai-docked #app {
    --sidebar-space: var(--sidebar-width);
  }

  html.tgwiki-ai-docked .theme-container:not(.no-sidebar):not(.sidebar-collapsed) .vp-page {
    padding-inline-start: var(--sidebar-width);
    padding-inline-end: var(--tgwiki-ai-dock-width, 400px);
  }

  html.tgwiki-ai-docked .theme-container.no-sidebar .vp-page,
  html.tgwiki-ai-docked .theme-container.sidebar-collapsed .vp-page {
    padding-inline-end: var(--tgwiki-ai-dock-width, 400px);
  }

  html.tgwiki-ai-docked .theme-container:not(.no-sidebar):not(.sidebar-collapsed) .vp-footer-wrapper {
    padding-inline: calc(var(--sidebar-width) + 2rem) calc(var(--tgwiki-ai-dock-width, 400px) + 2rem);
    transition: padding var(--vp-t-transform);
  }

  html.tgwiki-ai-docked .theme-container.no-sidebar .vp-footer-wrapper,
  html.tgwiki-ai-docked .theme-container.sidebar-collapsed .vp-footer-wrapper {
    padding-inline-end: calc(var(--tgwiki-ai-dock-width, 400px) + 2rem);
    transition: padding var(--vp-t-transform);
  }

  html.tgwiki-ai-docked .vp-back-to-top-button {
    inset-inline-end: calc(var(--tgwiki-ai-dock-width, 400px) + 1rem);
    transition: inset-inline-end var(--vp-t-transform);
  }
}

@media (min-width: 1680px) {
  html.tgwiki-ai-docked {
    --tgwiki-ai-dock-width: 420px;
  }
}

@media (min-width: 1440px) and (max-width: 1839px) {
  html.tgwiki-ai-docked #toc {
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
  }
}

@media (min-width: 1840px) {
  html.tgwiki-ai-docked #toc {
    max-width: 12.5rem;
  }

  html.tgwiki-ai-docked .tgwiki-ai-toc-cta {
    display: none;
  }

  html.tgwiki-ai-docked .theme-container:not(.no-sidebar):not(.sidebar-collapsed).has-toc .vp-page {
    padding-inline-end: calc(var(--tgwiki-ai-dock-width, 420px) + 14.5rem);
  }

  html.tgwiki-ai-docked .theme-container.no-sidebar.has-toc .vp-page,
  html.tgwiki-ai-docked .theme-container.sidebar-collapsed.has-toc .vp-page {
    padding-inline-end: calc(var(--tgwiki-ai-dock-width, 420px) + 14.5rem);
  }
}
</style>
