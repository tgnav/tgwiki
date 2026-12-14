<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { RouteLink, useRouter, useRoutes } from "vuepress/client";
import { formatMessage, type ReferenceItem } from "../composables/aiMarkdown";
import {
  GENERAL_PROMPT_GROUPS,
  PAGE_PROMPT_TEMPLATES,
  useAiAssistant,
  type PageContextPayload,
} from "../composables/useAiAssistant";

interface TurnstileApi {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      theme?: "auto" | "light" | "dark";
      size?: "normal" | "compact" | "flexible";
      callback?: (token: string) => void;
      "expired-callback"?: () => void;
      "error-callback"?: () => void;
    }
  ) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId?: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const props = withDefaults(
  defineProps<{
    mode?: "page" | "drawer";
    currentPage?: PageContextPayload | null;
  }>(),
  {
    mode: "page",
    currentPage: null,
  }
);

const emit = defineEmits<{
  close: [];
  navigate: [path: string];
}>();

const TURNSTILE_SITE_KEY = "0x4AAAAAAGuf6LuzhJT8_o8T";
const TURNSTILE_SCRIPT_URL =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

const router = useRouter();
const routes = useRoutes();

const {
  question,
  conversation,
  isLoading,
  isBusy,
  attachCurrentPage,
  maxQuestionLength,
  maxTurns,
  turnstileToken,
  turnstileError,
  isTurnstileCollapsed,
  showContextFullDialog,
  userTurnCount,
  isContextFull,
  needsTurnstile,
  currentThinkingText,
  hydrateAiState,
  fetchAiConfig,
  saveConversation,
  closeDrawer,
  clearConversation,
  confirmResetConversation,
  dismissContextFullDialog,
  stopGeneration,
  submitQuestion,
  setTurnstileResetHandler,
  clearTurnstileResetHandler,
  startThinkingTimer,
} = useAiAssistant();

const conversationAreaRef = ref<HTMLElement | null>(null);
const selectedCitation = ref<{ msgIndex: number; id: number } | null>(null);
const hoveredCitation = ref<{ msgIndex: number; id: number } | null>(null);
const activeCitationCard = ref<{
  msgIndex: number;
  refItem: ReferenceItem;
  top: number;
  left: number;
  placement: "top" | "bottom";
} | null>(null);
let cardCloseTimer: number | null = null;

const turnstileContainerRef = ref<HTMLElement | null>(null);
let turnstileWidgetId: string | null = null;
let turnstileCollapseTimer: number | null = null;

const promptGroupIndex = ref(0);
const hasPagePrompts = computed(
  () =>
    props.mode === "drawer" &&
    Boolean(props.currentPage) &&
    attachCurrentPage.value
);

const totalPromptGroups = computed(() =>
  hasPagePrompts.value
    ? GENERAL_PROMPT_GROUPS.length + 1
    : GENERAL_PROMPT_GROUPS.length
);

const currentPrompts = computed(() => {
  const idx = promptGroupIndex.value % totalPromptGroups.value;
  if (hasPagePrompts.value) {
    return idx === 0
      ? PAGE_PROMPT_TEMPLATES
      : GENERAL_PROMPT_GROUPS[idx - 1];
  }
  return GENERAL_PROMPT_GROUPS[idx];
});

watch(hasPagePrompts, () => {
  promptGroupIndex.value = 0;
});

const rotatePrompts = () => {
  promptGroupIndex.value =
    (promptGroupIndex.value + 1) % totalPromptGroups.value;
};

const handlePromptsWheel = (event: WheelEvent) => {
  const el = event.currentTarget as HTMLElement | null;
  if (!el || el.scrollWidth <= el.clientWidth) return;
  if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
    event.preventDefault();
    el.scrollLeft += event.deltaY;
  }
};

const scrollToBottom = async () => {
  await nextTick();
  const container = conversationAreaRef.value;
  if (container) {
    container.scrollTop = container.scrollHeight;
  }
};

const isTouchDevice = (): boolean =>
  typeof window !== "undefined" &&
  !window.matchMedia("(hover: hover) and (pointer: fine)").matches;

const cancelCardCloseTimer = () => {
  if (cardCloseTimer !== null) {
    window.clearTimeout(cardCloseTimer);
    cardCloseTimer = null;
  }
};

const positionCitationCard = (
  triggerEl: HTMLElement,
  msgIndex: number,
  refItem: ReferenceItem
) => {
  if (typeof window === "undefined") return;
  const rect = triggerEl.getBoundingClientRect();
  const cardWidth = Math.min(280, window.innerWidth - 24);
  const clampedLeft = Math.max(
    12,
    Math.min(rect.left, window.innerWidth - cardWidth - 12)
  );
  const showTop = rect.top >= 68;
  activeCitationCard.value = {
    msgIndex,
    refItem,
    left: clampedLeft,
    top: showTop ? rect.top - 8 : rect.bottom + 8,
    placement: showTop ? "top" : "bottom",
  };
};

const closeCitationCard = () => {
  cancelCardCloseTimer();
  activeCitationCard.value = null;
};

const clearSelectedCitation = () => {
  selectedCitation.value = null;
  closeCitationCard();
  if (typeof document !== "undefined") {
    document
      .querySelectorAll(".ai-assistant-container .citation-trigger.is-active")
      .forEach((el) => el.classList.remove("is-active"));
  }
};

const scheduleCardClose = () => {
  cancelCardCloseTimer();
  cardCloseTimer = window.setTimeout(() => {
    hoveredCitation.value = null;
    if (!selectedCitation.value) {
      activeCitationCard.value = null;
    }
  }, 120);
};

const handleClearConversation = () => {
  clearSelectedCitation();
  hoveredCitation.value = null;
  clearConversation();
};

const handleConfirmContextReset = () => {
  clearSelectedCitation();
  hoveredCitation.value = null;
  confirmResetConversation();
};

const handleRefLinkClick = (path: string) => {
  saveConversation();
  closeCitationCard();
  emit("navigate", path);
};

const openReferenceLink = (refItem: ReferenceItem) => {
  saveConversation();
  closeCitationCard();
  if (refItem.isInternal) {
    emit("navigate", refItem.path);
    void router.push(refItem.path);
  } else {
    window.open(refItem.path, "_blank", "noopener,noreferrer");
  }
};

const openFullPage = () => {
  saveConversation();
  closeCitationCard();
  closeDrawer();
  void router.push("/ai.html");
};

const handleSubmit = () => {
  if (isBusy.value) return;
  if (isContextFull.value) {
    showContextFullDialog.value = true;
    return;
  }
  void submitQuestion({
    routesMap: routes.value,
    pageContext: props.mode === "drawer" ? props.currentPage : null,
    onBeforeSubmit: () => {
      selectedCitation.value = null;
      closeCitationCard();
    },
    onScrollToBottom: scrollToBottom,
  });
};

const selectPrompt = (promptText: string) => {
  if (isBusy.value) return;
  if (isContextFull.value) {
    showContextFullDialog.value = true;
    return;
  }
  question.value = promptText;
  handleSubmit();
};

const cancelTurnstileCollapseTimer = () => {
  if (turnstileCollapseTimer !== null) {
    window.clearTimeout(turnstileCollapseTimer);
    turnstileCollapseTimer = null;
  }
};

const removeTurnstileWidget = () => {
  cancelTurnstileCollapseTimer();
  if (
    typeof window !== "undefined" &&
    window.turnstile &&
    turnstileWidgetId !== null
  ) {
    window.turnstile.remove(turnstileWidgetId);
    turnstileWidgetId = null;
  }
};

