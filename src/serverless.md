---
title: Telegram Serverless
description: Telegram Serverless（tgcloud）是官方推出的无服务器托管平台，开发者可直接用 JavaScript 部署 Bot 后端、内置 SQLite/KV 数据库、定时任务与 Mini App 前端，无需自购服务器。
head:
  - - meta
    - name: keywords
      content: Telegram Serverless,tgcloud,Telegram无服务器,Telegram Bot托管,Telegram Mini App托管,tgcloud.jsonc
---

**Telegram Serverless（`tgcloud`）** 是 Telegram 官方面向 Bot 与小程序（Mini Apps）开发者推出的无服务器托管平台。开发者无需自行购买 VPS、配置反向代理或维护 Docker 容器，只需编写标准的 JavaScript 模块并通过 CLI 一键部署，即可将后端逻辑与小程序前端直接运行在紧邻 Bot API 的官方 V8 隔离沙盒中。

## 核心特性

- **零基础设施运维**：按需触发执行并自动扩缩容，平台原生托管 Webhook 同步与路由，无需手动配置服务器或 SSL 证书。
- **开箱即用内置能力**：
  - **Bot API SDK**：直接通过 `sdk` 调用全量 Bot API；
  - **内置数据库与存储**：提供持久化的 SQLite 关系型数据库（`sdk/db`）以及 `kv`（持久化键值存储）和 `cache`（高速缓存）；
  - **Mini App 一体化托管（2026-10 新增）**：可将前端构建产物（如 Vite/Vue/React 的 `dist/`）与后端一同部署至 `https://app<app_id>.tgcloud.ai/`，前端通过 `Telegram.WebApp.Serverless.call` 直接调用后端接口；
  - **异步任务与定时调度（2026-12 新增）**：支持通过 `tasks.enqueue` 发起延迟最多 24 小时的异步任务，并在 `tgcloud.jsonc` 中通过 Cron 表达式声明周期性任务（`schedules`）。

## 项目目录结构

使用官方脚手架初始化后，核心代码统一存放在 `tgcloud/` 目录中：

```text
example_bot/
├─ tgcloud/
│  ├─ endpoints/        # 供 Mini App 调用的后端接口
│  ├─ handlers/         # 响应 Telegram Update 类型的处理函数（如 message.js）
│  ├─ lib/              # 公共工具模块
│  ├─ tasks/            # 异步或定时执行的后台任务
│  └─ schema.js         # SQLite 数据库表结构定义
├─ tgcloud.jsonc        # 项目配置（静态前端目录、Cron 定时任务等）
└─ package.json
```

## 快速上手步骤

### 1. 在 BotFather 开启 Serverless

1. 打开 [@BotFather](https://t.me/BotFather) 并选择目标机器人。
2. 进入 `Serverless` 选项并启用该功能。
3. 在 `Serverless -> CLI Access -> Access token` 获取格式为 `app<id>:<secret>` 的 CLI 访问令牌（注意：该令牌与 Bot API Token 相互独立，请妥善保管）。

### 2. 初始化与登录

环境要求：`Node.js >= 18`。

```bash
# 创建新项目（若在已有前端项目中接入，可将 example_bot 替换为 .）
npm create @tgcloud/bot example_bot
cd example_bot

# 使用从 BotFather 获取的 CLI Access Token 完成登录绑定
npx tgcloud login
```

### 3. 编写数据库表与消息处理器示例

在 `tgcloud/schema.js` 中定义数据表，统计每个对话发来的消息次数：

```js
import { table, integer } from 'sdk/db';

export const counters = table('counters', {
  chatId: integer('chat_id').primaryKey(),
  seen: integer('seen').notNull().default(0),
});
```

在 `tgcloud/handlers/message.js` 中处理消息并读写数据库：

```js
import { api, db } from 'sdk';
import { sql } from 'sdk/db';
import { counters } from '../schema.js';

export default async function (message) {
  const chatId = message.chat.id;

  const [row] = await db.insert(counters)
    .values({ chatId, seen: 1 })
    .onConflictDoUpdate({
      target: counters.chatId,
      set: { seen: sql`${counters.seen} + 1` },
    })
    .returning()
    .run();

  await api.sendMessage({
    chat_id: chatId,
    text: `已收到您的第 ${row.seen} 条消息。`,
  });
}
```

### 4. 部署与数据库迁移

代码推送与数据库结构变更分离执行，避免误操作覆盖线上数据：

```bash
npx tgcloud status     # 查看本地与云端差异
npx tgcloud push       # 原子化上传所有模块与 tgcloud.jsonc 配置
npx tgcloud migrate    # 确认并应用数据库表结构迁移
```

如需在不推送代码的情况下直接测试本地模块，可使用 `npx tgcloud run`：

```bash
npx tgcloud run handlers/message '{ chat: { id: 1 }, text: "hello" }'
```

## 进阶能力示例

### 异步任务与 Cron 定时调度

在 `tgcloud/tasks/sendReminder.js` 中定义后台任务：

```js
import { api } from 'sdk';

export default async function (input) {
  await api.sendMessage({ chat_id: input.chatId, text: input.text });
}
```

在消息处理器中使用 `tasks.enqueue` 投递延迟任务（`delay` 单位为秒，最多可预约 24 小时后）：

```js
import { api, tasks } from 'sdk';

export default async function (message) {
  const chatId = message.chat.id;
  await tasks.enqueue('sendReminder', { chatId, text: '一小时提醒时间到。' }, { delay: 3600 });
  await api.sendMessage({ chat_id: chatId, text: '好的，将在 1 小时后提醒您。' });
}
```

周期性任务可在 `tgcloud.jsonc` 的 `schedules` 字段中以 5 段标准 UTC Cron 表达式声明，配合 `static` 字段同时托管 Mini App 前端：

```jsonc
{
  "$schema": "./node_modules/@tgcloud/cli/schema/tgcloud.json",
  "static": {
    "source": "dist",
    "spa": true
  },
  "schedules": {
    "morning-digest": { "task": "sendDigest", "cron": "0 6 * * *" },
    "cleanup": { "task": "cleanup", "cron": "*/15 * * * *", "enabled": false }
  }
}
```

部署后可通过 `npx tgcloud tasks` 查看排队中任务数量与下次调度时间（UTC）。

### Mini App 前端调用后端端点

在小程序前端页面（已引入 `telegram-web-app.js`）中，无需额外配置域名或鉴权签名即可直接调用 `tgcloud/endpoints/` 下定义的后端函数：

```js
const result = await Telegram.WebApp.Serverless.call('getUserProfile', {
  includeStats: true,
});
```

::: info

更多 SDK 细节（`kv`、`cache`、迁移回滚、`tgcloud pull` 等）请参阅 [Telegram Serverless 官方文档](https://core.telegram.org/bots/serverless)；关于机器人基础创建与小程序配置，请参阅 [创建机器人](./createrobot.html) 与 [小程序](./miniapp.html)。

:::
