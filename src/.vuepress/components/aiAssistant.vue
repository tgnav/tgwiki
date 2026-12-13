<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from "vue";
import { RouteLink, useRouter, useRoutes } from "vuepress/client";

interface ReferenceItem {
  id: number;
  path: string;
  routePath: string;
  title: string;
  section?: string;
  snippet?: string;
  isInternal: boolean;
}

interface RawApiSource {
  id?: number;
  title?: string;
  section?: string;
  path?: string;
  source?: string;
  snippet?: string;
}

interface ChatMessage {
  role: "user" | "assistant";
  text: string;
  references?: ReferenceItem[];
  isAI?: boolean;
  isStreaming?: boolean;
}

const AI_API_BASE = import.meta.env.VITE_AI_API_BASE || "https://wikiapi.tgnav.org";
const AI_STREAM_URL = `${AI_API_BASE}/ask/stream`;
const AI_FALLBACK_URL = `${AI_API_BASE}/ask`;

const router = useRouter();
const routes = useRoutes();

const question = ref("");
const conversationAreaRef = ref<HTMLElement | null>(null);
const conversation = ref<ChatMessage[]>([
  {
    role: "assistant",
    text: "您好！我是 TGwikiAI，基于 TGwiki 文档内容为您提供解答。请问有什么可以帮助到您？",
    isAI: false,
  },
]);
const isLoading = ref(false);
const isStreaming = ref(false);
const selectedCitation = ref<{ msgIndex: number; id: number } | null>(null);
const hoveredCitation = ref<{ msgIndex: number; id: number } | null>(null);

const MAX_QUESTION_LENGTH = 100;
const isBusy = computed(() => isLoading.value || isStreaming.value);

const PROMPT_GROUPS: string[][] = [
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
const promptGroupIndex = ref(0);
const currentPrompts = computed(() => PROMPT_GROUPS[promptGroupIndex.value]);

const rotatePrompts = () => {
  promptGroupIndex.value = (promptGroupIndex.value + 1) % PROMPT_GROUPS.length;
};

const selectPrompt = (promptText: string) => {
  if (isBusy.value) return;
  question.value = promptText;
  submitQuestion();
};

const handlePromptsWheel = (event: WheelEvent) => {
  const el = event.currentTarget as HTMLElement | null;
  if (!el || el.scrollWidth <= el.clientWidth) return;
  if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
    event.preventDefault();
    el.scrollLeft += event.deltaY;
  }
};

const THINKING_STEPS = [
  "正在检索 TGwiki 文档...",
  "正在整理相关答案...",
];
const thinkingStepIndex = ref(0);
const currentThinkingText = computed(() => THINKING_STEPS[thinkingStepIndex.value]);

let thinkingTimer: number | null = null;