const resetTurnstile = () => {
  cancelTurnstileCollapseTimer();
  isTurnstileCollapsed.value = false;
  turnstileToken.value = "";
  if (
    typeof window !== "undefined" &&
    window.turnstile &&
    turnstileWidgetId !== null
  ) {
    window.turnstile.reset(turnstileWidgetId);
  }
};

const loadTurnstileScript = (): Promise<void> => {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.turnstile) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${TURNSTILE_SCRIPT_URL}"]`
    );
    if (existing) {
      if (window.turnstile) {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => reject(new Error("Turnstile load failed")),
        { once: true }
      );
      return;
    }

    const script = document.createElement("script");
    script.src = TURNSTILE_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Turnstile load failed"));
    document.head.appendChild(script);
  });
};

const initTurnstileWidget = async () => {
  try {
    await loadTurnstileScript();
    if (!needsTurnstile.value || !turnstileContainerRef.value || !window.turnstile) {
      return;
    }
    if (turnstileWidgetId !== null) return;
    turnstileWidgetId = window.turnstile.render(turnstileContainerRef.value, {
      sitekey: TURNSTILE_SITE_KEY,
      theme: "auto",
      size: "flexible",
      callback: (token: string) => {
        turnstileToken.value = token;
        turnstileError.value = "";
        cancelTurnstileCollapseTimer();
        turnstileCollapseTimer = window.setTimeout(() => {
          if (turnstileToken.value && !turnstileError.value) {
            isTurnstileCollapsed.value = true;
          }
        }, 800);
      },
      "expired-callback": () => {
        cancelTurnstileCollapseTimer();
        isTurnstileCollapsed.value = false;
        turnstileToken.value = "";
      },
      "error-callback": () => {
        cancelTurnstileCollapseTimer();
        isTurnstileCollapsed.value = false;
        turnstileToken.value = "";
        turnstileError.value = "人机验证加载异常，请刷新页面重试";
      },
    });
  } catch {
    turnstileError.value = "无法加载人机验证组件，请检查网络";
  }
};

watch(
  [needsTurnstile, turnstileContainerRef],
  ([needed, el]) => {
    if (needed && el) {
      void initTurnstileWidget();
    } else if (!needed) {
      removeTurnstileWidget();
    }
  },
  { flush: "post" }
);

