import { computed, ref, watch } from "vue";
import {
  parseAnswerAndReferences,
  type ReferenceItem,
  type RouteMetaMap,
} from "./aiMarkdown";

export interface ChatMessage {
  role: "user" | "assistant";
  text: string;
  references?: ReferenceItem[];
  isAI?: boolean;
  isStreaming?: boolean;
  isError?: boolean;
}

export interface PageContextPayload {
  routePath: string;
  title: string;
}

interface HistoryPayloadItem {
  role: "user" | "assistant";
  content: string;
}

interface ApiSessionInfo {
  token?: string;
  remaining?: number;
  max_turns?: number;
  expires_in?: number;
}

class ApiClientError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code = "") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const AI_API_BASE =
  import.meta.env.VITE_AI_API_BASE || "https://wikiapi.tgnav.org";
const AI_CONFIG_URL = `${AI_API_BASE}/config`;
const AI_STREAM_URL = `${AI_API_BASE}/ask/stream`;

const CONVERSATION_STORAGE_KEY = "tgwiki_ai_conversation_v1";
const SESSION_TOKEN_STORAGE_KEY = "tgwiki_ai_session_v1";
const DRAWER_OPEN_STORAGE_KEY = "tgwiki_ai_drawer_open_v1";
const ATTACH_PAGE_STORAGE_KEY = "tgwiki_ai_attach_page_v1";

const DEFAULT_MAX_QUESTION_LENGTH = 100;
const DEFAULT_MAX_TURNS = 5;
const MAX_HISTORY_MESSAGES = 8;
const MAX_HISTORY_USER_CHARS = 120;
const MAX_HISTORY_ASSISTANT_CHARS = 350;

export const INITIAL_WELCOME_MESSAGE: ChatMessage = {
  role: "assistant",
  text: "您好！我是 TGwikiAI，基于 TGwiki 文档内容为您提供解答。请问有什么可以帮助到您？",
  isAI: false,
};

export const GENERAL_PROMPT_GROUPS: string[][] = [
  [
    "Telegram 账号被封禁怎么办？",
    "如何创建并配置一个 Telegram 机器人？",
    "怎么开启两步验证保护账号安全？",
  ],
  [
    "Telegram 群组和频道有什么区别？",
    "如何隐藏手机号和在线状态？",
    "收不到登录短信验证码怎么解决？",
  ],
  [
    "如何设置代理连接 Telegram？",
    "Telegram Premium 会员有哪些功能？",
    "如何导出或备份聊天记录？",
  ],
];

export const PAGE_PROMPT_TEMPLATES: string[] = [
  "总结本页的核心要点",
  "本页操作有哪些注意事项？",
  "本页提到的设置入口在哪里？",
];

export const THINKING_STEPS = [
  "正在检索 TGwiki 文档...",
  "正在整理相关答案...",
];

const question = ref("");
const conversation = ref<ChatMessage[]>([{ ...INITIAL_WELCOME_MESSAGE }]);
const isLoading = ref(false);
const isStreaming = ref(false);
const isBusy = computed(() => isLoading.value || isStreaming.value);

const isDrawerOpen = ref(false);
const hasDrawerEverOpened = ref(false);
const attachCurrentPage = ref(true);

const turnstileEnabled = ref<boolean | null>(null);
const configLoaded = ref(false);
const maxQuestionLength = ref(DEFAULT_MAX_QUESTION_LENGTH);
const maxTurns = ref(DEFAULT_MAX_TURNS);

const sessionToken = ref("");
const turnstileToken = ref("");
const turnstileError = ref("");
const isTurnstileCollapsed = ref(false);
const showContextFullDialog = ref(false);
const thinkingStepIndex = ref(0);

const userTurnCount = computed(
  () => conversation.value.filter((msg) => msg.role === "user").length
);
const isContextFull = computed(() => userTurnCount.value >= maxTurns.value);
const needsTurnstile = computed(
  () => turnstileEnabled.value === true && !sessionToken.value
);
const currentThinkingText = computed(
  () => THINKING_STEPS[thinkingStepIndex.value]
);

