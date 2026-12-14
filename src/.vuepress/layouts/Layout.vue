<script setup lang="ts">
import { computed } from "vue";
import { Layout } from "vuepress-theme-hope/client";
import { usePageFrontmatter, useRoute } from "vuepress/client";
import { useAiAssistant } from "../composables/useAiAssistant";

const frontmatter = usePageFrontmatter();
const route = useRoute();
const { openDrawer } = useAiAssistant();

const showTocAiButton = computed(
  () =>
    !frontmatter.value.home &&
    frontmatter.value.sidebar !== false &&
    route.path !== "/ai.html" &&
    route.path !== "/ai/"
);
</script>

<template>
  <Layout>
    <template #sidebarTop v-if="!frontmatter.home && frontmatter.sidebar !== false">
      <div class="sidebar-top-box">
        <a href="https://t.me/tgnav0bot" target="_blank" rel="noopener noreferrer">
          <img class="sidebar-top-img" src="https://cdn.jsdelivr.net/gh/tgwiki/images/ads.jpg" alt="广告位招商" />
        </a>
      </div>
    </template>
    <!-- 通过 contentBefore 插槽在 Markdown 内容前添加内容-->
    <template #contentBefore>
      <!-- <div>内容</div> -->
    </template>
    <template v-if="showTocAiButton" #tocAfter>
      <div class="tgwiki-ai-toc-cta">
        <button
          type="button"
          class="tgwiki-ai-toc-btn"
          @click="openDrawer"
        >
          <svg
            class="tgwiki-ai-toc-icon"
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
          <span>针对本页提问</span>
        </button>
      </div>
    </template>
  </Layout>
</template>

<style scoped>
.sidebar-top-box {
  padding: 0.2rem 0.25rem 0.2rem 0.25rem;
  text-align: center;
}

.sidebar-top-img {
  width: 100%;
  height: auto;
  border-radius: 6px;
  display: block;
}

.tgwiki-ai-toc-cta {
  display: none;
}

@media (min-width: 1440px) {
  .tgwiki-ai-toc-cta {
    display: block;
    margin: 0.85rem 0.5rem 0;
    padding: 0.75rem 0 0;
    border-top: 1px solid var(--vp-c-divider);
  }

  .tgwiki-ai-toc-cta .tgwiki-ai-toc-btn {
    box-sizing: border-box;
    width: 100%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    padding: 0.48rem 0.65rem;
    border: 1px solid var(--vp-c-divider);
    border-radius: 8px;
    background-color: var(--vp-c-bg-alt);
    color: var(--vp-c-text-mute);
    font-family: inherit;
    font-size: 0.8rem;
    font-weight: 500;
    line-height: 1.3;
    white-space: nowrap;
    cursor: pointer;
    transition: border-color 0.18s ease, background-color 0.18s ease, color 0.18s ease;
  }

  .tgwiki-ai-toc-cta .tgwiki-ai-toc-btn:hover {
    border-color: var(--vp-c-accent);
    background-color: var(--vp-c-accent-soft);
    color: var(--vp-c-accent);
  }

  .tgwiki-ai-toc-cta .tgwiki-ai-toc-icon {
    width: 14px;
    height: 14px;
    flex-shrink: 0;
  }
}
</style>