const handleContentClick = async (event: MouseEvent, msgIndex: number) => {
  const target = event.target as HTMLElement | null;

  const copyBtn = target?.closest(".code-copy-btn") as HTMLButtonElement | null;
  if (copyBtn) {
    event.preventDefault();
    const wrapper = copyBtn.closest(".code-block-wrapper");
    const codeEl = wrapper?.querySelector("pre.code-block code");
    const codeText = codeEl?.textContent ?? "";
    if (!codeText) return;
    try {
      await navigator.clipboard.writeText(codeText);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = codeText;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    const labelEl = copyBtn.querySelector(".code-copy-label");
    if (labelEl) labelEl.textContent = "已复制";
    copyBtn.classList.add("is-copied");
    window.setTimeout(() => {
      if (labelEl) labelEl.textContent = "复制";
      copyBtn.classList.remove("is-copied");
    }, 1800);
    return;
  }

  const citationBtn = target?.closest(".citation-trigger") as HTMLElement | null;
  if (citationBtn) {
    event.preventDefault();
    event.stopPropagation();
    const id = Number(citationBtn.getAttribute("data-citation-id"));
    const msg = conversation.value[msgIndex];
    const refItem = msg?.references?.find((r) => r.id === id);
    if (refItem) {
      if (isTouchDevice()) {
        if (
          selectedCitation.value &&
          selectedCitation.value.msgIndex === msgIndex &&
          selectedCitation.value.id === refItem.id
        ) {
          clearSelectedCitation();
          openReferenceLink(refItem);
        } else {
          clearSelectedCitation();
          selectedCitation.value = { msgIndex, id: refItem.id };
          citationBtn.classList.add("is-active");
          positionCitationCard(citationBtn, msgIndex, refItem);
        }
      } else {
        openReferenceLink(refItem);
      }
    }
    return;
  }

  const anchor = target?.closest("a") as HTMLAnchorElement | null;
  if (!anchor) return;

  const internalPath = anchor.getAttribute("data-internal-path");
  if (internalPath) {
    event.preventDefault();
    clearSelectedCitation();
    saveConversation();
    emit("navigate", internalPath);
    void router.push(internalPath);
  }
};

const handleContentMouseOver = (event: MouseEvent, msgIndex: number) => {
  if (isTouchDevice()) return;
  const target = event.target as HTMLElement | null;
  const citationBtn = target?.closest(".citation-trigger") as HTMLElement | null;
  if (!citationBtn) return;
  const id = Number(citationBtn.getAttribute("data-citation-id"));
  if (!Number.isFinite(id)) return;
  const msg = conversation.value[msgIndex];
  const refItem = msg?.references?.find((r) => r.id === id);
  if (!refItem) return;
  cancelCardCloseTimer();
  hoveredCitation.value = { msgIndex, id };
  positionCitationCard(citationBtn, msgIndex, refItem);
};

const handleContentMouseOut = (event: MouseEvent) => {
  if (isTouchDevice()) return;
  const target = event.target as HTMLElement | null;
  if (target?.closest(".citation-trigger")) {
    scheduleCardClose();
  }
};

const handleDocumentClick = (event: MouseEvent) => {
  if (!selectedCitation.value && !activeCitationCard.value) return;
  const target = event.target as HTMLElement | null;
  if (
    target?.closest(".citation-trigger") ||
    target?.closest(".citation-popover")
  ) {
    return;
  }
  clearSelectedCitation();
};

const handleKeydown = (event: KeyboardEvent) => {
  if (event.key !== "Escape") return;
  if (showContextFullDialog.value) {
    dismissContextFullDialog();
    return;
  }
  if (selectedCitation.value || activeCitationCard.value) {
    clearSelectedCitation();
  }
};

const handleViewportChange = () => {
  if (activeCitationCard.value || selectedCitation.value) {
    clearSelectedCitation();
  }
};

const isReferenceHighlighted = (msgIndex: number, refId: number): boolean => {
  if (
    hoveredCitation.value &&
    hoveredCitation.value.msgIndex === msgIndex &&
    hoveredCitation.value.id === refId
  ) {
    return true;
  }
  if (
    selectedCitation.value &&
    selectedCitation.value.msgIndex === msgIndex &&
    selectedCitation.value.id === refId
  ) {
    return true;
  }
  return false;
};

onMounted(() => {
  hydrateAiState();
  void fetchAiConfig();
  setTurnstileResetHandler(resetTurnstile);
  startThinkingTimer();

  if (conversation.value.length > 1) {
    void scrollToBottom();
  }
  document.addEventListener("click", handleDocumentClick);
  document.addEventListener("keydown", handleKeydown);
  window.addEventListener("resize", handleViewportChange);
  conversationAreaRef.value?.addEventListener("scroll", handleViewportChange, {
    passive: true,
  });

  if (needsTurnstile.value && turnstileContainerRef.value) {
    void initTurnstileWidget();
  }
});

onUnmounted(() => {
  cancelCardCloseTimer();
  removeTurnstileWidget();
  clearTurnstileResetHandler(resetTurnstile);
  document.removeEventListener("click", handleDocumentClick);
  document.removeEventListener("keydown", handleKeydown);
  window.removeEventListener("resize", handleViewportChange);
  conversationAreaRef.value?.removeEventListener("scroll", handleViewportChange);
});
</script>

<template>
  <div
    class="ai-assistant-container"
    :class="{ 'is-drawer': mode === 'drawer' }"
  >
    <div class="assistant-header">
      <div class="header-icon" aria-hidden="true">
        <svg
          class="header-svg-icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M12 8V4H8" />
          <rect width="16" height="12" x="4" y="8" rx="2" />
          <path d="M2 14h2" />
          <path d="M20 14h2" />
          <path d="M15 13v2" />
          <path d="M9 13v2" />
        </svg>
      </div>
      <div class="header-info">
        <div class="assistant-title-row">
          <h1 v-if="mode === 'page'" class="assistant-title">
            TGwikiAI（测试版）
          </h1>
          <h2 v-else class="assistant-title">TGwikiAI</h2>
          <span v-if="userTurnCount > 0" class="header-turn-count">
            {{ userTurnCount }}/{{ maxTurns }} 轮
          </span>
        </div>
        <p v-if="mode === 'page'" class="assistant-subtitle">
          基于 TGwiki 文档内容训练的智能助手
        </p>
      </div>
      <div class="header-actions">
        <button
          type="button"
          class="header-clear-btn"
          :class="{ 'is-highlight': isContextFull }"
          :disabled="conversation.length <= 1 && !isBusy && !question.trim()"
          aria-label="新建对话"
          title="新建对话（清空当前上下文）"
          @click="handleClearConversation"
        >
          <svg
            class="header-clear-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
            <path d="M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z" />
          </svg>
          <span>新建对话</span>
        </button>
        <button
          v-if="mode === 'drawer'"
          type="button"
          class="header-icon-btn"
          aria-label="在全屏页面打开"
          title="在全屏页面打开"
          @click="openFullPage"
        >
          <svg
            class="header-action-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M15 3h6v6" />
            <path d="M10 14 21 3" />
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
          </svg>
        </button>
        <button
          v-if="mode === 'drawer'"
          type="button"
          class="header-icon-btn"
          aria-label="关闭侧边助手"
          title="关闭"
          @click="emit('close')"
        >
          <svg
            class="header-action-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        </button>
      </div>
    </div>

    <div
      v-if="mode === 'drawer' && currentPage"
      class="page-context-bar"
    >
      <div class="page-context-info">
        <svg
          class="page-context-icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
          <path d="M14 2v4a2 2 0 0 0 2 2h4" />
          <path d="M10 9H8" />
          <path d="M16 13H8" />
          <path d="M16 17H8" />
        </svg>
        <span class="page-context-title">当前文档：{{ currentPage.title }}</span>
      </div>
      <button
        type="button"
        class="page-context-toggle"
        :class="{ 'is-active': attachCurrentPage }"
        :aria-pressed="attachCurrentPage"
        @click="attachCurrentPage = !attachCurrentPage"
      >
        {{ attachCurrentPage ? "已关联本页" : "未关联本页" }}
      </button>
    </div>

    <div ref="conversationAreaRef" class="conversation-area">
      <div
        v-for="(msg, index) in conversation"
        :key="index"
        :class="[
          'message-wrapper',
          msg.role === 'user' ? 'user-wrapper' : 'assistant-wrapper',
        ]"
      >
        <div
          class="avatar"
          :class="msg.role === 'user' ? 'user-avatar' : 'assistant-avatar'"
          aria-hidden="true"
        >
          <svg
            v-if="msg.role === 'user'"
            class="avatar-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
          <svg
            v-else
            class="avatar-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M12 8V4H8" />
            <rect width="16" height="12" x="4" y="8" rx="2" />
            <path d="M2 14h2" />
            <path d="M20 14h2" />
            <path d="M15 13v2" />
            <path d="M9 13v2" />
          </svg>
        </div>

        <div class="message-bubble-container">
          <div
            class="message-bubble"
            :class="msg.role === 'user' ? 'user-bubble' : 'assistant-bubble'"
          >
            <div
              class="markdown-content"
              v-html="
                formatMessage(
                  msg.text,
                  index,
                  routes,
                  msg.references,
                  Boolean(msg.isStreaming)
                )
              "
              @click="handleContentClick($event, index)"
              @mouseover="handleContentMouseOver($event, index)"
              @mouseout="handleContentMouseOut"
            />

            <div
              v-if="msg.references && msg.references.length > 0"
              class="message-references"
            >
              <div class="references-title">
                <svg
                  class="references-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path
                    d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"
                  />
                </svg>
                <span>参考文档</span>
              </div>
              <div class="references-list">
                <template v-for="refItem in msg.references" :key="refItem.path">
                  <RouteLink
                    v-if="refItem.isInternal"
                    :to="refItem.path"
                    :class="[
                      'reference-link',
                      {
                        'is-highlighted': isReferenceHighlighted(
                          index,
                          refItem.id
                        ),
                      },
                    ]"
                    @click="handleRefLinkClick(refItem.path)"
                  >
                    <span class="reference-index">{{ refItem.id }}</span>
                    <span class="reference-link-text">
                      {{ refItem.title }}
                      <template v-if="refItem.section">
                        · {{ refItem.section }}
                      </template>
                    </span>
                    <svg
                      class="reference-arrow"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M7 17 17 7" />
                      <path d="M7 7h10v10" />
                    </svg>
                  </RouteLink>
                  <a
                    v-else
                    :href="refItem.path"
                    target="_blank"
                    rel="noopener noreferrer"
                    :class="[
                      'reference-link',
                      {
                        'is-highlighted': isReferenceHighlighted(
                          index,
                          refItem.id
                        ),
                      },
                    ]"
                    @click="saveConversation"
                  >
                    <span class="reference-index">{{ refItem.id }}</span>
                    <span class="reference-link-text">
                      {{ refItem.title }}
                      <template v-if="refItem.section">
                        · {{ refItem.section }}
                      </template>
                    </span>
                    <svg
                      class="reference-arrow"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M7 17 17 7" />
                      <path d="M7 7h10v10" />
                    </svg>
                  </a>
                </template>
              </div>
            </div>
          </div>

          <em
            v-if="msg.role === 'assistant' && msg.isAI && !msg.isStreaming"
            class="ai-disclaimer"
          >
            <svg
              class="info-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" />
              <path d="M12 16v-4" />
              <path d="M12 8h.01" />
            </svg>
            内容由 AI 生成，请仔细甄别
          </em>
        </div>
      </div>

      <div
        v-if="isLoading"
        class="message-wrapper assistant-wrapper loading-wrapper"
      >
        <div class="avatar assistant-avatar" aria-hidden="true">
          <svg
            class="avatar-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M12 8V4H8" />
            <rect width="16" height="12" x="4" y="8" rx="2" />
            <path d="M2 14h2" />
            <path d="M20 14h2" />
            <path d="M15 13v2" />
            <path d="M9 13v2" />
          </svg>
        </div>
        <div class="message-bubble-container loading-bubble-container">
          <div class="message-bubble assistant-bubble loading-bubble">
            <div class="thinking-header">
              <span class="thinking-orbit" aria-hidden="true">
                <span class="thinking-orbit-ring" />
              </span>
              <span class="thinking-label">{{ currentThinkingText }}</span>
            </div>
            <div class="thinking-skeleton" aria-hidden="true">
              <span class="skeleton-line skeleton-line-1" />
              <span class="skeleton-line skeleton-line-2" />
              <span class="skeleton-line skeleton-line-3" />
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="input-container">
      <div v-if="conversation.length <= 1 && !isBusy" class="suggested-prompts">
        <div class="prompts-header">
          <span class="prompts-title">试试问我</span>
          <button
            type="button"
            class="prompts-refresh-btn"
            @click="rotatePrompts"
          >
            <svg
              class="prompts-refresh-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
              <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
              <path d="M16 16h5v5" />
            </svg>
            <span>换一换</span>
          </button>
        </div>
        <div class="prompts-list" @wheel="handlePromptsWheel">
          <button
            v-for="item in currentPrompts"
            :key="item"
            type="button"
            class="prompt-chip"
            @click="selectPrompt(item)"
          >
            {{ item }}
          </button>
        </div>
      </div>

      <div class="input-wrapper">
        <input
          v-model="question"
          type="text"
          :maxlength="maxQuestionLength"
          :disabled="isBusy"
          :placeholder="
            isContextFull
              ? '上下文已满，发送以新建对话...'
              : '向 TGwikiAI 提问...'
          "
          @keyup.enter="handleSubmit"
        />
        <span
          v-if="question.length > 0"
          class="input-char-count"
          :class="{ 'is-limit': question.length >= maxQuestionLength }"
        >
          {{ question.length }}/{{ maxQuestionLength }}
        </span>
        <button
          v-if="isBusy"
          type="button"
          class="send-button is-stop"
          aria-label="停止生成"
          title="停止生成"
          @click="stopGeneration"
        >
          <svg
            class="stop-icon"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <rect x="6" y="6" width="12" height="12" rx="2" />
          </svg>
        </button>
        <button
          v-else
          type="button"
          class="send-button"
          :disabled="!isContextFull && !question.trim()"
          aria-label="发送"
          @click="handleSubmit"
        >
          <svg
            class="send-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <line x1="22" y1="2" x2="11" y2="13" />
            <polygon points="22 2 15 22 11 13 2 9 22 2" />
          </svg>
        </button>
      </div>

      <div
        v-if="needsTurnstile"
        class="turnstile-row"
        :class="{ 'is-collapsed': isTurnstileCollapsed && !turnstileError }"
      >
        <div ref="turnstileContainerRef" class="turnstile-widget" />
        <span v-if="turnstileError" class="turnstile-error">{{
          turnstileError
        }}</span>
      </div>

      <div class="input-footer">
        TGwikiAI 可能会犯错。回答仅供参考，请以文档为准。
      </div>
    </div>

    <div
      v-if="showContextFullDialog"
      class="context-full-overlay"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="tgwiki-ai-context-full-title"
      @click.self="dismissContextFullDialog"
    >
      <div class="context-full-modal">
        <div class="context-full-header">
          <svg
            class="context-full-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="10" />
            <path d="M12 8v4" />
            <path d="M12 16h.01" />
          </svg>
          <h3 id="tgwiki-ai-context-full-title" class="context-full-title">
            上下文已满，请新建对话
          </h3>
        </div>
        <p class="context-full-desc">
          当前对话已达到 {{ maxTurns }} 轮上限，点击“确定”将立即清空当前记录并开启新对话。
        </p>
        <div class="context-full-actions">
          <button
            type="button"
            class="context-full-btn context-full-cancel"
            @click="dismissContextFullDialog"
          >
            取消
          </button>
          <button
            type="button"
            class="context-full-btn context-full-confirm"
            @click="handleConfirmContextReset"
          >
            确定
          </button>
        </div>
      </div>
    </div>

    <button
      v-if="activeCitationCard"
      type="button"
      class="citation-popover"
      :class="`is-${activeCitationCard.placement}`"
      :style="{
        top: `${activeCitationCard.top}px`,
        left: `${activeCitationCard.left}px`,
      }"
      @mouseenter="cancelCardCloseTimer"
      @mouseleave="scheduleCardClose"
      @click="openReferenceLink(activeCitationCard.refItem)"
    >
      <span class="citation-popover-index">{{
        activeCitationCard.refItem.id
      }}</span>
      <span class="citation-popover-text">
        {{ activeCitationCard.refItem.title
        }}<template v-if="activeCitationCard.refItem.section">
          · {{ activeCitationCard.refItem.section }}</template
        >
      </span>
      <svg
        class="citation-popover-arrow"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M7 17 17 7" />
        <path d="M7 7h10v10" />
      </svg>
    </button>
  </div>