const cleanSnippetText = (raw?: string): string => {
  if (!raw) return "";
  return raw
    .replace(/\\([~*_`#[\]])/g, "$1")
    .replace(/~~([^~]+)~~/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
};

/**
 * 将路径字符串（如 /limit.html#账号 或 wiki_docs/src/limit.md）规范化为引用条目
 */
const normalizeDocSource = (
  rawInput: string,
  fallbackId: number,
  extraMeta?: { title?: string; section?: string; snippet?: string }
): ReferenceItem | null => {
  const cleaned = rawInput.trim().replace(/^[-*+]\s+/, "").trim();
  if (!cleaned) return null;

  let labelFromMd = "";
  let target = cleaned;

  const mdLinkMatch = cleaned.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
  if (mdLinkMatch) {
    labelFromMd = mdLinkMatch[1].trim();
    target = mdLinkMatch[2].trim();
  }

  target = target.replace(/^<|>$/g, "").trim();
  if (!target) return null;

  if (/^https?:\/\//i.test(target)) {
    try {
      const parsed = new URL(target);
      if (parsed.hostname === "wiki.tgnav.org") {
        target = parsed.pathname + parsed.hash;
      } else {
        return {
          id: fallbackId,
          path: target,
          routePath: target,
          title: extraMeta?.title || labelFromMd || parsed.hostname + parsed.pathname,
          section: extraMeta?.section || undefined,
          snippet: cleanSnippetText(extraMeta?.snippet),
          isInternal: false,
        };
      }
    } catch {
      return null;
    }
  }

  const hashIndex = target.indexOf("#");
  const hashPart = hashIndex >= 0 ? target.slice(hashIndex) : "";
  const rawPath = (hashIndex >= 0 ? target.slice(0, hashIndex) : target)
    .replace(/\\/g, "/")
    .replace(/^(?:\.?\/)?(?:wiki_docs\/)?(?:src\/)?/, "")
    .replace(/^\/+/, "");

  if (!rawPath) {
    return {
      id: fallbackId,
      path: "/" + hashPart,
      routePath: "/",
      title:
        extraMeta?.title ||
        (routes.value["/"]?.meta?.title as string) ||
        labelFromMd ||
        "主页",
      section: extraMeta?.section || undefined,
      snippet: cleanSnippetText(extraMeta?.snippet),
      isInternal: true,
    };
  }

  let routePath = rawPath;
  if (/^(?:README|index)\.md$/i.test(routePath)) {
    routePath = "/";
  } else if (/\/(?:README|index)\.md$/i.test(routePath)) {
    routePath = "/" + routePath.replace(/\/(?:README|index)\.md$/i, "/");
  } else if (/\.md$/i.test(routePath)) {
    routePath = "/" + routePath.replace(/\.md$/i, ".html");
  } else {
    routePath = "/" + routePath;
  }

  const matchedRoute = routes.value[routePath];
  const resolvedTitle =
    (matchedRoute?.meta?.title as string | undefined)?.trim() ||
    extraMeta?.title?.trim() ||
    labelFromMd ||
    routePath.replace(/^\//, "").replace(/\.html$/, "") ||
    "主页";

  return {
    id: fallbackId,
    path: routePath + hashPart,
    routePath,
    title: resolvedTitle,
    section: extraMeta?.section?.trim() || undefined,
    snippet: cleanSnippetText(extraMeta?.snippet),
    isInternal: true,
  };
};

/**
 * 规范化新版后端返回的结构化 sources 数组
 */
const normalizeApiSources = (rawSources: unknown): ReferenceItem[] => {
  if (!Array.isArray(rawSources)) return [];
  const result: ReferenceItem[] = [];
  const seenPaths = new Set<string>();

  for (let i = 0; i < rawSources.length; i++) {
    const entry = rawSources[i];
    if (typeof entry === "string") {
      const item = normalizeDocSource(entry, result.length + 1);
      if (item && !seenPaths.has(item.path)) {
        seenPaths.add(item.path);
        result.push(item);
      }
      continue;
    }

    if (entry && typeof entry === "object") {
      const obj = entry as RawApiSource;
      const target = (obj.path || obj.source || "").trim();
      if (!target) continue;
      const id =
        typeof obj.id === "number" && Number.isFinite(obj.id) && obj.id > 0
          ? obj.id
          : result.length + 1;
      const item = normalizeDocSource(target, id, {
        title: obj.title,
        section: obj.section,
        snippet: obj.snippet,
      });
      if (item && !seenPaths.has(item.path)) {
        seenPaths.add(item.path);
        result.push(item);
      }
    }
  }

  return result;
};

/**
 * 从回答文本中兼容解析旧版末尾参考文档列表，并与结构化 sources 合并去重
 */
const parseAnswerAndReferences = (
  rawAnswer: string,
  extraSources?: unknown
): { text: string; references: ReferenceItem[] } => {
  const structured = normalizeApiSources(extraSources);
  let bodyText = rawAnswer || "";

  const refBlockRegex =
    /(?:\r?\n){1,2}(?:---+\r?\n)?(?:📚\s*)?参考文档(?:链接)?[：:]\s*\r?\n([\s\S]+)$/;
  const match = bodyText.match(refBlockRegex);

  if (match) {
    bodyText = bodyText.slice(0, match.index).trimEnd();
    if (structured.length === 0) {
      const legacyItems: ReferenceItem[] = [];
      const seen = new Set<string>();
      const lines = match[1].split(/\r?\n/);
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        const itemMatch = trimmed.match(/^(?:[-*+]|\d+\.)\s+(.+)$/);
        const item = normalizeDocSource(
          itemMatch ? itemMatch[1] : trimmed,
          legacyItems.length + 1
        );
        if (item && !seen.has(item.path)) {
          seen.add(item.path);
          legacyItems.push(item);
        }
      }
      return { text: bodyText, references: legacyItems };
    }
  }

  return { text: bodyText, references: structured };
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

const clearSelectedCitation = () => {
  selectedCitation.value = null;
  if (typeof document !== "undefined") {
    document
      .querySelectorAll(".ai-assistant-container .citation-trigger.is-active")
      .forEach((el) => el.classList.remove("is-active"));
  }
};

const openReferenceLink = (refItem: ReferenceItem) => {
  if (refItem.isInternal) {
    router.push(refItem.path);
  } else {
    window.open(refItem.path, "_blank", "noopener,noreferrer");
  }
};

/**
 * 兜底非流式请求
 */
const requestFallbackAsk = async (userQuestion: string) => {
  const response = await fetch(AI_FALLBACK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question: userQuestion }),
  });

  if (!response.ok) {
    throw new Error(`API 错误：${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  const rawAnswer = data.answer || "出现问题：服务接口返回的数据格式不正确。";
  return parseAnswerAndReferences(rawAnswer, data.sources ?? data.references);
};

/**
 * 优先调用 /ask/stream SSE 流式接口，失败且未产出正文时自动回退 /ask
 */
const submitQuestion = async () => {
  const userQuestion = question.value.trim().slice(0, MAX_QUESTION_LENGTH);
  if (!userQuestion || isBusy.value) return;

  selectedCitation.value = null;
  question.value = "";
  thinkingStepIndex.value = 0;
  isLoading.value = true;
  isStreaming.value = false;
  conversation.value.push({ role: "user", text: userQuestion });
  await scrollToBottom();

  let assistantIndex = -1;
  let receivedAnyContent = false;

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
      body: JSON.stringify({ question: userQuestion }),
    });

    if (!response.ok || !response.body) {
      throw new Error(`流式接口不可用：${response.status} ${response.statusText}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";
    let finalizedByEvent = false;

    const handleSsePayload = async (jsonStr: string) => {
      const payload = JSON.parse(jsonStr);
      if (payload.error) {
        throw new Error(String(payload.error));
      }

      if (typeof payload.content === "string" && payload.content.length > 0) {
        receivedAnyContent = true;
        const msg = ensureStreamingMessage();
        msg.text += payload.content;
        await scrollToBottom();
      }

      if (payload.final && typeof payload.final === "object") {
        receivedAnyContent = true;
        finalizedByEvent = true;
        const msg = ensureStreamingMessage();
        const parsed = parseAnswerAndReferences(
          String(payload.final.answer ?? msg.text),
          payload.final.sources
        );
        msg.text = parsed.text;
        msg.references = parsed.references;
      } else if (Array.isArray(payload.sources) && assistantIndex !== -1 && !finalizedByEvent) {
        conversation.value[assistantIndex].references = normalizeApiSources(payload.sources);
      }
    };

    while (true) {
      const { value, done } = await reader.read();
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
    if (tail) {
      for (const line of tail.split(/\r?\n/)) {
        if (!line.startsWith("data:")) continue;
        const dataStr = line.slice(5).trim();
        if (dataStr) await handleSsePayload(dataStr);
      }
    }

    if (assistantIndex !== -1) {
      const msg = conversation.value[assistantIndex];
      msg.isStreaming = false;
      if (!finalizedByEvent) {
        const parsed = parseAnswerAndReferences(msg.text, msg.references);
        msg.text = parsed.text;
        msg.references = parsed.references;
      }
    } else {
      throw new Error("流式响应未返回有效内容");
    }
  } catch (streamError) {
    if (!receivedAnyContent) {
      try {
        const parsed = await requestFallbackAsk(userQuestion);
        conversation.value.push({
          role: "assistant",
          text: parsed.text,
          references: parsed.references,
          isAI: true,
          isStreaming: false,
        });
      } catch (fallbackError) {
        const message =
          fallbackError instanceof Error
            ? fallbackError.message
            : String(fallbackError);
        conversation.value.push({
          role: "assistant",
          text: `抱歉，尝试连接 TGwikiAI 时出错。错误信息：${message}。请检查您的网络环境或稍后重试。`,
          isAI: false,
        });
      }
    } else if (assistantIndex !== -1) {
      conversation.value[assistantIndex].isStreaming = false;
      const errMsg = streamError instanceof Error ? streamError.message : String(streamError);
      conversation.value[assistantIndex].text += `\n\n（流式连接中断：${errMsg}）`;
    }
  } finally {
    isLoading.value = false;
    isStreaming.value = false;
    await scrollToBottom();
  }
};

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
    selectedCitation.value = null;
    router.push(internalPath);
  }
};

const handleContentMouseOver = (event: MouseEvent, msgIndex: number) => {
  if (isTouchDevice()) return;
  const target = event.target as HTMLElement | null;
  const citationBtn = target?.closest(".citation-trigger") as HTMLElement | null;
  if (!citationBtn) return;
  const id = Number(citationBtn.getAttribute("data-citation-id"));
  if (Number.isFinite(id)) {
    hoveredCitation.value = { msgIndex, id };
  }
};

const handleContentMouseOut = (event: MouseEvent) => {
  const target = event.target as HTMLElement | null;
  if (target?.closest(".citation-trigger")) {
    hoveredCitation.value = null;
  }
};

const handleDocumentClick = (event: MouseEvent) => {
  if (!selectedCitation.value) return;
  const target = event.target as HTMLElement | null;
  if (target?.closest(".citation-trigger")) {
    return;
  }
  clearSelectedCitation();
};

const handleKeydown = (event: KeyboardEvent) => {
  if (event.key === "Escape" && selectedCitation.value) {
    clearSelectedCitation();
  }
};

onMounted(() => {
  document.addEventListener("click", handleDocumentClick);
  document.addEventListener("keydown", handleKeydown);
  thinkingTimer = window.setInterval(() => {
    if (isLoading.value) {
      thinkingStepIndex.value = (thinkingStepIndex.value + 1) % THINKING_STEPS.length;
    }
  }, 2400);
});

onUnmounted(() => {
  document.removeEventListener("click", handleDocumentClick);
  document.removeEventListener("keydown", handleKeydown);
  if (thinkingTimer !== null) {
    window.clearInterval(thinkingTimer);
    thinkingTimer = null;
  }
});

const escapeHtml = (str: string): string =>
  str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const buildCitationButtonHtml = (
  msgIndex: number,
  refItem: ReferenceItem
): string => {
  const label = refItem.section
    ? `${refItem.title} · ${refItem.section}`
    : refItem.title;
  return `<sup class="citation-sup"><button type="button" class="citation-trigger" data-msg-index="${msgIndex}" data-citation-id="${refItem.id}" aria-label="查看引用 ${refItem.id}：${escapeHtml(label)}" title="${escapeHtml(label)}">${refItem.id}</button></sup>`;
};

const parseInline = (
  str: string,
  msgIndex: number,
  refById: Map<number, ReferenceItem>
): string => {
  const tokens: string[] = [];
  const stash = (html: string): string => {
    const index = tokens.length;
    tokens.push(html);
    return `\u0000T${index}\u0000`;
  };

  // 1. 提取行内代码与标准 Markdown 链接，避免内容被后续正则破坏
  let res = str.replace(/`([^`]+)`/g, (_m, code: string) =>
    stash(`<code class="inline-code">${escapeHtml(code)}</code>`)
  );

  res = res.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label: string, rawHref: string) => {
    const trimmedHref = rawHref.trim();
    if (/^(?:javascript|data|vbscript):/i.test(trimmedHref)) {
      return escapeHtml(label);
    }

    const isRelativeOrWikiDoc =
      trimmedHref.startsWith("/") ||
      trimmedHref.endsWith(".md") ||
      trimmedHref.includes("wiki_docs/") ||
      trimmedHref.startsWith("https://wiki.tgnav.org");

    if (isRelativeOrWikiDoc) {
      const normalized = normalizeDocSource(`[${label}](${trimmedHref})`, 0);
      if (normalized && normalized.isInternal) {
        return stash(
          `<a href="${escapeHtml(normalized.path)}" data-internal-path="${escapeHtml(
            normalized.path
          )}" class="markdown-link">${escapeHtml(label)}</a>`
        );
      }
    }

    return stash(
      `<a href="${escapeHtml(
        trimmedHref
      )}" target="_blank" rel="noopener noreferrer" class="markdown-link">${escapeHtml(
        label
      )}</a>`
    );
  });

  // 2. 仅将存在于 refById 中的合法数字角标替换为可点击上标按钮
  if (refById.size > 0) {
    res = res.replace(/\[(\d+(?:\s*[,，、]\s*\d+)*)\]/g, (full, inner: string) => {
      const ids = inner
        .split(/[,，、]/)
        .map((n) => Number(n.trim()))
        .filter((n) => Number.isInteger(n));
      if (ids.length === 0 || !ids.every((id) => refById.has(id))) {
        return full;
      }
      return ids.map((id) => stash(buildCitationButtonHtml(msgIndex, refById.get(id)!))).join("");
    });
  }

  res = escapeHtml(res);

  // 3. 粗体、斜体与删除线
  res = res.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  res = res.replace(/__([^_]+)__/g, "<strong>$1</strong>");
  res = res.replace(/~~([^~]+)~~/g, "<del>$1</del>");
  res = res.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  res = res.replace(/(^|\s)_([^_]+)_(?=\s|$|[.,!?;:，。！？；：])/g, "$1<em>$2</em>");

  // 4. 还原占位符
  res = res.replace(/\u0000T(\d+)\u0000/g, (_m, idx: string) => tokens[Number(idx)] ?? "");
  return res;
};

const splitTableRow = (rowLine: string): string[] => {
  const trimmed = rowLine.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((cell) => cell.trim());
};

const isTableSeparatorRow = (rowLine: string): boolean => {
  const trimmed = rowLine.trim();
  if (!trimmed.includes("|") && !/^:?-{3,}:?$/.test(trimmed)) return false;
  const cells = splitTableRow(trimmed);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
};

const parseTableAlignments = (separatorLine: string): Array<"left" | "center" | "right" | ""> =>
  splitTableRow(separatorLine).map((cell) => {
    const startsColon = cell.startsWith(":");
    const endsColon = cell.endsWith(":");
    if (startsColon && endsColon) return "center";
    if (endsColon) return "right";
    if (startsColon) return "left";
    return "";
  });

const parseMarkdownBlocks = (
  blockText: string,
  msgIndex: number,
  refById: Map<number, ReferenceItem>
): string => {
  const lines = blockText.split(/\r?\n/);
  const result: string[] = [];
  let inList = false;
  let listType = "";
  let inBlockquote = false;

  const closeList = () => {
    if (inList) {
      result.push(`</${listType}>`);
      inList = false;
      listType = "";
    }
  };

  const closeBlockquote = () => {
    if (inBlockquote) {
      result.push("</blockquote>");
      inBlockquote = false;
    }
  };

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];
    const trimmed = line.trim();

    if (
      trimmed.includes("|") &&
      idx + 1 < lines.length &&
      isTableSeparatorRow(lines[idx + 1])
    ) {
      closeList();
      closeBlockquote();
      const headers = splitTableRow(line);
      const alignments = parseTableAlignments(lines[idx + 1]);
      const colCount = headers.length;
      const thHtml = headers
        .map((cell, cIdx) => {
          const align = alignments[cIdx];
          const alignAttr = align ? ` style="text-align:${align}"` : "";
          return `<th${alignAttr}>${parseInline(cell, msgIndex, refById)}</th>`;
        })
        .join("");

      const bodyRows: string[] = [];
      let rowIdx = idx + 2;
      while (rowIdx < lines.length && lines[rowIdx].trim().includes("|")) {
        const rowCells = splitTableRow(lines[rowIdx]);
        const tds: string[] = [];
        for (let c = 0; c < colCount; c++) {
          const align = alignments[c];
          const alignAttr = align ? ` style="text-align:${align}"` : "";
          tds.push(
            `<td${alignAttr}>${parseInline(rowCells[c] ?? "", msgIndex, refById)}</td>`
          );
        }
        bodyRows.push(`<tr>${tds.join("")}</tr>`);
        rowIdx++;
      }

      result.push(
        `<div class="markdown-table-wrap"><table class="markdown-table"><thead><tr>${thHtml}</tr></thead>${
          bodyRows.length > 0 ? `<tbody>${bodyRows.join("")}</tbody>` : ""
        }</table></div>`
      );
      idx = rowIdx - 1;
      continue;
    }

    if (/^---+$/.test(trimmed) || /^\*\*\*+$/.test(trimmed)) {
      closeList();
      closeBlockquote();
      result.push('<hr class="markdown-hr" />');
      continue;
    }

    const quoteMatch = line.match(/^\s*>\s?(.*)$/);
    if (quoteMatch) {
      closeList();
      if (!inBlockquote) {
        result.push('<blockquote class="markdown-blockquote">');
        inBlockquote = true;
      }
      if (quoteMatch[1].trim()) {
        result.push(`<p>${parseInline(quoteMatch[1], msgIndex, refById)}</p>`);
      }
      continue;
    }
    closeBlockquote();

    const ulMatch = line.match(/^\s*[-*+]\s+(.+)$/);
    if (ulMatch) {
      if (!inList || listType !== "ul") {
        closeList();
        result.push('<ul class="markdown-ul">');
        inList = true;
        listType = "ul";
      }
      result.push(
        `<li class="markdown-li">${parseInline(ulMatch[1], msgIndex, refById)}</li>`
      );
      continue;
    }

    const olMatch = line.match(/^\s*(\d+)\.\s+(.+)$/);
    if (olMatch) {
      if (!inList || listType !== "ol") {
        closeList();
        result.push('<ol class="markdown-ol">');
        inList = true;
        listType = "ol";
      }
      result.push(
        `<li class="markdown-li">${parseInline(olMatch[2], msgIndex, refById)}</li>`
      );
      continue;
    }

    closeList();

    if (trimmed === "") {
      continue;
    }

    const headerMatch = line.match(/^(#{1,6})\s+(.+)$/);
    if (headerMatch) {
      const level = headerMatch[1].length;
      result.push(
        `<h${level} class="markdown-h${level}">${parseInline(
          headerMatch[2],
          msgIndex,
          refById
        )}</h${level}>`
      );
      continue;
    }

    result.push(
      `<p class="markdown-para">${parseInline(line, msgIndex, refById)}</p>`
    );
  }

  closeList();
  closeBlockquote();

  return result.join("\n");
};

const STREAMING_CURSOR_HTML =
  '<span class="streaming-cursor" aria-hidden="true"></span>';

const appendStreamingCursor = (html: string): string => {
  if (!html) return STREAMING_CURSOR_HTML;
  const lastBlockClose = html.match(
    /(<\/(?:p|li|h[1-6]|td|th|blockquote)>)([\s\S]*)$/
  );
  if (lastBlockClose && typeof lastBlockClose.index === "number") {
    const insertPos = lastBlockClose.index;
    return `${html.slice(0, insertPos)}${STREAMING_CURSOR_HTML}${html.slice(insertPos)}`;
  }
  return `${html}${STREAMING_CURSOR_HTML}`;
};

const formatMessage = (
  text: string,
  msgIndex: number,
  references?: ReferenceItem[],
  streaming = false
): string => {
  if (!text) return streaming ? STREAMING_CURSOR_HTML : "";
  const refById = new Map<number, ReferenceItem>();
  if (references) {
    for (const refItem of references) {
      refById.set(refItem.id, refItem);
    }
  }

  const trimmedText = text.trim();
  const parts = trimmedText.split("```");
  let htmlResult = "";

  for (let i = 0; i < parts.length; i++) {
    if (i % 2 === 1) {
      const part = parts[i];
      const firstNewline = part.indexOf("\n");
      let lang = "";
      let code = part;
      if (firstNewline !== -1) {
        lang = part.substring(0, firstNewline).trim();
        code = part.substring(firstNewline + 1);
      }
      const safeLang = lang.replace(/[^a-zA-Z0-9_-]/g, "");
      const displayLang = safeLang || "code";
      htmlResult += `<div class="code-block-wrapper"><div class="code-block-header"><span class="code-block-lang">${displayLang}</span><button type="button" class="code-copy-btn" aria-label="复制代码"><svg class="code-copy-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2" ry="2" /><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" /></svg><span class="code-copy-label">复制</span></button></div><pre class="code-block${
        safeLang ? " lang-" + safeLang : ""
      }"><code>${escapeHtml(code.trim())}</code></pre></div>`;
    } else {
      htmlResult += parseMarkdownBlocks(parts[i], msgIndex, refById);
    }
  }

  return streaming ? appendStreamingCursor(htmlResult) : htmlResult;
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
</script>

<template>
  <div class="ai-assistant-container">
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
        <h1 class="assistant-title">TGwikiAI（测试版）</h1>
        <p class="assistant-subtitle">基于 TGwiki 文档内容训练的智能助手</p>
      </div>
    </div>

    <div
      ref="conversationAreaRef"
      class="conversation-area"
    >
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
              v-html="formatMessage(msg.text, index, msg.references, Boolean(msg.isStreaming))"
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
                  <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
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
                      { 'is-highlighted': isReferenceHighlighted(index, refItem.id) },
                    ]"
                    :title="refItem.path"
                  >
                    <span class="reference-index">{{ refItem.id }}</span>
                    <span class="reference-link-text">
                      {{ refItem.title }}
                      <template v-if="refItem.section"> · {{ refItem.section }}</template>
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
                      { 'is-highlighted': isReferenceHighlighted(index, refItem.id) },
                    ]"
                    :title="refItem.path"
                  >
                    <span class="reference-index">{{ refItem.id }}</span>
                    <span class="reference-link-text">
                      {{ refItem.title }}
                      <template v-if="refItem.section"> · {{ refItem.section }}</template>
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

          <em v-if="msg.role === 'assistant' && msg.isAI && !msg.isStreaming" class="ai-disclaimer">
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

      <div v-if="isLoading" class="message-wrapper assistant-wrapper loading-wrapper">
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
          :maxlength="MAX_QUESTION_LENGTH"
          :disabled="isBusy"
          placeholder="向 TGwikiAI 提问..."
          @keyup.enter="submitQuestion"
        />
        <span
          v-if="question.length > 0"
          class="input-char-count"
          :class="{ 'is-limit': question.length >= MAX_QUESTION_LENGTH }"
        >
          {{ question.length }}/{{ MAX_QUESTION_LENGTH }}
        </span>
        <button
          type="button"
          class="send-button"
          :disabled="isBusy || !question.trim()"
          aria-label="发送"
          @click="submitQuestion"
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
      <div class="input-footer">
        TGwikiAI 可能会犯错。回答仅供参考，请以文档为准。
      </div>
    </div>
  </div>
</template>

<style scoped>
.ai-assistant-container,
.ai-assistant-container * {
  box-sizing: border-box;
}

.ai-assistant-container {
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

/* 头部样式 */
.ai-assistant-container .assistant-header {
  display: flex;
  align-items: center;
  gap: 0.875rem;
  padding-bottom: 0.875rem;
  border-bottom: 1px solid var(--vp-c-divider);
  flex-shrink: 0;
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

.ai-assistant-container .header-svg-icon {
  width: 24px;
  height: 24px;
}

.ai-assistant-container .header-info {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  min-width: 0;
}

.ai-assistant-container .assistant-title {
  margin: 0;
  font-size: 1.2rem;
  font-weight: 600;
  line-height: 1.3;
  color: var(--vp-c-text);
  text-align: left;
}

.ai-assistant-container .assistant-subtitle {
  margin: 0;
  font-size: 0.825rem;
  color: var(--vp-c-text-mute);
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

.ai-assistant-container .avatar-icon {
  width: 18px;
  height: 18px;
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
  transition: background-color 0.18s ease, border-color 0.18s ease, color 0.18s ease;
}

.ai-assistant-container .markdown-content :deep(.citation-trigger:hover),
.ai-assistant-container .markdown-content :deep(.citation-trigger:focus-visible),
.ai-assistant-container .markdown-content :deep(.citation-trigger.is-active) {
  background-color: var(--vp-c-accent-bg);
  border-color: var(--vp-c-accent-bg);
  color: var(--vp-c-accent-text);
  outline: none;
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
  transition: border-color 0.2s ease, background-color 0.2s ease, color 0.2s ease;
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

/* 思考加载状态（Google AI Mode 风格） */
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
  border-top-color: #4285f4;
  border-right-color: #7c6aef;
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
    rgb(66 133 244 / 10%) 0%,
    rgb(66 133 244 / 22%) 40%,
    rgb(124 106 239 / 16%) 60%,
    rgb(66 133 244 / 10%) 100%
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
  transition: border-color 0.18s ease, background-color 0.18s ease, color 0.18s ease;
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

.ai-assistant-container .send-icon {
  width: 15px;
  height: 15px;
  transform: translate(1px, -1px);
}

.ai-assistant-container .send-button:disabled .send-icon {
  transform: none;
}

.ai-assistant-container .input-footer {
  font-size: 0.75rem;
  color: var(--vp-c-text-subtle);
  text-align: center;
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
  transition: background-color 0.18s ease, border-color 0.18s ease, color 0.18s ease;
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
    gap: 0.55rem;
  }

  .ai-assistant-container .avatar {
    width: 30px;
    height: 30px;
  }

  .ai-assistant-container .avatar-icon {
    width: 15px;
    height: 15px;
  }

  .ai-assistant-container .message-bubble-container {
    max-width: calc(100% - 2.45rem);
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
}
</style>
