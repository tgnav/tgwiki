---
title: 管理群组
description: 群组是一种常用的聊天方式，Telegram支持至多20万人的群组。本文介绍了Telegram管理群组的方法，开启话题功能，查看近期操作，设置成员权限以及创建邀请链接。
head:
  - - meta
    - name: keywords
      content: Telegram管理群组,Telegram群管理员,Telegram设置成员权限,Telegram群组邀请链接，Telegram群组近期操作,Telegram话题,TG管理群组,TG群管理员,TG设置成员权限,TG群组邀请链接,TG群组近期操作,TG话题,电报管理群组,电报群管理员,电报设置成员权限,电报群组邀请链接,电报群组近期操作,电报话题
---

## 说明

 - 群组人数最高20万。

 - 超过`199000`人可以转换为广播群组（Broadcast Group）。转换后，人数将不受限制，但只有管理员可以说话，但是成员仍然可以加入语音聊天。[点击查看官方说明](https://telegram.org/blog/autodelete-inv2#groups-with-unlimited-members)。

   ::: warning

   请注意，切换为广播群组之后，将不能回退到普通群组。

   :::

 - 静音群组只有在提到你（@）、回复你（Reply）和管理员置顶消息（Pin）时才会收到通知。

 - 加入群组之前，可看到（单向）好友是否在列。如果不想让好友知道你加入了某个群组，注册一个小号吧。

 - 支持在任何设备上发起语音聊天。

::: details 界面截图

![android-managegroup1.jpg](https://cdn.jsdelivr.net/gh/tgwiki/images/android/managegroup1.jpg)

![android-managegroup2.jpg](https://cdn.jsdelivr.net/gh/tgwiki/images/android/managegroup2.jpg)

:::

## 群组类型

::: important

仅群组创建者可以修改`群组类型`。

:::

可以设置为`公开`或`私有`，公开群组将允许用户通过搜索用户名加入，私有群组只能通过邀请链接入群。公开群组的聊天记录将对所有用户可见，私有群组只有加入后才能看到聊天记录。特别的，私有群组可以对新加入的用户隐藏历史聊天记录。

::: tip

你可以在此项设置底部开启`禁止成员复制、保存和转发群组内容`。

:::

## 话题

群组创建者可以开启/关闭话题（Topics）功能。开启后，群组将分为多个对话，群成员可以讨论不同内容，类似Discord。

- 群成员（若权限允许）可以创建不同的话题并对每个话题设置一个图标。同时，每个话题会自动生成一个内部链接。

- 群管理员可以随时开启/关闭某一个话题。

  ::: details 操作演示

  ![android-managegroup3.jpg](https://cdn.jsdelivr.net/gh/tgwiki/images/android/managegroup3.jpg)

  :::

- `General`话题（包含群组的所有系统消息）可以从话题列表中隐藏。隐藏后群成员可以在话题列表中下拉查看此话题。

  ::: details 操作演示

  ![android-managegroup4.jpg](https://cdn.jsdelivr.net/gh/tgwiki/images/android/managegroup4.jpg)

  :::

::: tip

有关联频道（作为评论）的群组无法开启“话题”功能。

:::

## 成员权限

管理员可以限制所有成员或单个成员只能发送特定类型的内容。

如此一来，你便可建立一个没有表情贴纸或者GIF的高质量交流社区。或者甚至完全限制成员发送信息，让管理员彼此交谈，而群成员则默默地旁观。

- `置顶消息`和`修改群组信息`权限在公开群组对普通成员不开放。
- `慢速模式`（`Slow Mode`）：在`10`秒/`30`秒/`1`分钟/`5`分钟/`15`分钟/`1`个小时内，成员只能发送一条消息，这样可以使小组中的对话更加有序，也可以提高每条信息的价值。详情请参阅 [慢速模式](./slowmode.html) 。

::: details 操作演示

![android-managegroup5.jpg](https://cdn.jsdelivr.net/gh/tgwiki/images/android/managegroup5.jpg)

:::

## 邀请链接

::: tip

公开群组的此项设置在`群组类型`->`管理邀请链接`中。

:::

除公开链接外，群管理员可以设置多个邀请链接（格式：`https://t.me/+xxx`）。对于每个邀请链接，可以设置有效时间、次数限制。邀请链接可以随时撤销、关闭。

**入群审核**：

- `私有群组`可以为每个邀请链接单独设置是否需要开启`入群审核`。
- `公开群组`：开启`入群审核`（在`群组类型`里）后，用户通过公开链接（用户名）入群需要审核，但使用创建的邀请链接可以直接入群而无需审核。

::: details 操作演示

![android-managegroup6.jpg](https://cdn.jsdelivr.net/gh/tgwiki/images/android/managegroup6.jpg)

:::

## 近期操作

当多个管理员在一起工作时，很容易搞不清楚哪个管理员或管理机器人，在什么时候做了什么。所以 Telegram 的`管理员`页面增加了`近期操作`功能。用于存储过去48小时内在组中执行的所有服务操作的日志，仅对管理员可见。

## 成员

### 群成员标签（Member Tags）

自 2026 年 3 月起，群成员可以在自己名字旁展示自定义标签（如职业身份、专业方向或兴趣标签），方便大型社区或邻里群中的成员互相认识。

- **权限控制**：群管理员可决定是由成员自行设置标签，还是仅由管理员统一分配。开启路径：`群组设置 -> 权限 -> 编辑自己的标签`（`Edit Own Tags`）。
- **角色区分**：群管理员的成员标签会以醒目的专属颜色显示，便于普通成员辨识。

::: details 操作演示（群成员标签）

<DemoVideo src="/assets/demo/member-tags.mp4" vtt="/assets/demo/member-tags.vtt" caption="群成员自定义标签（Member Tags）与管理员专属颜色标识" />

:::

### 原生欢迎消息（Welcome Messages）

自 2026 年 8 月起，群组和频道支持原生的**欢迎消息**功能，无需再额外接入第三方机器人即可自动向新成员发送入群指引：

- **仅新成员可见**：欢迎消息只展示给刚加入的用户，不会在公共聊天记录中刷屏。
- **支持富文本与媒体包**：可一次性包含多条消息、图片/视频、文件以及富文本表格和消息内交互按钮。
- **设置路径**：打开群组或频道资料页 -> `编辑` -> `欢迎消息`（`Welcome Message`），发送并保存要展示的内容即可。

::: details 操作演示（原生欢迎消息）

<DemoVideo src="/assets/demo/welcome-messages.mp4" vtt="/assets/demo/welcome-messages.vtt" caption="群组与频道原生欢迎消息：仅新成员可见，支持富文本与按钮" />

:::

### 群内临时消息（Ephemeral Bot Messages）

自 2026 年 7 月起，当成员在群内调用支持该特性的机器人（或访客 AI 机器人）时，机器人可发送**仅该发起用户可见的临时消息**（例如 AI 摘要、欢迎菜单、错误提示或操作按钮），有效避免机器人回复在群里刷屏。在支持临时消息的机器人命令菜单中会有专门标识。

### 强力反垃圾

这是Telegram官方提供的一个反垃圾服务。

::: caution

该功能尚不完善，误杀概率很大，且被限制的用户将无法在公开群组中发送消息。不建议开启此功能！

:::

### 隐藏成员列表

开启后，非群组管理员将无法查看完整的成员列表，仅能看到管理员列表。

## 其他

- 管理员可删除成员的单条消息或全部消息，也可清理特定用户的消息回应（长按消息 -> 展开回应列表 -> 长按目标回应即可删除单条或一键移除该用户的全部回应，2026-05 新增）。
- 可对群主（creator）及管理员（administrators）设置自定义头衔。
- 管理员可以匿名发布消息（在管理员权限处设置）。
- 成员超过500人后，自动开通群组分析（`统计数据`）功能。
- 群组获得助推后将开启高级功能（修改主页外观、发布动态、自定义emoji包等），具体请参阅 [此处](./boost.html) 。
- 管理员可将 AI 机器人设置为群守卫（AI Guardians）自动筛查加群申请，或将多群组/频道聚合成 [Telegram 社区](./communities.html)（详见 [内置 AI 与 Cocoon](./ai-tools.html)）。