</template>

<style scoped>
.ai-assistant-container,
.ai-assistant-container * {
  box-sizing: border-box;
}

.ai-assistant-container {
  position: relative;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  padding: 1rem 1.25rem;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background-color: var(--vp-c-bg);
  box-shadow: 0 2px 12px var(--vp-c-shadow);
  color: var(--vp-c-text);
  font-family: var(--vp-font);
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  transition: background-color 0.25s ease, border-color 0.25s ease;
}

.ai-assistant-container.is-drawer {
  border: none;
  border-radius: 0;
  box-shadow: none;
  padding: 0.875rem 1rem;
  gap: 0.625rem;
}

/* 头部样式 */
.ai-assistant-container .assistant-header {
  display: flex;
  align-items: center;
  gap: 0.875rem;
  padding-bottom: 0.875rem;
  border-bottom: 1px solid var(--vp-c-divider);
  flex-shrink: 0;
}

.ai-assistant-container.is-drawer .assistant-header {
  gap: 0.65rem;
  padding-bottom: 0.65rem;
}

.ai-assistant-container .header-icon {
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  border: 1px solid var(--vp-c-divider);
  background-color: var(--vp-c-bg-alt);
  color: var(--vp-c-accent);
}

.ai-assistant-container.is-drawer .header-icon {
  width: 36px;
  height: 36px;
  border-radius: 8px;
}

.ai-assistant-container .header-svg-icon {
  width: 24px;
  height: 24px;
}

.ai-assistant-container.is-drawer .header-svg-icon {
  width: 20px;
  height: 20px;
}

.ai-assistant-container .header-info {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  min-width: 0;
  flex: 1;
}

.ai-assistant-container .assistant-title-row {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
  min-width: 0;
}

.ai-assistant-container .assistant-title {
  margin: 0;
  font-size: 1.2rem;
  font-weight: 600;
  line-height: 1.3;
  color: var(--vp-c-text);
  text-align: left;
  border-bottom: none;
}

.ai-assistant-container.is-drawer .assistant-title {
  font-size: 1.05rem;
}

.ai-assistant-container .header-turn-count {
  font-size: 0.75rem;
  color: var(--vp-c-text-subtle);
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
}

.ai-assistant-container .assistant-subtitle {
  margin: 0;
  font-size: 0.825rem;
  color: var(--vp-c-text-mute);
}

.ai-assistant-container .header-actions {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  flex-shrink: 0;
}

.ai-assistant-container .header-clear-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.3rem 0.6rem;
  border-radius: 6px;
  border: 1px solid var(--vp-c-divider);
  background-color: var(--vp-c-bg-alt);
  color: var(--vp-c-text-mute);
  font-family: inherit;
  font-size: 0.78rem;
  line-height: 1.25;
  white-space: nowrap;
  cursor: pointer;
  flex-shrink: 0;
  transition: color 0.18s ease, border-color 0.18s ease,
    background-color 0.18s ease, opacity 0.18s ease;
}

.ai-assistant-container .header-clear-btn:hover:not(:disabled),
.ai-assistant-container .header-clear-btn.is-highlight {
  color: var(--vp-c-accent);
  border-color: var(--vp-c-accent);
  background-color: var(--vp-c-accent-soft);
}