let hasHydratedStorage = false;
let configPromise: Promise<void> | null = null;
let activeAbortController: AbortController | null = null;
let turnstileResetHandler: (() => void) | null = null;
let thinkingTimer: number | null = null;
let watcherRegistered = false;
let conversationGeneration = 0;

const readSessionStorage = (key: string): string | null => {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
};

const writeSessionStorage = (key: string, value: string) => {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // 忽略存储空间受限或隐私模式异常
  }
};

const removeSessionStorage = (key: string) => {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // ignore
  }
};

export const saveConversation = () => {
  if (typeof window === "undefined") return;
  const serializable = conversation.value.map((msg) => ({
    ...msg,
    isStreaming: false,
  }));
  writeSessionStorage(CONVERSATION_STORAGE_KEY, JSON.stringify(serializable));
};

const saveSessionToken = (token: string) => {
  sessionToken.value = token;
  if (token) {
    writeSessionStorage(SESSION_TOKEN_STORAGE_KEY, token);
  } else {
    removeSessionStorage(SESSION_TOKEN_STORAGE_KEY);
  }
};

const registerWatchersOnce = () => {
  if (watcherRegistered || typeof window === "undefined") return;
  watcherRegistered = true;

  watch(
    conversation,
    () => {
      if (!isStreaming.value) {
        saveConversation();
      }
    },
    { deep: true }
  );

  watch(isDrawerOpen, (open) => {
    if (open) {
      hasDrawerEverOpened.value = true;
      writeSessionStorage(DRAWER_OPEN_STORAGE_KEY, "1");
    } else {
      removeSessionStorage(DRAWER_OPEN_STORAGE_KEY);
    }
  });

  watch(attachCurrentPage, (val) => {
    writeSessionStorage(ATTACH_PAGE_STORAGE_KEY, val ? "1" : "0");
  });
};

export const hydrateAiState = () => {
  if (typeof window === "undefined" || hasHydratedStorage) return;
  hasHydratedStorage = true;
  registerWatchersOnce();

  const rawConv = readSessionStorage(CONVERSATION_STORAGE_KEY);
  if (rawConv) {
    try {
      const parsed = JSON.parse(rawConv);
      if (Array.isArray(parsed) && parsed.length > 0) {
        conversation.value = parsed.map((msg: ChatMessage) => ({
          ...msg,
          isStreaming: false,
        }));
      }
    } catch {
      // 忽略损坏的缓存数据
    }
  }

  const savedSession = readSessionStorage(SESSION_TOKEN_STORAGE_KEY);
  if (savedSession) {
    sessionToken.value = savedSession;
  }

  const savedAttach = readSessionStorage(ATTACH_PAGE_STORAGE_KEY);
  if (savedAttach === "0") {
    attachCurrentPage.value = false;
  }

  if (readSessionStorage(DRAWER_OPEN_STORAGE_KEY) === "1") {
    isDrawerOpen.value = true;
    hasDrawerEverOpened.value = true;
  }
};

export const fetchAiConfig = async (): Promise<void> => {
  if (typeof window === "undefined") return;
  if (configLoaded.value) return;
  if (configPromise) return configPromise;

  configPromise = (async () => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5000);
    try {
      const resp = await fetch(AI_CONFIG_URL, {
        method: "GET",
        signal: controller.signal,
      });
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }
      const data = await resp.json();
      turnstileEnabled.value = Boolean(data.turnstile_enabled);
      if (
        typeof data.max_question_length === "number" &&
        data.max_question_length > 0
      ) {
        maxQuestionLength.value = data.max_question_length;
      }
      if (typeof data.max_turns === "number" && data.max_turns > 0) {
        maxTurns.value = data.max_turns;
      }
      configLoaded.value = true;
    } catch {
      // 接口不可用或老版本后端未部署 /config 时，按安全兜底启用 Turnstile 校验流程
      if (turnstileEnabled.value === null) {
        turnstileEnabled.value = true;
      }
    } finally {
      window.clearTimeout(timer);
      configPromise = null;
    }
  })();

  return configPromise;
};

