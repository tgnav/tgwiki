---
title: 消息格式
description: 介绍 Telegram 消息格式与编辑技巧，包括富文本排版、Premium 可视化富文本编辑器、引用回复、链接预览调整、定时与静默消息、智能日期时间格式及待办清单（Checklists）。
head:
  - - meta
    - name: keywords
      content: Telegram消息格式,Telegram富文本消息,Telegram引用回复,Telegram链接预览,TG消息格式,TG富文本消息,TG引用回复,TG链接预览,电报消息格式,电报富文本消息,电报引用回复,电报链接预览
---

Telegram消息支持多种格式，例如富文本消息、引用回复、可调整的链接预览等。

## 富文本消息

富文本消息允许您在消息中使用如下格式：加粗、斜体、下划线、删除线、链接、等宽、剧透等。

- 手机端：长按选中消息->点击界面右上角三个点

  ::: details 操作演示

  ![android-format1.jpg](https://cdn.jsdelivr.net/gh/tgwiki/images/android/format1.jpg)

  :::

- 电脑端：选中消息->右键->点击`格式`

  ::: details 操作演示

  ![desktop-format1.jpg](https://cdn.jsdelivr.net/gh/tgwiki/images/desktop/format1.jpg)

  :::

### 可视化富文本编辑器（Premium）

2026 年 7 月起，Telegram 为 [Telegram Premium](./premium.html) 用户上线了直观的**可视化富文本编辑器**，在输入框输入超过 `3` 行文字时点击展开图标即可进入完整编辑界面：

- **长文与复杂排版**：单条消息上限提升至 `32,768` 字符，支持标题、表格、有序/无序列表、引用块、代码块等。
- **文内穿插媒体与文件（2026-08 增强）**：支持在正文任意段落之间直接插入图片、视频、音频以及文档/音乐文件（Inline Documents），不再局限于消息开头或结尾。
- **AI 辅助创作**：内置依托 Cocoon 网络的隐私 AI 工具，可辅助生成文本、表格或数学公式（详见 [内置 AI 与 Cocoon](./ai-tools.html)）。

::: details 操作演示（可视化富文本编辑器）

<DemoVideo src="/assets/demo/rich-text-editor.mp4" vtt="/assets/demo/rich-text-editor.vtt" caption="可视化富文本编辑器：长文排版、表格与正文穿插媒体文件" />

:::

### 智能日期时间格式

2026 年 3 月起，在文本格式菜单中新增`日期`（`Date`）格式选项：

- 接收方会自动按照**各自本地时区**显示对应的日期与时间，无需手动换算时差；
- 点击消息中的格式化日期，可直接添加到系统日历或设置快速提醒。

::: details 操作演示（智能日期时间格式）

<DemoVideo src="/assets/demo/date-formatting.mp4" vtt="/assets/demo/date-formatting.vtt" caption="智能日期时间格式：自动按接收方本地时区显示并添加日程" />

:::

## 引用回复

新版Telegram中，Telegram推出了"回复2.0"。用户可以只回复消息中的某一段内容，而不回复完整的消息。方法如下：

- 手机端：回复消息->点击输入框上方的回复详情->`选择部分引用`

  ::: details 操作演示

  ![android-format2.jpg](https://cdn.jsdelivr.net/gh/tgwiki/images/android/format2.jpg)

  :::

- 电脑端：鼠标选择需要回复的消息片段->右键->`引用回复`

  ::: details 操作演示

  ![desktop-format2.jpg](https://cdn.jsdelivr.net/gh/tgwiki/images/desktop/format2.jpg)

  :::


除此之外，您还可以点击输入框上方的回复详情，点击`选择对话`，在其他对话中回复消息。

## 链接预览

在发送消息之前，点击输入框上方的链接详情，可以调整链接预览的格式，包括：显示位置、预览图大小、关闭预览等。

::: details 操作演示

![android-format3.jpg](https://cdn.jsdelivr.net/gh/tgwiki/images/android/format3.jpg)

![desktop-format3.jpg](https://cdn.jsdelivr.net/gh/tgwiki/images/desktop/format3.jpg)

:::

## 定时消息和动画效果

您可以定时发布消息，并为消息添加动画效果。

::: tip

仅私聊消息支持添加动画效果。添加后，对方查看消息时会显示特效。

:::

操作方法：长按发送按钮（桌面端右键发送按钮）->点击相应表情添加特效。

::: details 操作演示

![android-format4.jpg](https://cdn.jsdelivr.net/gh/tgwiki/images/android/format4.jpg)

:::

### 静默定时消息

自 2026 年 5 月起，预约定时发送消息时，可以选择**静默送达**（`Silent`），避免消息或提醒打扰接收方：长按发送按钮 -> 选择`定时发送`（`Schedule Message`）-> 点击静音铃铛图标即可。

::: details 操作演示（静默定时消息）

<DemoVideo src="/assets/demo/silent-scheduled.mp4" vtt="/assets/demo/silent-scheduled.vtt" caption="预约定时消息时开启静默送达，免打扰提醒接收方" />

:::

## 日期与时间格式化

自 Telegram `12.5` 版本起，消息格式菜单新增「日期（Date）」格式。选中消息中的日期或时间文本并设为日期格式后，接收方点击该内容即可自动按本地时区换算，并一键添加到系统日历事件或设置提醒。

## 待办清单（Checklists）

自 2025 年 7 月起，[Telegram Premium](./premium.html) 用户可在私聊、群组或「收藏夹」中直接创建交互式**待办清单（Checklist）**，方便个人记录或团队协作跟进任务：

- **清单容量**：单个清单最多支持添加 `28` 个待办事项，并支持为每个事项搭配自定义 Emoji 图标。
- **入口位置**：点击聊天输入框旁的别针（附件）图标 -> 选择`清单（Checklist）`（若需在多人场景使用，可设置「仅自己」或「所有人」有权勾选完成或添加新事项）。


::: details 操作演示（待办清单）

<DemoVideo src="/assets/demo/checklists.mp4" vtt="/assets/demo/checklists.vtt" caption="在群组与收藏夹中创建协作待办清单并控制权限" />

:::