.ai-assistant-container .header-clear-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.ai-assistant-container .header-clear-icon {
  width: 13px;
  height: 13px;
}

.ai-assistant-container .header-icon-btn {
  width: 30px;
  height: 30px;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  border: 1px solid var(--vp-c-divider);
  background-color: var(--vp-c-bg-alt);
  color: var(--vp-c-text-mute);
  cursor: pointer;
  transition: color 0.18s ease, border-color 0.18s ease,
    background-color 0.18s ease;
}

.ai-assistant-container .header-icon-btn:hover {
  color: var(--vp-c-accent);
  border-color: var(--vp-c-accent);
  background-color: var(--vp-c-accent-soft);
}

.ai-assistant-container .header-action-icon {
  width: 15px;
  height: 15px;
}

/* 抽屉当前文档上下文栏 */
.ai-assistant-container .page-context-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.4rem 0.65rem;
  border-radius: 8px;
  border: 1px solid var(--vp-c-divider);
  background-color: var(--vp-c-bg-alt);
  flex-shrink: 0;
  min-width: 0;
}

.ai-assistant-container .page-context-info {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-width: 0;
  flex: 1;
}

.ai-assistant-container .page-context-icon {
  width: 14px;
  height: 14px;
  color: var(--vp-c-accent);
  flex-shrink: 0;
}

.ai-assistant-container .page-context-title {
  font-size: 0.78rem;
  color: var(--vp-c-text-mute);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ai-assistant-container .page-context-toggle {
  flex-shrink: 0;
  padding: 0.18rem 0.5rem;
  border-radius: 999px;
  border: 1px solid var(--vp-c-divider);
  background-color: var(--vp-c-bg);
  color: var(--vp-c-text-mute);
  font-family: inherit;
  font-size: 0.72rem;
  line-height: 1.3;
  cursor: pointer;
  transition: color 0.18s ease, border-color 0.18s ease,
    background-color 0.18s ease;
}

.ai-assistant-container .page-context-toggle.is-active {
  border-color: var(--vp-c-accent);
  background-color: var(--vp-c-accent-soft);
  color: var(--vp-c-accent);
  font-weight: 500;
}

/* 聊天滚动区域 */
.ai-assistant-container .conversation-area {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 0.25rem 0.5rem 0.25rem 0;
  display: flex;
  flex-direction: column;
  gap: 0.875rem;
  scrollbar-width: thin;
  scrollbar-color: var(--vp-c-divider) transparent;
}

.ai-assistant-container .conversation-area::-webkit-scrollbar {
  width: 6px;
}

.ai-assistant-container .conversation-area::-webkit-scrollbar-track {
  background: transparent;
}

.ai-assistant-container .conversation-area::-webkit-scrollbar-thumb {
  background-color: var(--vp-c-divider);
  border-radius: 999px;
}

.ai-assistant-container .conversation-area::-webkit-scrollbar-thumb:hover {
  background-color: var(--vp-c-text-subtle);
}

/* 消息行 */
.ai-assistant-container .message-wrapper {
  display: flex;
  gap: 0.75rem;
  align-items: flex-start;
  width: 100%;
  min-width: 0;
}

.ai-assistant-container.is-drawer .message-wrapper {
  gap: 0.55rem;
}

.ai-assistant-container .user-wrapper {
  flex-direction: row-reverse;
}

/* 头像 */
.ai-assistant-container .avatar {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border: 1px solid var(--vp-c-divider);
  background-color: var(--vp-c-bg-alt);
  color: var(--vp-c-text-mute);
}

.ai-assistant-container.is-drawer .avatar {
  width: 28px;
  height: 28px;
}

.ai-assistant-container .avatar-icon {
  width: 18px;
  height: 18px;
}

.ai-assistant-container.is-drawer .avatar-icon {
  width: 15px;
  height: 15px;
}

.ai-assistant-container .user-avatar {
  background-color: var(--vp-c-accent-bg);
  border-color: var(--vp-c-accent-bg);
  color: var(--vp-c-accent-text);
}

.ai-assistant-container .assistant-avatar {
  color: var(--vp-c-accent);
}

/* 消息气泡容器 */
.ai-assistant-container .message-bubble-container {
  display: flex;
  flex-direction: column;
  max-width: calc(100% - 3rem);
  min-width: 0;
}

.ai-assistant-container.is-drawer .message-bubble-container {
  max-width: calc(100% - 2.35rem);
}

.ai-assistant-container .user-wrapper .message-bubble-container {
  align-items: flex-end;
}

.ai-assistant-container .message-bubble {
  max-width: 100%;
  min-width: 0;
  padding: 0.7rem 1rem;
  border-radius: 12px;
  font-size: 0.94rem;
  line-height: 1.65;
  overflow-wrap: break-word;
}

.ai-assistant-container.is-drawer .message-bubble {
  padding: 0.6rem 0.85rem;
  font-size: 0.89rem;
  line-height: 1.6;
}

.ai-assistant-container .user-bubble {
  background-color: var(--vp-c-accent-bg);
  color: var(--vp-c-accent-text);
  border-bottom-right-radius: 4px;
}

.ai-assistant-container .assistant-bubble {
  background-color: var(--vp-c-bg-alt);
  border: 1px solid var(--vp-c-divider);
  color: var(--vp-c-text);
  border-bottom-left-radius: 4px;
}

/* 流式输出光标（内联紧随正文末尾） */
.ai-assistant-container .markdown-content :deep(.streaming-cursor) {
  display: inline-block;
  width: 2px;
  height: 1.05em;
  margin-left: 2px;
  vertical-align: text-bottom;
  border-radius: 1px;
  background-color: var(--vp-c-accent);
  animation: ai-blink 0.9s steps(2, start) infinite;
}

@keyframes ai-blink {
  to {
    opacity: 0;
  }
}

/* 正文右上角引用标号 */
.ai-assistant-container .markdown-content :deep(.citation-sup) {
  display: inline-flex;
  vertical-align: super;
  font-size: 0.72em;
  line-height: 1;
  margin: 0 2px;
}

.ai-assistant-container .markdown-content :deep(.citation-trigger) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.15rem;
  height: 1.15rem;
  padding: 0 0.3rem;
  border-radius: 999px;
  border: 1px solid var(--vp-c-divider);
  background-color: var(--vp-c-accent-soft);
  color: var(--vp-c-accent);
  font-family: inherit;
  font-size: 0.72rem;
  font-weight: 600;
  line-height: 1;
  cursor: pointer;
  transition: background-color 0.18s ease, border-color 0.18s ease,
    color 0.18s ease;
}

.ai-assistant-container .markdown-content :deep(.citation-trigger:hover),
.ai-assistant-container .markdown-content :deep(.citation-trigger:focus-visible),
.ai-assistant-container .markdown-content :deep(.citation-trigger.is-active) {
  background-color: var(--vp-c-accent-bg);
  border-color: var(--vp-c-accent-bg);
  color: var(--vp-c-accent-text);
  outline: none;
}

/* 引脚旁极简 title 卡片 */
.ai-assistant-container .citation-popover {
  position: fixed;
  z-index: 1200;
  max-width: min(280px, calc(100vw - 24px));
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.38rem 0.6rem;
  border-radius: 8px;
  border: 1px solid var(--vp-c-divider);
  background-color: var(--vp-c-bg);
  box-shadow: 0 4px 14px var(--vp-c-shadow);
  color: var(--vp-c-text);
  font-family: inherit;
  font-size: 0.8rem;
  line-height: 1.35;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.18s ease, color 0.18s ease;
}

