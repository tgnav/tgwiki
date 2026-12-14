---
title: 代理设置
description: 介绍 Telegram 桌面端、macOS 与移动端的代理配置方法，以及原生 MTProto / SOCKS5 内置代理的一键导入、手动配置、赞助商频道机制与隐私边界说明。
head:
  - - meta
    - name: keywords
      content: Telegram代理设置,Telegram代理,Telegram内置代理,Telegram自定义代理,MTProto代理,MTProxy,TG代理设置,TG代理,TG内置代理,TG自定义代理,电报代理设置,电报代理,电报内置代理,电报自定义代理
---

## Telegram Desktop

Telegram Desktop默认并没有勾选"使用系统代理"， 所以很多人觉得需要开全局才能用， 其实不然， 可以手动勾选"使用系统代理"或使用自定义代理。

**步骤：**

- 未登录账号：界面左下角按钮

- 已登录账号：Telegram Desktop客户端->左上角三短线->`设置`->`高级`->`网络和代理`->`代理类型`->勾选`使用系统代理`或`使用自定义代理`

使用自定义代理添加方法： `添加代理`（Add proxy）->`SOCKS5/HTTP`->服务器： ```127.0.0.1```， 端口：端口需查看你的代理软件，不需要填写用户名和密码。

::: details 操作演示

