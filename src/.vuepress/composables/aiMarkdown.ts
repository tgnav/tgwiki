export interface ReferenceItem {
  id: number;
  path: string;
  routePath: string;
  title: string;
  section?: string;
  snippet?: string;
  isInternal: boolean;
}

export interface RawApiSource {
  id?: number;
  title?: string;
  section?: string;
  path?: string;
  source?: string;
  snippet?: string;
}

export type RouteMetaMap = Record<string, { meta?: Record<string, unknown> } | undefined>;

export const STREAMING_CURSOR_HTML =
  '<span class="streaming-cursor" aria-hidden="true"></span>';

export const cleanSnippetText = (raw?: string): string => {
  if (!raw) return "";
  return raw
    .replace(/\\([~*_`#[\]])/g, "$1")
    .replace(/~~([^~]+)~~/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
};

export const escapeHtml = (str: string): string =>
  str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/**
 * 将路径字符串（如 /limit.html#账号 或 wiki_docs/src/limit.md）规范化为引用条目
 */
export const normalizeDocSource = (
  rawInput: string,
  fallbackId: number,
  routesMap: RouteMetaMap,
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
        (routesMap["/"]?.meta?.title as string) ||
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

  const matchedRoute = routesMap[routePath];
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
export const normalizeApiSources = (
  rawSources: unknown,
  routesMap: RouteMetaMap
): ReferenceItem[] => {
  if (!Array.isArray(rawSources)) return [];
  const result: ReferenceItem[] = [];
  const seenPaths = new Set<string>();

  for (let i = 0; i < rawSources.length; i++) {
    const entry = rawSources[i];
    if (typeof entry === "string") {
      const item = normalizeDocSource(entry, result.length + 1, routesMap);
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
      const item = normalizeDocSource(target, id, routesMap, {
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
export const parseAnswerAndReferences = (
  rawAnswer: string,
  routesMap: RouteMetaMap,
  extraSources?: unknown
): { text: string; references: ReferenceItem[] } => {
  const structured = normalizeApiSources(extraSources, routesMap);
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
          legacyItems.length + 1,
          routesMap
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

const buildCitationButtonHtml = (
  msgIndex: number,
  refItem: ReferenceItem
): string => {
  const label = refItem.section
    ? `${refItem.title} · ${refItem.section}`
    : refItem.title;
  return `<sup class="citation-sup"><button type="button" class="citation-trigger" data-msg-index="${msgIndex}" data-citation-id="${refItem.id}" aria-label="查看引用 ${refItem.id}：${escapeHtml(label)}">${refItem.id}</button></sup>`;
};

const parseInline = (
  str: string,
  msgIndex: number,
  refById: Map<number, ReferenceItem>,
  routesMap: RouteMetaMap
): string => {
  const tokens: string[] = [];
  const stash = (html: string): string => {
    const index = tokens.length;
    tokens.push(html);
    return `\u0000T${index}\u0000`;
  };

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
      const normalized = normalizeDocSource(`[${label}](${trimmedHref})`, 0, routesMap);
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

  res = res.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  res = res.replace(/__([^_]+)__/g, "<strong>$1</strong>");
  res = res.replace(/~~([^~]+)~~/g, "<del>$1</del>");
  res = res.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  res = res.replace(/(^|\s)_([^_]+)_(?=\s|$|[.,!?;:，。！？；：])/g, "$1<em>$2</em>");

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

const parseTableAlignments = (
  separatorLine: string
): Array<"left" | "center" | "right" | ""> =>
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
  refById: Map<number, ReferenceItem>,
  routesMap: RouteMetaMap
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
          return `<th${alignAttr}>${parseInline(cell, msgIndex, refById, routesMap)}</th>`;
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
            `<td${alignAttr}>${parseInline(rowCells[c] ?? "", msgIndex, refById, routesMap)}</td>`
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
        result.push(`<p>${parseInline(quoteMatch[1], msgIndex, refById, routesMap)}</p>`);
      }
      continue;
    }
    closeBlockquote();

    if (trimmed === "") {
      continue;
    }

    const ulMatch = line.match(/^\s*[-*+]\s+(.+)$/);
    if (ulMatch) {
      if (!inList || listType !== "ul") {
        closeList();
        result.push('<ul class="markdown-ul">');
        inList = true;
        listType = "ul";
      }
      result.push(
        `<li class="markdown-li">${parseInline(ulMatch[1], msgIndex, refById, routesMap)}</li>`
      );
      continue;
    }

    const olMatch = line.match(/^\s*(\d+)\.\s+(.+)$/);
    if (olMatch) {
      if (!inList || listType !== "ol") {
        closeList();
        const startNum = Number(olMatch[1]);
        result.push(
          Number.isInteger(startNum) && startNum > 1
            ? `<ol class="markdown-ol" start="${startNum}">`
            : '<ol class="markdown-ol">'
        );
        inList = true;
        listType = "ol";
      }
      result.push(
        `<li class="markdown-li">${parseInline(olMatch[2], msgIndex, refById, routesMap)}</li>`
      );
      continue;
    }

    closeList();

    const headerMatch = line.match(/^(#{1,6})\s+(.+)$/);
    if (headerMatch) {
      const level = headerMatch[1].length;
      result.push(
        `<h${level} class="markdown-h${level}">${parseInline(
          headerMatch[2],
          msgIndex,
          refById,
          routesMap
        )}</h${level}>`
      );
      continue;
    }

    result.push(
      `<p class="markdown-para">${parseInline(line, msgIndex, refById, routesMap)}</p>`
    );
  }

  closeList();
  closeBlockquote();

  return result.join("\n");
};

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

export const formatMessage = (
  text: string,
  msgIndex: number,
  routesMap: RouteMetaMap,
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
      htmlResult += parseMarkdownBlocks(parts[i], msgIndex, refById, routesMap);
    }
  }

  return streaming ? appendStreamingCursor(htmlResult) : htmlResult;
};