.ai-assistant-container .citation-popover.is-top {
  -webkit-transform: translateY(-100%);
  transform: translateY(-100%);
}

.ai-assistant-container .citation-popover:hover {
  border-color: var(--vp-c-accent);
  color: var(--vp-c-accent);
}

.ai-assistant-container .citation-popover-index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.1rem;
  height: 1.1rem;
  padding: 0 0.25rem;
  border-radius: 999px;
  background-color: var(--vp-c-accent-soft);
  color: var(--vp-c-accent);
  font-size: 0.72rem;
  font-weight: 600;
  flex-shrink: 0;
}

.ai-assistant-container .citation-popover-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ai-assistant-container .citation-popover-arrow {
  width: 12px;
  height: 12px;
  flex-shrink: 0;
  opacity: 0.75;
}

/* 引用文档区块 */
.ai-assistant-container .message-references {
  margin-top: 0.75rem;
  padding-top: 0.65rem;
  border-top: 1px solid var(--vp-c-divider);
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.ai-assistant-container .references-title {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--vp-c-text-mute);
}

.ai-assistant-container .references-icon {
  width: 13px;
  height: 13px;
  color: var(--vp-c-accent);
}

.ai-assistant-container .references-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.ai-assistant-container .reference-link {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  max-width: 100%;
  padding: 0.25rem 0.55rem;
  border-radius: 6px;
  border: 1px solid var(--vp-c-divider);
  background-color: var(--vp-c-bg);
  color: var(--vp-c-text);
  font-size: 0.8rem;
  line-height: 1.4;
  text-decoration: none;
  transition: border-color 0.2s ease, background-color 0.2s ease,
    color 0.2s ease;
}

.ai-assistant-container .reference-link:hover,
.ai-assistant-container .reference-link.is-highlighted {
  border-color: var(--vp-c-accent);
  background-color: var(--vp-c-accent-soft);
  color: var(--vp-c-accent);
  text-decoration: none;
}

.ai-assistant-container .reference-index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.1rem;
  height: 1.1rem;
  padding: 0 0.25rem;
  border-radius: 999px;
  background-color: var(--vp-c-accent-soft);
  color: var(--vp-c-accent);
  font-size: 0.72rem;
  font-weight: 600;
  flex-shrink: 0;
}

.ai-assistant-container .reference-link.is-highlighted .reference-index,
.ai-assistant-container .reference-link:hover .reference-index {
  background-color: var(--vp-c-accent-bg);
  color: var(--vp-c-accent-text);
}

.ai-assistant-container .reference-link-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ai-assistant-container .reference-arrow {
  width: 12px;
  height: 12px;
  flex-shrink: 0;
  opacity: 0.75;
}

/* AI 生成声明 */
.ai-assistant-container .ai-disclaimer {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.72rem;
  color: var(--vp-c-text-subtle);
  margin-top: 0.35rem;
  margin-left: 0.25rem;
  font-style: normal;
}

.ai-assistant-container .info-icon {
  width: 12px;
  height: 12px;
  flex-shrink: 0;
}

/* 思考加载状态 */
.ai-assistant-container .loading-bubble-container {
  flex: 1;
  width: 100%;
}

.ai-assistant-container .loading-bubble {
  width: 100%;
  padding: 0.9rem 1.1rem;
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
}

.ai-assistant-container .thinking-header {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}

.ai-assistant-container .thinking-orbit {
  position: relative;
  width: 18px;
  height: 18px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.ai-assistant-container .thinking-orbit-ring {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 2px solid transparent;
  border-top-color: var(--vp-c-accent);
  border-right-color: var(--vp-c-accent-hover, var(--vp-c-accent));
  animation: ai-orbit-spin 1.15s linear infinite;
}

.ai-assistant-container .thinking-label {
  font-size: 0.88rem;
  font-weight: 500;
  line-height: 1.3;
  color: var(--vp-c-text-mute);
}

.ai-assistant-container .thinking-skeleton {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  width: 100%;
}

.ai-assistant-container .skeleton-line {
  display: block;
  height: 14px;
  border-radius: 6px;
  background: linear-gradient(
    90deg,
    var(--vp-c-accent-soft) 0%,
    var(--vp-c-divider) 50%,
    var(--vp-c-accent-soft) 100%
  );
  background-size: 200% 100%;
  animation: ai-shimmer 1.6s linear infinite;
}

.ai-assistant-container .skeleton-line-1 {
  width: 100%;
}

.ai-assistant-container .skeleton-line-2 {
  width: 86%;
  animation-delay: 0.1s;
}

.ai-assistant-container .skeleton-line-3 {
  width: 58%;
  animation-delay: 0.2s;
}

@keyframes ai-orbit-spin {
  to {
    -webkit-transform: rotate(360deg);
    transform: rotate(360deg);
  }
}

@keyframes ai-shimmer {
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
  }
}

/* 快捷提问推荐栏 */
.ai-assistant-container .suggested-prompts {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  padding: 0 0.15rem;
}

.ai-assistant-container .prompts-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.ai-assistant-container .prompts-title {
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--vp-c-text-mute);
}

.ai-assistant-container .prompts-refresh-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.15rem 0.45rem;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--vp-c-text-mute);
  font-family: inherit;
  font-size: 0.76rem;
  cursor: pointer;
  transition: background-color 0.18s ease, color 0.18s ease;
}

.ai-assistant-container .prompts-refresh-btn:hover {
  background-color: var(--vp-c-bg-alt);
  color: var(--vp-c-accent);
}

.ai-assistant-container .prompts-refresh-icon {
  width: 12px;
  height: 12px;
  flex-shrink: 0;
}

.ai-assistant-container .prompts-list {
  display: flex;
  flex-wrap: nowrap;
  gap: 0.4rem;
  overflow-x: auto;
  overflow-y: hidden;
  -webkit-overflow-scrolling: touch;
  -ms-overflow-style: none;
  scrollbar-width: none;
}

.ai-assistant-container .prompts-list::-webkit-scrollbar {
  display: none;
}

.ai-assistant-container .prompt-chip {
  flex-shrink: 0;
  white-space: nowrap;
  padding: 0.32rem 0.7rem;
  border: 1px solid var(--vp-c-divider);
  border-radius: 999px;
  background-color: var(--vp-c-bg-alt);
  color: var(--vp-c-text);
  font-family: inherit;
  font-size: 0.8rem;
  line-height: 1.35;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.18s ease, background-color 0.18s ease,
    color 0.18s ease;
}

.ai-assistant-container .prompt-chip:hover {
  border-color: var(--vp-c-accent);
  background-color: var(--vp-c-accent-soft);
  color: var(--vp-c-accent);
}

/* 输入框区域 */
.ai-assistant-container .input-container {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  width: 100%;
  flex-shrink: 0;
}

.ai-assistant-container .input-wrapper {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  min-width: 0;
  background-color: var(--vp-c-bg-alt);
  border: 1px solid var(--vp-c-divider);
  border-radius: 24px;
  padding: 0.25rem 0.35rem 0.25rem 1rem;
  transition: border-color 0.2s ease, background-color 0.2s ease;
}

.ai-assistant-container .input-wrapper:focus-within {
  border-color: var(--vp-c-accent);
  background-color: var(--vp-c-bg);
}

.ai-assistant-container .input-wrapper input {
  flex: 1;
  min-width: 0;
  border: none;
  background: transparent;
  outline: none;
  color: var(--vp-c-text);
  font-family: inherit;
  font-size: 0.94rem;
  padding: 0.55rem 0;
  line-height: 1.4;
}

