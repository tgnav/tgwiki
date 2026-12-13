---
title: 内置AI与Cocoon
description: 介绍 Telegram 基于去中心化隐私计算网络 Cocoon 提供的原生 AI 功能，包括 AI 文本编辑器、自定义 AI 风格、长文摘要、AI 群守卫与访客 AI 机器人。
head:
  - - meta
    - name: keywords
      content: Telegram AI,Telegram Cocoon,Telegram AI编辑器,Telegram AI摘要,Telegram AI群守卫,Telegram Guest Bot,TG AI,电报AI
---

自 2026 年起，Telegram 陆续将一系列原生 AI 能力深度集成到客户端与机器人生态中，其核心运算依托 Telegram 的去中心化隐私计算网络 **Cocoon** 运行。

::: info

本页介绍的是 **Telegram 客户端与平台内置的官方 AI 功能**；如果您要使用本站提供的文档问答助手，请前往 [TGwikiAI](./ai.html)。

:::

## Cocoon 隐私 AI 网络

**Cocoon** 是 Telegram 推出的去中心化隐私计算网络，结合可信执行环境（TEE）与 TON 生态运行开源 AI 模型。当您使用消息改写、长文摘要、海量贴纸检索等内置 AI 功能时，请求在受保护的机密计算环境中处理，官方声明不会保留或读取用户原始聊天数据。

## AI 文本编辑器与自定义风格

在聊天输入框中输入超过 `3` 行文字时，发送箭头上方会出现 `Ai` 图标（位于输入框扩展按钮旁），点击即可直接对当前文本进行 AI 处理：

- **语法修正与精简**：自动修正拼写、语法错误或一键精简表达。
- **一键翻译并改写**：支持在翻译成目标语言的同时叠加语气风格，内置风格包括 `Formal（正式）`、`Short（简短）`、`Tribal`、`Corp（职场）`、`Zen`、`Biblical`、`Viking` 等。
- **自定义 AI 风格（Custom AI Styles）**：2026 年 5 月起，任何用户都可以在 AI 文本编辑器的 `Style（风格）` 标签页中点击 `Create（创建）` 编写自己的提示词（Prompt）模板，并生成可分享链接供团队或社群成员一键导入使用。

::: details 操作演示（AI 文本编辑器）

<DemoVideo src="/assets/demo/ai-editor.mp4" vtt="/assets/demo/ai-editor.vtt" caption="输入框 AI 文本编辑器：纠错、翻译与改写风格演示" />

:::

::: details 操作演示（自定义 AI 风格与分享）

<DemoVideo src="/assets/demo/custom-ai-styles.mp4" vtt="/assets/demo/custom-ai-styles.vtt" caption="自定义 AI 改写风格模板创建与链接分享演示" />

:::

## AI 摘要（AI Summaries）

对于较长的频道推文与即时预览（Instant View）文章，Telegram 提供了隐私保护的 **AI 摘要**功能，帮助用户快速提炼文章核心要点，无需逐字通读全文。

## 访客 AI 机器人（Guest Bots）

2026 年 5 月起，支持访客模式（Guest Mode）的 AI 机器人与自动化工具不再必须提前拉入群组才能使用：

- **任意对话随叫随到**：在任意私聊或群组中直接输入 `@机器人用户名` 提及该机器人，即可就地获得回答、事实核查、图文生成或自动化处理结果。
- **隐私边界保护**：访客机器人**仅能读取被 `@` 的那条消息及其直接关联的回复消息**，无法查看群成员列表，也无法读取对话中的其他历史消息。

::: details 操作演示（访客 AI 机器人）

<DemoVideo src="/assets/demo/guest-bots.mp4" vtt="/assets/demo/guest-bots.vtt" caption="访客 AI 机器人（Guest Bots）：无需入群直接 @ 响应" />

:::

## AI 群守卫（AI Guardians）

2026 年 6 月起，群组管理员可以将支持审核能力的 AI 机器人设为管理员（`Guardian Bots`），用于在成员正式进群或发言前进行智能筛查：

- 自动处理加群申请（`Join Requests`），结合灵活的小程序交互界面进行问答或人机验证。
- 对进群后的违规发言进行自动化巡检与拦截。

::: details 操作演示（AI 群守卫）

<DemoVideo src="/assets/demo/ai-guardians.mp4" vtt="/assets/demo/ai-guardians.vtt" caption="AI 群守卫（Guardian Bots）：自动筛查入群申请与发言" />

:::

::: tip

如果您希望将自己的机器人接入上述 AI 交互能力（如流式输出、Bot 间通信、访客模式或富文本排版），请参阅 [创建机器人](./createrobot.html) 与 [Telegram Serverless](./serverless.html)。

:::
