<script setup lang="ts">
import { onMounted, onUnmounted } from "vue";
import { Layout } from "vuepress-theme-hope/client";
import AiAssistant from "../components/aiAssistant.vue";

const LAYOUT_CLASS = "ai-layout-active";

onMounted(() => {
  document.documentElement.classList.add(LAYOUT_CLASS);
});

onUnmounted(() => {
  document.documentElement.classList.remove(LAYOUT_CLASS);
});
</script>

<template>
  <Layout>
    <template #default>
      <main id="main-content" class="vp-page ai-assistant-page">
        <div class="ai-assistant-wrapper">
          <AiAssistant />
        </div>
      </main>
    </template>

    <template #footer>
      <!-- 保持空插槽以隐藏默认页脚 -->
    </template>
  </Layout>
</template>

<style>
/* 锁定整页视口高度，交由内部聊天区域滚动（仅在 AI 页面布局生效） */
html.ai-layout-active,
html.ai-layout-active body,
html.ai-layout-active #app,
html.ai-layout-active .theme-container {
  height: 100vh;
  height: 100dvh;
  min-height: 0;
  overflow: hidden;
}

html.ai-layout-active .vp-footer,
html.ai-layout-active .vp-footer-wrapper,
html.ai-layout-active .footer-wrapper {
  display: none;
}

/* 复用 .vp-page 的导航栏与侧边栏避让规则，仅覆盖为全高 Flex 容器 */
html.ai-layout-active .theme-container .ai-assistant-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  height: 100dvh;
  min-height: 0;
  padding-bottom: 0;
  box-sizing: border-box;
  overflow: hidden;
}

/* 放宽桌面端 AI 对话容器宽度，避免大屏下内容区域过窄 */
@media (min-width: 1440px) {
  html.ai-layout-active .theme-container:not(.no-sidebar):not(.sidebar-collapsed) .ai-assistant-page {
    padding-inline-end: 2rem;
  }
}

html.ai-layout-active .ai-assistant-wrapper {
  width: 100%;
  max-width: 1040px;
  flex: 1;
  min-height: 0;
  margin: 0 auto;
  padding: 1rem 1.5rem;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
}

@media (max-width: 959px) {
  html.ai-layout-active .ai-assistant-wrapper {
    padding: 1rem 1.5rem;
  }
}

@media (max-width: 719px) {
  html.ai-layout-active .ai-assistant-wrapper {
    max-width: none;
    padding: 0 0 env(safe-area-inset-bottom, 0px) 0;
  }
}
</style>