export const setTurnstileResetHandler = (handler: (() => void) | null) => {
  turnstileResetHandler = handler;
};

export const clearTurnstileResetHandler = (handler: () => void) => {
  if (turnstileResetHandler === handler) {
    turnstileResetHandler = null;
  }
};

export const startThinkingTimer = () => {
  if (typeof window === "undefined" || thinkingTimer !== null) return;
  thinkingTimer = window.setInterval(() => {
    if (isLoading.value) {
      thinkingStepIndex.value =
        (thinkingStepIndex.value + 1) % THINKING_STEPS.length;
    }
  }, 2400);
};

export const stopThinkingTimerIfUnused = () => {
  if (thinkingTimer !== null) {
    window.clearInterval(thinkingTimer);
    thinkingTimer = null;
  }
};

export const openDrawer = () => {
  hydrateAiState();
  hasDrawerEverOpened.value = true;
  isDrawerOpen.value = true;
  void fetchAiConfig();
};

export const closeDrawer = () => {
  isDrawerOpen.value = false;
};

export const toggleDrawer = () => {
  if (isDrawerOpen.value) {
    closeDrawer();
  } else {
    openDrawer();
  }
};

export const clearConversation = () => {
  conversationGeneration += 1;
  stopGeneration();
  isLoading.value = false;
  isStreaming.value = false;
  question.value = "";
  conversation.value = [{ ...INITIAL_WELCOME_MESSAGE }];
  showContextFullDialog.value = false;
  turnstileError.value = "";
  saveSessionToken("");
  removeSessionStorage(CONVERSATION_STORAGE_KEY);
  if (turnstileEnabled.value === true) {
    turnstileResetHandler?.();
  }
};

export const confirmResetConversation = () => {
  clearConversation();
};

export const dismissContextFullDialog = () => {
  showContextFullDialog.value = false;
};

export const stopGeneration = () => {
  if (activeAbortController) {
    activeAbortController.abort();
    activeAbortController = null;
  }
};

const buildHistoryPayload = (): HistoryPayloadItem[] => {
  const usable = conversation.value
    .slice(1)
    .filter((msg) => !msg.isError && !msg.isStreaming && msg.text.trim().length > 0);

  return usable.slice(-MAX_HISTORY_MESSAGES).map((msg) => {
    const limit =
      msg.role === "user" ? MAX_HISTORY_USER_CHARS : MAX_HISTORY_ASSISTANT_CHARS;
    const raw = msg.text.replace(/\s+/g, " ").trim();
    const content = raw.length > limit ? `${raw.slice(0, limit).trimEnd()}…` : raw;
    return { role: msg.role, content };
  });
};

const extractErrorInfo = async (
  response: Response
): Promise<{ detail: string; code: string }> => {
  let detail = `${response.status} ${response.statusText}`;
  let code = "";
  try {
    const errJson = await response.json();
    if (errJson?.detail) detail = String(errJson.detail);
    if (errJson?.code) code = String(errJson.code);
  } catch {
    // ignore non-json error body
  }
  return { detail, code };
};

const applySessionInfo = (session?: ApiSessionInfo | null) => {
  if (session && typeof session.token === "string" && session.token.trim()) {
    saveSessionToken(session.token.trim());
  }
};

export interface SubmitOptions {
  routesMap: RouteMetaMap;
  pageContext?: PageContextPayload | null;
  onBeforeSubmit?: () => void;
  onScrollToBottom?: () => Promise<void> | void;
}