.ai-assistant-container .input-wrapper input::placeholder {
  color: var(--vp-c-text-subtle);
}

.ai-assistant-container .input-wrapper input:disabled {
  cursor: not-allowed;
  opacity: 0.7;
}

.ai-assistant-container .input-char-count {
  font-size: 0.72rem;
  color: var(--vp-c-text-subtle);
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
  -webkit-user-select: none;
  user-select: none;
}

.ai-assistant-container .input-char-count.is-limit {
  color: var(--vp-c-accent);
  font-weight: 600;
}

.ai-assistant-container .send-button {
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  border-radius: 50%;
  background-color: var(--vp-c-accent-bg);
  color: var(--vp-c-accent-text);
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 0.2s ease, opacity 0.2s ease;
}

.ai-assistant-container .send-button:hover:not(:disabled) {
  background-color: var(--vp-c-accent-hover);
}

.ai-assistant-container .send-button:disabled {
  background-color: var(--vp-c-control-disabled);
  color: var(--vp-c-text-subtle);
  cursor: not-allowed;
}

.ai-assistant-container .send-button.is-stop {
  background-color: var(--vp-c-bg);
  color: var(--vp-c-text);
  border: 1px solid var(--vp-c-divider);
}

.ai-assistant-container .send-button.is-stop:hover {
  border-color: var(--vp-c-accent);
  color: var(--vp-c-accent);
  background-color: var(--vp-c-accent-soft);
}

.ai-assistant-container .send-icon {
  width: 15px;
  height: 15px;
  -webkit-transform: translate(1px, -1px);
  transform: translate(1px, -1px);
}

.ai-assistant-container .stop-icon {
  width: 13px;
  height: 13px;
}

.ai-assistant-container .send-button:disabled .send-icon {
  -webkit-transform: none;
  transform: none;
}

.ai-assistant-container .input-footer {
  font-size: 0.75rem;
  color: var(--vp-c-text-subtle);
  text-align: center;
}

.ai-assistant-container .turnstile-row {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  max-height: 220px;
  opacity: 1;
  transition: max-height 0.25s ease, opacity 0.2s ease, margin-top 0.25s ease;
}

.ai-assistant-container .turnstile-row.is-collapsed {
  max-height: 0;
  opacity: 0;
  overflow: hidden;
  margin-top: -0.45rem;
  pointer-events: none;
}

.ai-assistant-container .turnstile-widget {
  display: block;
  width: 100%;
  max-width: 360px;
  margin: 0 auto;
  flex-shrink: 0;
  min-height: 0;
}

.ai-assistant-container .turnstile-widget :deep(div) {
  width: 100%;
  max-width: 100%;
}

.ai-assistant-container .turnstile-error {
  font-size: 0.75rem;
  color: #e5484d;
  text-align: center;
}

/* 上下文已满提示弹窗 */
.ai-assistant-container .context-full-overlay {
  position: absolute;
  inset: 0;
  z-index: 40;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  background-color: rgb(0 0 0 / 35%);
  border-radius: inherit;
}

.ai-assistant-container .context-full-modal {
  width: 100%;
  max-width: 340px;
  padding: 1.1rem 1.15rem;
  border-radius: 12px;
  border: 1px solid var(--vp-c-divider);
  background-color: var(--vp-c-bg);
  box-shadow: 0 8px 28px var(--vp-c-shadow);
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.ai-assistant-container .context-full-header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.ai-assistant-container .context-full-icon {
  width: 18px;
  height: 18px;
  color: var(--vp-c-accent);
  flex-shrink: 0;
}

.ai-assistant-container .context-full-title {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
  color: var(--vp-c-text);
  border-bottom: none;
}

.ai-assistant-container .context-full-desc {
  margin: 0;
  font-size: 0.85rem;
  line-height: 1.5;
  color: var(--vp-c-text-mute);
}

.ai-assistant-container .context-full-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  margin-top: 0.25rem;
}

.ai-assistant-container .context-full-btn {
  padding: 0.42rem 0.9rem;
  border-radius: 8px;
  font-family: inherit;
  font-size: 0.84rem;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.18s ease, border-color 0.18s ease,
    color 0.18s ease;
}

.ai-assistant-container .context-full-cancel {
  border: 1px solid var(--vp-c-divider);
  background-color: var(--vp-c-bg-alt);
  color: var(--vp-c-text-mute);
}

.ai-assistant-container .context-full-cancel:hover {
  border-color: var(--vp-c-text-subtle);
  color: var(--vp-c-text);
}

.ai-assistant-container .context-full-confirm {
  border: 1px solid var(--vp-c-accent-bg);
  background-color: var(--vp-c-accent-bg);
  color: var(--vp-c-accent-text);
}

.ai-assistant-container .context-full-confirm:hover {
  background-color: var(--vp-c-accent-hover);
  border-color: var(--vp-c-accent-hover);
}

/* ==================== Markdown 内容渲染（对齐 VuePress 原生排版） ==================== */
.ai-assistant-container .markdown-content {
  min-width: 0;
  overflow-wrap: break-word;
  word-break: break-word;
}

.ai-assistant-container .markdown-content :deep(p) {
  margin: 0 0 0.45rem 0;
}

.ai-assistant-container .markdown-content :deep(p:last-child) {
  margin-bottom: 0;
}

.ai-assistant-container .markdown-content :deep(strong) {
  font-weight: 600;
}

.ai-assistant-container .markdown-content :deep(em) {
  font-style: italic;
}

.ai-assistant-container .markdown-content :deep(del) {
  text-decoration: line-through;
  opacity: 0.72;
}

.ai-assistant-container .markdown-content :deep(a.markdown-link) {
  color: var(--vp-c-accent);
  text-decoration: none;
  font-weight: 500;
}

.ai-assistant-container .markdown-content :deep(a.markdown-link:hover) {
  text-decoration: underline;
}

.ai-assistant-container .markdown-content :deep(h1),
.ai-assistant-container .markdown-content :deep(h2),
.ai-assistant-container .markdown-content :deep(h3),
.ai-assistant-container .markdown-content :deep(h4),
.ai-assistant-container .markdown-content :deep(h5),
.ai-assistant-container .markdown-content :deep(h6) {
  margin: 0.75rem 0 0.35rem 0;
  font-weight: 600;
  line-height: 1.35;
  color: var(--vp-c-text);
}

.ai-assistant-container .markdown-content :deep(h1:first-child),
.ai-assistant-container .markdown-content :deep(h2:first-child),
.ai-assistant-container .markdown-content :deep(h3:first-child),
.ai-assistant-container .markdown-content :deep(h4:first-child),
.ai-assistant-container .markdown-content :deep(h5:first-child),
.ai-assistant-container .markdown-content :deep(h6:first-child) {
  margin-top: 0;
}

.ai-assistant-container .markdown-content :deep(h1) {
  font-size: 1.2rem;
}
.ai-assistant-container .markdown-content :deep(h2) {
  font-size: 1.1rem;
}
.ai-assistant-container .markdown-content :deep(h3) {
  font-size: 1rem;
}
.ai-assistant-container .markdown-content :deep(h4),
.ai-assistant-container .markdown-content :deep(h5),
.ai-assistant-container .markdown-content :deep(h6) {
  font-size: 0.95rem;
}

.ai-assistant-container .markdown-content :deep(ul),
.ai-assistant-container .markdown-content :deep(ol) {
  margin: 0.25rem 0 0.5rem 0;
  padding-left: 1.35rem;
}

