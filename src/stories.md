---
title: 动态功能
description: 介绍 Telegram 动态（Stories）的发布与查看方式，包括动态专辑（Story Albums）、直播动态（Live Stories）、Premium 专享权益以及频道和群组开启动态的条件。
head:
  - - meta
    - name: keywords
      content: Telegram动态功能,Telegram动态,Telegram发布动态,Telegram频道动态,TG动态功能,TG动态,TG发布动态,TG频道动态,电报动态功能,电报动态,电报发布动态,电报频道动态
---

## 发布动态

- 可拍摄或选择一张图或一段视频（视频最长`1`分钟）
- 可选加上一段文字说明
- 可使用用户名@其他人
- 可归档和取消归档，或保留在个人主页上
- 可设置查看权限，如仅限联系人查看等
- 可转发和分享动态
- 手机端才能发布动态，PC端只能查看
- 所有用户均可以发布动态，Telegram Premium具有更高的上限

::: details 操作演示（发布动态）

<DemoVideo src="/assets/demo/stories-overview.mp4" vtt="/assets/demo/stories-overview.vtt" caption="动态（Stories）发布、双摄录制、贴纸位置标注与隐私可见范围设置" />

:::

## 查看动态

- 可在界面上方看到（仅限）联系人已发布的动态
- 个人主页可看到已发布的动态和已归档的动态
- 可隐藏某个人的动态
- 不能直接隐藏全部人的动态（可删了全部联系人或一个个隐藏）
- 可回复动态，但是是私聊回复
- 如果你已更新新版，但没看到任何动态，说明你的联系人没有人发动态

::: tip

官方客户端不支持隐藏由`Telegram`发布的动态，如需隐藏请使用 [第三方客户端](./thirdparty.html) 。

:::

### 动态专辑（Story Albums）

您可以在个人主页的动态选项卡中创建专辑（`+ Add Album`），将历史动态按旅行、美食、日常等主题归类展示，方便访客按专辑浏览。

::: details 操作演示（动态专辑）

<DemoVideo src="/assets/demo/story-albums.mp4" vtt="/assets/demo/story-albums.vtt" caption="在个人主页创建并管理动态专辑（Story Albums）" />

:::

### 直播动态（Live Stories）

个人账号、群组与频道支持发起实时**直播动态**，观众可在直播间发送实时评论，并可消耗 [Telegram 星币](./stars.html) 发送高亮置顶留言支持创作者；支持通过 RTMP 推流码接入 OBS 等外部推流工具。

::: details 操作演示（直播动态）

<DemoVideo src="/assets/demo/live-stories.mp4" vtt="/assets/demo/live-stories.vtt" caption="观看直播动态并使用星币发送高亮置顶评论" />

:::

## Premium专享功能

- 优先显示
- 隐身模式（每3个小时可以使用一次，每次可以隐藏`30`分钟浏览记录）
- 永久查看记录
- 自定义动态到期时间
- 保存其他人未保护的动态
- 更长的说明文字
- 文字说明可放链接和更多格式（非Premium用户不能放）
- 每天可发100条动态（非Premium用户每天最多发布`2`条动态，每周最多发布`5`条，每月最多发布`20`条）

## 频道动态/群组动态

在新版的Telegram中，Telegram已经支持频道/群组发布动态。开启条件如下：

- 需要助推，助推链接的格式是`你的频道/群组链接`+`?boost`
- 仅订阅Telegram Premium的用户可以助推
- 频道（或群组）管理员可以在`频道`（或`群组`）->`更多`->`统计数据`->`助推`中查看频道的助推详情

::: info

有关频道/群组助推，请参阅 [此处](./boost.html) 。

:::