export const submitQuestion = async (options: SubmitOptions) => {
  hydrateAiState();
  if (isBusy.value) return;

  if (isContextFull.value) {
    showContextFullDialog.value = true;
    return;
  }

  const userQuestion = question.value.trim().slice(0, maxQuestionLength.value);
  if (!userQuestion) return;

  if (!configLoaded.value) {
    await fetchAiConfig();
  }

  const requiresTurnstile = turnstileEnabled.value === true && !sessionToken.value;
  const tToken = turnstileToken.value.trim();
  if (requiresTurnstile && !tToken) {
    turnstileError.value = "请先完成人机验证后再发送提问";
    return;
  }

  options.onBeforeSubmit?.();
  turnstileError.value = "";
  question.value = "";
  thinkingStepIndex.value = 0;

  const historyPayload = buildHistoryPayload();
  const pageContextPayload =
    options.pageContext && attachCurrentPage.value
      ? {
          route_path: options.pageContext.routePath,
          title: options.pageContext.title,
        }
      : undefined;

  const requestBody: Record<string, unknown> = {
    question: userQuestion,
    turnstile_token: sessionToken.value ? "" : tToken,
    session_token: sessionToken.value,
    history: historyPayload,
  };
  if (pageContextPayload) {
    requestBody.page_context = pageContextPayload;
  }

  conversation.value.push({ role: "user", text: userQuestion });
  await options.onScrollToBottom?.();

  isLoading.value = true;
  isStreaming.value = false;

  const controller = new AbortController();
  activeAbortController = controller;
  const runGeneration = conversationGeneration;

  let assistantIndex = -1;
  let receivedAnyContent = false;
  let abortedByUser = false;

  const ensureStreamingMessage = (): ChatMessage => {
    if (assistantIndex === -1) {
      conversation.value.push({
        role: "assistant",
        text: "",
        references: [],
        isAI: true,
        isStreaming: true,
      });
      assistantIndex = conversation.value.length - 1;
      isLoading.value = false;
      isStreaming.value = true;
    }
    return conversation.value[assistantIndex];
  };

  try {
    const response = await fetch(AI_STREAM_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    });

    if (runGeneration !== conversationGeneration) return;

    if (!response.ok || !response.body) {
      const { detail, code } = await extractErrorInfo(response);
      throw new ApiClientError(detail, response.status, code);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";
    let finalizedByEvent = false;

    const handleSsePayload = async (jsonStr: string) => {
      if (runGeneration !== conversationGeneration) return;
      const payload = JSON.parse(jsonStr);
      if (payload.error) {
        throw new Error(String(payload.error));
      }

      if (payload.session && typeof payload.session === "object") {
        applySessionInfo(payload.session as ApiSessionInfo);
      }

      if (typeof payload.content === "string" && payload.content.length > 0) {
        receivedAnyContent = true;
        const msg = ensureStreamingMessage();
        msg.text += payload.content;
        await options.onScrollToBottom?.();
      }

      if (payload.final && typeof payload.final === "object") {
        receivedAnyContent = true;
        finalizedByEvent = true;
        const msg = ensureStreamingMessage();
        const parsed = parseAnswerAndReferences(
          String(payload.final.answer ?? msg.text),
          options.routesMap,
          payload.final.sources
        );
        msg.text = parsed.text;
        msg.references = parsed.references;
      } else if (
        Array.isArray(payload.sources) &&
        assistantIndex !== -1 &&
        !finalizedByEvent
      ) {
        conversation.value[assistantIndex].references =
          parseAnswerAndReferences("", options.routesMap, payload.sources).references;
      }
    };

    while (true) {
      const { value, done } = await reader.read();
      if (runGeneration !== conversationGeneration) return;
      if (value) {
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split(/\r?\n\r?\n/);
        buffer = events.pop() ?? "";
        for (const evtBlock of events) {
          for (const line of evtBlock.split(/\r?\n/)) {
            if (!line.startsWith("data:")) continue;
            const dataStr = line.slice(5).trim();
            if (dataStr) await handleSsePayload(dataStr);
          }
        }
      }
      if (done) break;
    }

    const tail = buffer.trim();
    if (tail && runGeneration === conversationGeneration) {
      for (const line of tail.split(/\r?\n/)) {
        if (!line.startsWith("data:")) continue;
        const dataStr = line.slice(5).trim();
        if (dataStr) await handleSsePayload(dataStr);
      }
    }

    if (runGeneration !== conversationGeneration) return;

    if (assistantIndex !== -1) {
      const msg = conversation.value[assistantIndex];
      msg.isStreaming = false;
      if (!finalizedByEvent) {
        const parsed = parseAnswerAndReferences(
          msg.text,
          options.routesMap,
          msg.references
        );
        msg.text = parsed.text;
        msg.references = parsed.references;
      }
    } else {
      throw new Error("流式响应未返回有效内容");
    }
  } catch (err) {
    if (runGeneration !== conversationGeneration) return;
    if (err instanceof DOMException && err.name === "AbortError") {
      abortedByUser = true;
      if (assistantIndex !== -1) {
        conversation.value[assistantIndex].isStreaming = false;
        if (!conversation.value[assistantIndex].text.trim()) {
          conversation.value[assistantIndex].text = "（已停止生成）";
          conversation.value[assistantIndex].isAI = false;
        }
      } else {
        conversation.value.push({
          role: "assistant",
          text: "（已停止生成）",
          isAI: false,
        });
      }
    } else if (err instanceof ApiClientError && err.status === 403) {
      // 回滚刚插入且未被服务端受理的用户气泡
      if (
        conversation.value.length > 0 &&
        conversation.value[conversation.value.length - 1].role === "user"
      ) {
        conversation.value.pop();
      }
      if (err.code === "SESSION_EXHAUSTED") {
        showContextFullDialog.value = true;
      } else {
        question.value = userQuestion;
        saveSessionToken("");
        turnstileEnabled.value = true;
        turnstileError.value = err.message || "请完成人机验证后再继续提问";
        turnstileResetHandler?.();
      }
    } else if (err instanceof ApiClientError && err.status === 400) {
      conversation.value.push({
        role: "assistant",
        text: err.message || "请求参数无效，请调整问题后重试。",
        isAI: false,
        isError: true,
      });
    } else if (err instanceof ApiClientError && err.status === 429) {
      if (
        conversation.value.length > 0 &&
        conversation.value[conversation.value.length - 1].role === "user"
      ) {
        conversation.value.pop();
      }
      question.value = userQuestion;
      conversation.value.push({
        role: "assistant",
        text: "提问过于频繁，请稍后再试。",
        isAI: false,
        isError: true,
      });
    } else if (!receivedAnyContent) {
      const message = err instanceof Error ? err.message : String(err);
      conversation.value.push({
        role: "assistant",
        text: `抱歉，尝试连接 TGwikiAI 时出错。错误信息：${message}。请检查您的网络环境或稍后重试。`,
        isAI: false,
        isError: true,
      });
    } else if (assistantIndex !== -1) {
      conversation.value[assistantIndex].isStreaming = false;
      const errMsg = err instanceof Error ? err.message : String(err);
      conversation.value[assistantIndex].text += `\n\n（流式连接中断：${errMsg}）`;
    }
  } finally {
    if (activeAbortController === controller) {
      activeAbortController = null;
    }
    if (runGeneration === conversationGeneration) {
      isLoading.value = false;
      isStreaming.value = false;
      if (
        !abortedByUser &&
        turnstileEnabled.value === true &&
        !sessionToken.value
      ) {
        turnstileResetHandler?.();
      }
      saveConversation();
      await options.onScrollToBottom?.();
    }
  }
};

export function useAiAssistant() {
  return {
    question,
    conversation,
    isLoading,
    isStreaming,
    isBusy,
    isDrawerOpen,
    hasDrawerEverOpened,
    attachCurrentPage,
    turnstileEnabled,
    configLoaded,
    maxQuestionLength,
    maxTurns,
    sessionToken,
    turnstileToken,
    turnstileError,
    isTurnstileCollapsed,
    showContextFullDialog,
    thinkingStepIndex,
    userTurnCount,
    isContextFull,
    needsTurnstile,
    currentThinkingText,
    hydrateAiState,
    fetchAiConfig,
    saveConversation,
    openDrawer,
    closeDrawer,
    toggleDrawer,
    clearConversation,
    confirmResetConversation,
    dismissContextFullDialog,
    stopGeneration,
    submitQuestion,
    setTurnstileResetHandler,
    clearTurnstileResetHandler,
    startThinkingTimer,
    stopThinkingTimerIfUnused,
  };
}