.ai-assistant-container .markdown-content :deep(li) {
  margin-bottom: 0.2rem;
}

.ai-assistant-container .markdown-content :deep(hr.markdown-hr) {
  border: 0;
  border-top: 1px solid var(--vp-c-divider);
  margin: 0.65rem 0;
}

.ai-assistant-container .markdown-content :deep(blockquote.markdown-blockquote) {
  margin: 0.5rem 0;
  padding: 0.25rem 0.75rem;
  border-left: 3px solid var(--vp-c-accent);
  background-color: var(--vp-c-accent-soft);
  border-radius: 0 6px 6px 0;
  color: var(--vp-c-text-mute);
}

.ai-assistant-container .markdown-content :deep(.inline-code) {
  font-family: var(--vp-font-mono);
  background-color: var(--vp-c-accent-soft);
  color: var(--vp-c-accent);
  padding: 0.12rem 0.35rem;
  border-radius: 4px;
  font-size: 0.88em;
}

.ai-assistant-container .markdown-content :deep(.markdown-table-wrap) {
  width: 100%;
  overflow-x: auto;
  margin: 0.6rem 0;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  scrollbar-width: thin;
  scrollbar-color: var(--vp-c-divider) transparent;
}

.ai-assistant-container .markdown-content :deep(.markdown-table) {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.86rem;
  line-height: 1.5;
  text-align: left;
}

.ai-assistant-container .markdown-content :deep(.markdown-table th),
.ai-assistant-container .markdown-content :deep(.markdown-table td) {
  padding: 0.48rem 0.75rem;
  border-bottom: 1px solid var(--vp-c-divider);
  border-right: 1px solid var(--vp-c-divider);
}

.ai-assistant-container .markdown-content :deep(.markdown-table th:last-child),
.ai-assistant-container .markdown-content :deep(.markdown-table td:last-child) {
  border-right: none;
}

.ai-assistant-container .markdown-content :deep(.markdown-table tbody tr:last-child td) {
  border-bottom: none;
}

.ai-assistant-container .markdown-content :deep(.markdown-table thead th) {
  background-color: var(--vp-c-bg);
  font-weight: 600;
  color: var(--vp-c-text);
}

.ai-assistant-container .markdown-content :deep(.markdown-table tbody tr:nth-child(even)) {
  background-color: var(--vp-c-bg);
}

.ai-assistant-container .markdown-content :deep(.code-block-wrapper) {
  margin: 0.6rem 0;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  overflow: hidden;
  background-color: var(--code-c-bg, #282c34);
  max-width: 100%;
}

.ai-assistant-container .markdown-content :deep(.code-block-header) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.35rem 0.75rem;
  background-color: rgb(0 0 0 / 18%);
  border-bottom: 1px solid rgb(255 255 255 / 8%);
  font-size: 0.75rem;
  color: var(--code-c-text, #abb2bf);
}

.ai-assistant-container .markdown-content :deep(.code-block-lang) {
  font-family: var(--vp-font-mono);
  text-transform: lowercase;
  opacity: 0.8;
}

.ai-assistant-container .markdown-content :deep(.code-copy-btn) {
  display: inline-flex;
  align-items: center;
  gap: 0.28rem;
  padding: 0.15rem 0.45rem;
  border: 1px solid rgb(255 255 255 / 14%);
  border-radius: 5px;
  background-color: transparent;
  color: var(--code-c-text, #abb2bf);
  font-family: inherit;
  font-size: 0.72rem;
  line-height: 1.3;
  cursor: pointer;
  transition: background-color 0.18s ease, border-color 0.18s ease,
    color 0.18s ease;
}

.ai-assistant-container .markdown-content :deep(.code-copy-btn:hover) {
  background-color: rgb(255 255 255 / 10%);
  border-color: rgb(255 255 255 / 26%);
}

.ai-assistant-container .markdown-content :deep(.code-copy-btn.is-copied) {
  color: var(--vp-c-accent);
  border-color: var(--vp-c-accent);
}

.ai-assistant-container .markdown-content :deep(.code-copy-icon) {
  width: 12px;
  height: 12px;
  flex-shrink: 0;
}

.ai-assistant-container .markdown-content :deep(pre.code-block) {
  font-family: var(--vp-font-mono);
  background-color: transparent;
  color: var(--code-c-text, #abb2bf);
  border: none;
  padding: 0.75rem 1rem;
  border-radius: 0;
  overflow-x: auto;
  margin: 0;
  font-size: 0.85em;
  line-height: 1.5;
  max-width: 100%;
  scrollbar-width: thin;
  scrollbar-color: rgb(255 255 255 / 20%) transparent;
}

.ai-assistant-container .markdown-content :deep(pre.code-block code) {
  font-family: inherit;
  color: inherit;
  background: none;
  padding: 0;
  border-radius: 0;
}

/* 用户气泡内颜色反转适配 */
.ai-assistant-container .user-bubble :deep(.inline-code) {
  background-color: rgb(255 255 255 / 20%);
  color: var(--vp-c-accent-text);
}

.ai-assistant-container .user-bubble :deep(a.markdown-link) {
  color: var(--vp-c-accent-text);
  text-decoration: underline;
}

/* ==================== 响应式断点（与 VuePress Theme Hope 同步） ==================== */
@media (max-width: 719px) {
  .ai-assistant-container {
    padding: 0.75rem 0.875rem;
    border: none;
    border-radius: 0;
    box-shadow: none;
    background-color: transparent;
    gap: 0.625rem;
  }

  .ai-assistant-container .assistant-header {
    gap: 0.65rem;
    padding-bottom: 0.65rem;
  }

  .ai-assistant-container .header-icon {
    width: 38px;
    height: 38px;
    border-radius: 8px;
  }

  .ai-assistant-container .header-svg-icon {
    width: 20px;
    height: 20px;
  }

  .ai-assistant-container .assistant-title {
    font-size: 1.05rem;
  }

  .ai-assistant-container .assistant-subtitle {
    font-size: 0.75rem;
  }

  .ai-assistant-container .conversation-area {
    padding-right: 0.15rem;
    gap: 0.75rem;
  }

  .ai-assistant-container .message-wrapper {
    gap: 0;
  }

  .ai-assistant-container .avatar {
    display: none;
  }

  .ai-assistant-container .message-bubble-container {
    max-width: 100%;
  }

  .ai-assistant-container.is-drawer .message-bubble-container {
    max-width: 100%;
  }

  .ai-assistant-container .user-wrapper .message-bubble-container {
    max-width: 88%;
  }

  .ai-assistant-container .message-bubble {
    padding: 0.6rem 0.85rem;
    font-size: 0.9rem;
    border-radius: 10px;
  }

  .ai-assistant-container .user-bubble {
    border-bottom-right-radius: 4px;
  }

  .ai-assistant-container .assistant-bubble {
    border-bottom-left-radius: 4px;
  }

  .ai-assistant-container .loading-bubble {
    padding: 0.75rem 0.9rem;
  }

  .ai-assistant-container .prompt-chip {
    font-size: 0.76rem;
    padding: 0.28rem 0.6rem;
  }

  .ai-assistant-container .markdown-content :deep(.citation-sup) {
    margin: 0 3px;
  }

  .ai-assistant-container .markdown-content :deep(.citation-trigger) {
    position: relative;
    min-width: 1.25rem;
    height: 1.25rem;
  }

  .ai-assistant-container .markdown-content :deep(.citation-trigger::after) {
    content: "";
    position: absolute;
    inset: -6px;
  }
}
</style>
