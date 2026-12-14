# TGwiki - Telegram知识库

### 网站地址：[传送门](https://wiki.tgnav.org/)

由TGNAV打造的高质量Telegram知识库，帮助用户更科学地使用Telegram。

TGwiki是Telegram Wiki的缩写，旨在打造一个开放、协作的Telegram知识库体系。

网站内的`操作演示`和`界面截图`储存在 [@tgwiki/images](https://github.com/tgwiki/images) 。

**Star本仓库支持一下吧！**

### 简介

- **全面**：TGwiki汇集了Telegram常用功能介绍和使用说明，旨在打造一个高质量的Telegram知识库。
- **清晰**：多个来源的内容重新汇集整理，重点突出、清晰明了，为您提供更好的阅读体验。
- **易懂**：内容通俗易懂，并配有操作演示和界面截图，帮助刚接触Telegram的小白快速入门！
- **开源**：本项目在GitHub上开源，您可以点击导航栏中的“开源地址”访问GitHub仓库找到本站的源代码。
- **自由**：您可以点击知识库文章底部的“编辑此页”协助修改完善知识库，管理员审核后会推送更新。
- **便捷**：TGwiki支持PWA（渐进式网络应用程序），您可以将TGwiki安装到设备桌面上。

### 功能

- [x] 沉浸式阅读体验
- [x] 目录锚点定位
- [x] 夜间模式切换
- [x] 关键词搜索
- [x] PWA支持

### 贡献流程

欢迎通过 Pull Request 协助补充、修正或完善知识库内容。根据改动大小，可选择以下两种方式参与：

#### 1. 在线快速勘误（适合错别字、链接修复或小幅补充）

1. 在文档网站对应页面底部点击**「编辑此页」**，GitHub 将引导自动 Fork 本仓库并进入编辑界面。
2. 修改完成后填写简要说明，直接提交 Pull Request 至本仓库 `main` 分支。

#### 2. 本地开发预览（适合新增页面、结构调整或组件修改）

**环境要求**：Node.js `>= 22`（推荐 24 LTS）、pnpm `9.6.0`

1. Fork 本仓库并克隆到本地，基于 `main` 分支新建工作分支：
   ```bash
   git checkout -b docs/your-topic
   ```
2. 安装依赖并启动本地预览（若遇到缓存异常可使用 `pnpm docs:clean-dev`）：
   ```bash
   pnpm install
   pnpm docs:dev
   ```
3. 编辑或新增文档，完成后执行生产构建以确认无语法或链接错误：
   ```bash
   pnpm docs:build
   ```
4. 推送分支并向 `main` 分支提交 Pull Request，在 PR 描述中说明改动背景、涉及页面及核对依据。

#### 编写与提交流程规范

- **文档位置与元信息**：文档源码位于 `src/*.md`，每篇文档需包含完整的 Frontmatter（`title`、`description` 及 `head` 中的 `keywords`）。
- **新增或迁移页面**：新增独立文档页时，需同步在 `src/.vuepress/sidebar.ts` 添加侧边栏入口，并在 `src/README.md` 补充首页卡片；移动或重命名章节标题时，请同步检索并更新全仓内部锚点链接。
- **图片与演示视频**：静态界面截图托管于 [@tgwiki/images](https://github.com/tgwiki/images)，请勿直接向本仓库提交大体积媒体二进制文件（如需新增演示素材，可在 PR 中说明由维护者协助上传）。
- **图标与格式**：侧边栏与卡片图标请使用内置 FontAwesome 图标名，正文与界面中不使用 Emoji；提交前请确认不夹带本地临时文件及构建产物。
- **审核与发布**：PR 经管理员审核并合入 `main` 分支后，将自动构建并部署至线上站点。

### [TGNAV - Telegram频道群组导航](https://www.tgnav.org/)



