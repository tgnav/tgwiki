---
title: 创建投票
description: Telegram客户端官方已添加投票功能，可以实时显示投票人数和比例。本文介绍了Telegram如何创建投票，以及投票有关功能说明。
head:
  - - meta
    - name: keywords
      content: Telegram投票,Telegram创建投票,Telegram发起投票,TG投票,TG创建投票,TG发起投票,电报投票,电报创建投票,电报发起投票
---

## 功能说明

Telegram客户端官方已添加"投票"功能，可以实时显示投票人数和比例。

::: tip

匿名投票不会显示投票人的信息。

:::

创建者可以：

1. 创建投票（支持匿名投票、小测验模式）；
2. 长按/右键可以停止投票；
3. 长按/右键可以撤回投票，重新投票。

使用者可以：

1. 点击选项即可投票；
2. 长按/右键可以撤回投票，重新投票。

## 创建投票

- Telegram iOS：`点击左下角别针按钮`->`投票(Poll)`
- Telegram/Telegram X Android：`点击右下角别针按钮`->`投票(Poll)`（新版移动端界面与选项演示见下方“增强投票功能”）
- Telegram macOS：鼠标停留在左下角别针按钮上->`投票`(`Poll`)
- Windows/macOS/Linux Desktop：点击右上角更多按钮（三个点）->`新建投票`(`Create poll`)

  ::: details 操作演示

  ![desktop-poll.jpg](https://cdn.jsdelivr.net/gh/tgwiki/images/desktop/poll.jpg)

  :::

## 增强投票功能

2026 年 3 月至 6 月期间，Telegram 对投票功能进行了大幅增强：

- **附加媒体与链接**：支持在投票问题与各个选项中附带图片、视频、位置信息，以及直接嵌入超链接（2026-06 新增），也可以添加投票背景说明（Description）。
- **开放建议新选项**：投票发起人可允许群组/频道成员向进行中的投票提议新增选项。
- **精细控制规则**：支持设置投票截止时间、到期前隐藏结果、禁止撤回重投、随机打乱选项顺序，以及创建允许重投或多选正确答案的测验（Quiz）。
- **频道限定与投票统计（2026-05）**：频道管理员可设置仅限订阅者或按特定国家/地区参与投票；投票数超过 `100` 票后，管理员可查看各选项随时间变化的交互式统计曲线，公开投票还会显示每位投票者的投票时间戳，以及支持群组内投票结果实时通知与群聊/频道主页专属“投票”标签页。

::: details 操作演示（增强投票）

<DemoVideo src="/assets/demo/mighty-polls.mp4" vtt="/assets/demo/mighty-polls.vtt" caption="Telegram 增强投票：附加媒体链接、成员提议选项、截止时间与统计曲线" />

:::

