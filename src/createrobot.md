---
title: 创建机器人
description: 机器人是Telegram的特色功能之一。Telegram提供开放的api接口，允许开发者制作自己的机器人。本文介绍了如何创建自己的机器人，以及管理机器人的各项功能说明。
head:
  - - meta
    - name: keywords
      content: Telegram创建机器人,Telegram机器人,Telegram管理机器人,Telegram编辑机器人,TG创建机器人,TG机器人,TG管理机器人,TG编辑机器人,电报创建机器人,电报机器人,电报管理机器人,电报编辑机器人
---

机器人是Telegram的特色功能之一。Telegram提供开放的api接口，允许开发者制作自己的机器人。

本文章将介绍两种创建机器人和管理机器人的方法，其中方法一适用于全部版本，方法二仅适用于较新版本，但方案二有图形界面、上手更友好。

## 创建机器人

### 方法一

1. 打开Telegram并搜索 [@BotFather](https://t.me/botfather)
2. 点击`START`（开始）
3. 输入`/`唤起菜单->点击`/newbot`（新机器人）
    BotFather 回复：`Alright, a new bot. How are we going to call it? Please choose a name for your bot.`
4. 输入机器人名称（自定义）
    BotFather 回复：`Good. Now let's choose a username for your bot. It must end in `bot`. Like this, for example: TetrisBot or tetris_bot.`
5. 输入机器人用户名（bot为结尾，例：`abcbot`，用户名设置后不可更改）
    BotFather 回复（得到以下回复说明创建成功）：`Done! Congratulations on your new bot. You will find it at t.me/abcbot....`（`完毕！ 恭喜您的新机器人。 您可以在 t.me/abcbot 找到它。`）

::: details 操作演示

![android-createrobot1.jpg](https://cdn.jsdelivr.net/gh/tgwiki/images/android/createrobot1.jpg)

:::

::: danger

请勿泄露API Token（格式：`12345:6789ABCDEF`），所有知道API Token的人都可以控制你的机器人！

:::

### 方法二

1. 打开Telegram并搜索 [@BotFather](https://t.me/botfather)
2. 点击`START`（开始）
3. 点击输入框左侧 `Open` 按钮打开小程序
4. 点击 `Create a New Bot` （创建一个新机器人），输入机器人信息，完成创建
5. 创建完成后会显示 API Token，请勿泄露！

::: details 操作演示（BotFather 小程序）

<DemoVideo src="/assets/demo/botfather-miniapp.mp4" vtt="/assets/demo/botfather-miniapp.vtt" caption="使用 @BotFather 官方小程序图形界面创建并管理机器人" />

:::

## 管理机器人

### 方法一

1. 输入`/`唤起菜单-> 点击 `/mybots`（我的机器人）

2. 点击机器人用户名

   ::: details 操作演示

   ![android-managerobot1.jpg](https://cdn.jsdelivr.net/gh/tgwiki/images/android/managerobot1.jpg)

   :::

### 方法二

1. 点击输入框左侧 `Open` 按钮打开小程序

2. 在机器人列表中选择需要管理的机器人

   ::: details 操作演示

   ![android-managerobot2.jpg](https://cdn.jsdelivr.net/gh/tgwiki/images/android/managerobot2.jpg)

   :::

### 支持设置的项目

- API Token（API令牌，用于控制机器人）

- Edit bot（编辑bot）

  - Edit Name（编辑名称）
  - Edit About（编辑关于，内容显示在机器人简介处）
  - Edit Description（编辑说明，用户会在启用机器人前“它能做什么”中看到）
  - Edit Description Picture（编辑描述图片）
  - Edit Botpic（编辑机器人头像）
  - Edit Commands（编辑命令，可以在此处添加/修改命令，如`/help`等）

- Bot settings（bot设置）

  - Inline mode（内联模式，开启后在输入框@机器人可以使用内联功能）

  - Allow Groups?（允许将机器人拉入群组吗？）

  - Group Privacy（群组隐私，默认开启，机器人未收到命令不会读取群组消息内容）

  - Group Admin Rights（群组管理员权限，开启后拉入群组时需要授予管理员权限）

  - Channel Admin Rights（频道管理员权限，开启后拉入频道时需要授予管理员权限）

  - Payments（付款方式，您可以在此处添加付款方式）

  - Domain（域名，您可以在此处将域名绑定至机器人）

  - Menu Button（菜单按钮，显示在机器人输入框下方）

  - Configure Mini App（设置迷你应用程序）

    ::: info

    关于迷你应用程序的详细配置，请参阅 [此处](./miniapp.html) 。

    :::

  - Paid Broadcast（付费广播，要求机器人星币余额不少于`100,000`星币且月活数超过`100,000`）

  - Back to bot（返回机器人）

- Payments（付款方式） 

- Transfer Ownership（转让所有权）
  BotFather 回复：`You can transfer bot ownership to another Telegram user.`（`您可以将机器人所有权转让给其他Telegram用户。`）

  1. 点击 Choose recipient（选择收件人）

     BotFather 回复：`Please share the new owner's contact or their username.`（`请分享新所有者的联系方式或用户名。`）

  2. 发送收件人ID（收件人必须先前给机器人发送过1条消息）

     BotFather 回复：`You are about to transfer ownership of the bot @abcbot to `收件人名称.....（`您即将将机器人@abcbot 的所有权转让给 `某某人.....）

  3. 点击 `Yes，I am sure, Proceed.`（`是的，我确定，继续。`）
     （如已设置两步验证密码则需输入）

- Delete Bot（删除机器人，该操作无法撤销）

- « Back to Bots List（返回机器人列表）

## 机器人生态新特性

2026 年 Telegram 围绕 AI Agent、富文本排版与开发者无服务器基础设施对机器人能力进行了多轮升级：

- **Bot 托管子 Bot（Managed Bots，2026-03）**：支持通过主管理机器人直接创建并控制子机器人，减少手动往返 `@BotFather` 复制 Token 的流程。
- **访客模式与 Bot 间协作（2026-05，Bot API 10.0）**：在 `@BotFather` 设置中开启 Guest Mode 后，用户在未将 Bot 拉入群的对话中 `@` 提及即可触发单次问答；Bot 与 Bot 之间也支持直接互相回复协作。
  - **Guest Bot 使用限制**：同一条消息中最多同时 `@` 提及 `3` 个 Guest Bot；在开启了「内容保护（禁止转发/保存）」的群组或加密对话中无法使用；Bot 无法查看群成员列表或历史消息，仅能读取触发提及的那条消息及直接引用回复的上下文。
- **个人资料绑定聊天自动化（Chat Automation，2026-05）**：用户可在 `设置 -> 聊天自动化（Chat Automation）` 中将支持的机器人绑定到个人账号，按规则自动代为回复（例如仅回复新对话、排除联系人）。
- **流式输出与富文本消息（2026-05 ～ 2026-07）**：机器人支持实时流式滚动输出文本，并支持发送单条最长 `32,768` 字符的富文本消息（包含标题、表格、折叠块、脚注、数学公式与图文轮播），以及在群组中返回仅发起人可见的临时消息（Ephemeral Messages）。
- **消息内交互按钮（Buttons in Messages，2026-08，Bot API 10.3）**：开发者可在群组、频道或私聊的富文本消息内部直接嵌入多个交互按钮，配合[群内临时消息](./managegroup.html#群内临时消息-ephemeral-bot-messages)实现问卷、小游戏、测验或商品下单等轻量化交互流程。
- **Bot API 10.4 ～ 10.5 新能力（2026-11）**：
  - **HTML 小组件（Widgets，10.4）**：支持通过 `sendWidget` 向**私聊**发送交互式 HTML 组件（默认受内容保护不可转发，HTML 源码压缩后上限 `4096` 字节，禁止发往群组或频道），结合 `WidgetQuery` 与 `answerWidgetQuery` 处理钱包签名、交易状态与交互数据。
    ::: important 后续服务端限制（2026-11-13 起）

    由于沙盒安全风险争议，Telegram 已在生产环境服务端对普通 Bot 禁用该能力，普通 Bot 调用 `sendWidget` 会直接报错 `Bad Request: INPUT_MEDIA_WIDGET_NOT_ALLOWED`，且目前未开放普通开发者白名单申请。

    :::
  - **代码修改设置与结构优化（10.5）**：新增 `setMySettings` 接口，支持通过 API 动态修改内联模式、隐私模式、入群权限、私聊话题侧边栏（`has_topic_sidebar`）及 `callback_query_mode`；`getMe` 返回对象由 `User` 拆分为 `BotFullInfo`；Bot 所有者可通过 `https://t.me/botinvite/<bot_username>` 一次向最多 `10` 名用户发起私聊邀请。

```json
// Bot API 10.5 setMySettings 请求示例
{
  "has_topic_sidebar": true,
  "callback_query_mode": "inline_message_id"
}
```

::: details 操作演示（机器人富文本排版）

<DemoVideo src="/assets/demo/bot-rich-text.mp4" vtt="/assets/demo/bot-rich-text.vtt" caption="机器人发送包含标题、表格、折叠块与内嵌媒体的富文本消息" />

:::

::: details 操作演示（流式输出）

<DemoVideo src="/assets/demo/bot-streaming.mp4" vtt="/assets/demo/bot-streaming.vtt" caption="机器人实时流式滚动输出生成内容" />

:::

::: details 操作演示（Bot 间协作）

<DemoVideo src="/assets/demo/bot-to-bot.mp4" vtt="/assets/demo/bot-to-bot.vtt" caption="支持多个机器人之间互相回复与协作处理任务" />

:::

::: details 操作演示（个人资料聊天自动化）

<DemoVideo src="/assets/demo/chat-automation.mp4" vtt="/assets/demo/chat-automation.vtt" caption="在设置中将机器人绑定个人账号，按规则自动代为回复" />

:::

::: details 操作演示（消息内交互按钮）

<DemoVideo src="/assets/demo/buttons-in-messages.mp4" vtt="/assets/demo/buttons-in-messages.vtt" caption="在富文本消息内部直接嵌入交互式按钮" />

:::

::: info

如果您不想自己维护 VPS 来运行机器人后端，可以使用官方提供的 [Telegram Serverless（tgcloud）](./serverless.html) 直接在官方沙盒中部署机器人；如果您想要搭建一个私聊机器人，接下来请阅读 [Telegram搭建私聊机器人](./relaygo.html)

:::

::: tip

在找Telegram机器人推荐？请前往 [Telegram机器人导航](https://www.tgnav.org/robot/) 。

:::