![desktop-proxy.jpg](https://cdn.jsdelivr.net/gh/tgwiki/images/desktop/proxy.jpg)

:::

**代理软件查看本地端口的方法：**

- Clash for Windows：主界面->`General`->`Port`（默认是```7890```）
- Clash.NET：主界面->右侧->`混合端口`（Mixed-Port）
- SS/SSD->右键状态栏SS/SSD图标->`服务器`->`编辑服务器`->`本地端口`（默认是```1080```）
- SSR->右键状态栏SSR图标->`选项设置`->`本地端口`（默认是 ```1080```）
- V2RayN：主界面->左下角->`SOCKS5`（或者`参数设置`->`本地监听端口`）（默认是```10808```）
- Trojan-Qt5：打开Trojan-Qt5主界面->双击一个节点->`本地端口`（默认是```1080```）
- Netch：打开Netch主界面->`设置`->`本地端口SOCKS5`（默认是```2801```）

有可能你或你用的规则修改了代理软件的本地SOCKS5/HTTP端口， 具体以你的代理客户端为准。

::: caution

不能乱设置乱猜测，乱设置可能导致Telegram Desktop连不上网络。

:::

::: tip

Windows，macOS，Linux系统的电脑都可以使用Telegram Desktop版本客户端。（macOS 上 Mac App Store 中的"Telegram Desktop"已更名为"Telegram Lite" ）

:::

## Telegram macOS

Telegram macOS客户端不遵从系统代理，所以需要设置自定义代理，也可以用Surge/ClashX Pro开启"增强模式"

（Surge/ClashX Pro 的"增强模式"就是针对这类不遵从系统代理的软件做的功能）

**自定义代理设置步骤：** 

- 未登录账号：界面右上角按钮->`Use Proxy`

- 已登录账号：Telegram macOS客户端->`设置`->`数据`->`使用代理`

添加代理->SOCKS5/HTTP->服务器（Server）： ```127.0.0.1```， 端口（Port）：端口需查看你的代理软件，不需要填写用户名和密码。

**代理软件查看本地端口的方法：**

- Surge：点击状态栏Surge图标->显示主界面->`SOCKS5`（默认是```6153```）
- Clash for Windows：主界面->`General`->`Port`（默认是```7890```）
- ClashX：点击状态栏ClashX图标->`帮助`->`端口`->`Socks Port`（默认是```7891```）
- ShadowsocksX：点击状态栏ShadowsocksX图标->`高级设置`->`本地Socks5监听端口`（默认是```1086```）
- V2RayX：点击状态栏V2RayX图标->`Configure`->`Local Socks5 Port`（默认是```1081```）
- V2rayU：点击状态栏V2rayU图标->`偏好设置`->`Advance`->`本机 Sock 监听端口`（默认是```1080```）

::: warning

设置完成保存后，记得重启Telegram macOS客户端！

:::

::: tip

有可能你或你用的规则修改了代理软件的本地SOCKS5/HTTP端口，具体以你的代理客户端为准。

:::

::: caution

不能乱设置乱猜测，乱设置可能导致Telegram macOS连不上网络。

:::

## Telegram iOS/Android

iOS/Android设备上开启代理软件即可，不需要单独在Telegram中设置代理。

Telegram iOS端是IP直连访问服务器的，所以需要代理软件做单独的规则处理才行；

iOS上有些代理软件并没有针对性的对此做处理，所以即使开启了这类代理软件，Telegram iOS 也会提示无网络链接，比如"Wingy"。

## MTProto 内置代理

Telegram 官方客户端原生内置了应用内代理功能，支持 `MTProto`、`SOCKS5` 与 `HTTP` 三种类型，无需接管整机网络即可仅针对 Telegram 流量进行转发。其中 **MTProto Proxy** 是 Telegram 专门设计的轻量级代理服务端协议。

### 常见应用内代理类型对比

| 代理类型 | 主要用途与特点 |
| :--- | :--- |
| **MTProto** | 专为 Telegram 流量设计，支持 Fake-TLS 流量伪装与赞助商频道机制；仅转发 Telegram 客户端连接，不代理外部网页流量 |
| **SOCKS5** | 通用代理协议，既可连接远程 SOCKS5 节点，也最常用于填写本机代理软件（Clash、V2RayN、Surge 等）的 `127.0.0.1` 本地端口 |
| **HTTP** | 通用 HTTP 代理协议，可用于连接本机或远程 HTTP 代理端口（部分客户端支持） |

### 添加与配置方式

- **一键链接导入**：点击 `https://t.me/proxy?server=...&port=...&secret=...` 或 `tg://proxy?server=...&port=...&secret=...` 格式的代理链接，客户端会弹出连接提示，确认后即可保存并启用。
- **手动填写参数**：进入客户端代理设置页，选择 `添加代理` -> `MTProto`，依次填写服务器地址（`Server`）、端口（`Port`）与密钥（`Secret`，标准为 32 位十六进制字符；启用 Fake-TLS 混淆时通常以 `ee` 开头并包含伪装域名信息）。
- **状态查看与切换**：成功添加后，客户端主界面顶部或侧边会出现盾牌形态的代理状态入口，可随时查看当前延迟（Ping）、一键开关或在多个已保存代理间切换。

### 赞助商频道（Sponsor Channel）机制

部分免费公开的 MTProto 代理服务器通过官方 `@MTProxybot` 绑定了**赞助商频道**。在您连接该代理期间，对话列表顶部会临时置顶展示对应频道（带有赞助商标识），断开或关闭代理后即自动消失。这是 Telegram 官方为激励公益/免费代理运维者提供的机制，并不会在未经您同意的情况下强行订阅该频道（除非您主动点击加入）。

### 隐私边界与使用建议

- **无法解密聊天内容**：所有消息在离开客户端前均已通过底层 [MTProto 协议](./mtproto.html) 完成加密，MTProto 代理节点仅负责转发密文数据包，**无法读取或篡改您的聊天明文**。
- **元数据与稳定性局限**：代理服务端仍能看到您的连接来源 IP、连接时间及大致流量规模；此外公开免费节点普遍存在掉线频繁、延迟波动或易失效的问题，且应用内代理仅覆盖 Telegram 自身通信，点开外部链接时仍依赖本机网络环境。
- **使用建议**：日常长期使用仍建议通过正规分流代理软件连接，将 MTProto 内置代理作为临时应急或备用连接方案。

## 其他

::: warning

请注意区分**官方客户端自带的「代理设置」**与网络上流传的所谓**「自带免费代理 / 免翻墙」第三方修改版客户端**。前者仅提供标准的代理配置入口，需由用户自行填写或导入节点；后者存在窃取登录会话（Session）或植入恶意代码的高风险，切勿下载使用。

:::