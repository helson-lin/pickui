<p align="center">
  <a href="https://pickui.jarin.me">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="./public/brand/pickui-icon-light.svg">
      <source media="(prefers-color-scheme: light)" srcset="./public/brand/pickui-icon.svg">
      <img src="./public/brand/pickui-icon.svg" width="72" height="72" alt="PickUI logo">
    </picture>
  </a>
</p>

<h1 align="center">PickUI · 挑组件</h1>

<p align="center">
  <strong>帮开发者更快选对 UI 组件库，也让 Coding Agent 参与发现、核验与维护。</strong>
</p>

<p align="center">
  精选可直接落地的 UI 组件库与前端设计工具。每个条目都包含真实截图、适用场景、风险提示与站长点评，而不只是一个链接。
</p>

<p align="center">
  <a href="https://pickui.jarin.me"><strong>在线体验</strong></a> ·
  <a href="https://pickui.jarin.me/en">English</a> ·
  <a href="#快速开始">本地运行</a> ·
  <a href="#mcp--agent">接入 Agent</a> ·
  <a href="https://github.com/helson-lin/pickui/issues">Issues</a>
</p>

<p align="center">
  <a href="https://github.com/helson-lin/pickui/blob/main/LICENSE"><img src="https://img.shields.io/github/license/helson-lin/pickui?style=flat-square" alt="MIT License"></a>
  <img src="https://img.shields.io/badge/Node.js-%3E%3D20-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js >= 20">
  <img src="https://img.shields.io/badge/TypeScript-6-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 6">
  <img src="https://img.shields.io/badge/MCP-Streamable_HTTP-7C3AED?style=flat-square" alt="MCP Streamable HTTP">
</p>

<p align="center">
  <a href="https://pickui.jarin.me">
    <img src="./public/brand/og.png" alt="PickUI product preview">
  </a>
</p>

## 为什么做 PickUI

选择组件库往往不是“搜到一个能用的”这么简单。你还需要判断它是否适合当前框架、许可证是否可接受、维护是否活跃、设计风格是否匹配，以及落地时有哪些坑。

PickUI 把这些分散的信息整理成可比较、可筛选、可持续维护的产品：

| 能力 | PickUI 的做法 |
| --- | --- |
| 发现 | 按用途、框架、类型、价格与关键词筛选，筛选状态可通过 URL 分享 |
| 判断 | 提供真实截图、适用场景、风险提示和站长点评 |
| 协作 | 用户可收藏、评论和投稿，管理员通过工作台统一审核 |
| Agent | 通过 MCP 完成查重、网页核验、截图上传、投稿和修改提案 |

## 核心能力

- **策展式组件库导航**：不是简单聚合链接，而是围绕“是否值得用于真实项目”补充决策信息。
- **完整社区工作流**：邮箱验证码与 OAuth 登录、收藏、评论、个人主页、投稿和审核后台。
- **Agent-native 维护**：Claude Code、Claude Desktop、Cursor 等客户端可通过 MCP 读取目录、核验候选项目并提交内容。
- **中英双语**：中文与英文路由、条目翻译和专题内容独立维护。
- **SEO / GEO 友好**：包含 Open Graph、JSON-LD、`hreflang`、站点地图、RSS、`llms.txt` 与搜索引擎推送。
- **面向生产环境**：Token 摘要存储、分桶限流、SSRF 防护、图片压缩与 EXIF 清理。

## 作为基础框架

PickUI 既是一个可直接使用的组件库导航，也是一套适合二次开发的全栈内容平台基础框架。它已经打通“内容发现 → 用户互动 → 社区投稿 → 人工审核 → 多语言发布 → Agent 协作”的完整链路。

### 适合改造成

| 项目类型 | 可复用的能力 | 主要改造点 |
| --- | --- | --- |
| 垂直资源导航 | 搜索筛选、分类专题、详情页、收藏与评论 | 替换分类体系、条目字段与品牌视觉 |
| SaaS / AI 工具目录 | 官网核验、定价与许可证信息、社区投稿、SEO | 增加产品指标、榜单或商业化字段 |
| 模板 / 插件 / MCP Server 市场 | 卡片与详情、截图处理、审核后台、Agent 接口 | 调整安装方式、兼容性与版本数据 |
| 案例或作品展示社区 | 用户主页、收藏、评论、图片上传与审核 | 扩展作者信息、作品媒体和互动规则 |
| 行业知识库 / 内容策展平台 | 双语内容、专题聚合、结构化数据、RSS | 调整内容模型与编辑流程 |
| Agent 可维护的数据目录 | MCP 查询、网页抓取核验、投稿与修改提案 | 定义领域工具、权限和审核策略 |

### 可以直接复用

- TanStack Start 全栈应用结构，以及前台、管理后台和 API 的组织方式。
- Better Auth 登录体系、OAuth、邮箱验证、用户资料和管理员角色。
- PostgreSQL + Drizzle 的内容、用户、投稿、评论与审计数据基础。
- 搜索筛选、专题、详情、收藏、评论、投稿和人工审核流程。
- Sharp 图片上传处理、尺寸标准化、WebP 转换和 EXIF 清理。
- 中英双语路由、SEO / GEO、站点地图、RSS 与结构化数据。
- MCP Token、调用日志、限流、网页安全抓取和 Agent 写入审核。

二次开发通常只需要替换领域数据模型、分类体系、卡片/详情字段和视觉品牌；如果项目依赖实时协同、复杂交易结算或高频流式数据，则需要额外引入相应的实时服务、支付与消息基础设施。

## 快速开始

### 环境要求

- Node.js >= 20
- pnpm >= 9
- Docker（用于本地 PostgreSQL）

### 本地运行

```bash
git clone https://github.com/helson-lin/pickui.git
cd pickui
pnpm install

cp .env.example .env.local
# 编辑 .env.local，至少设置 BETTER_AUTH_SECRET

pnpm db:up
pnpm db:push
pnpm db:seed
pnpm dev
```

打开 [http://localhost:3300](http://localhost:3300)。

### 常用命令

| 命令 | 说明 |
| --- | --- |
| `pnpm dev` | 启动开发服务器 |
| `pnpm build` | 构建生产版本到 `.output/` |
| `pnpm typecheck` | 执行 TypeScript 类型检查 |
| `pnpm db:up` | 启动本地 PostgreSQL |
| `pnpm db:push` | 将 Drizzle Schema 推送至数据库 |
| `pnpm db:studio` | 打开 Drizzle Studio |
| `pnpm db:seed` | 写入初始组件库数据 |
| `pnpm user:admin <email>` | 将已注册用户提升为管理员 |
| `pnpm previews [slug]` | 使用 Playwright 生成预览图 |

## MCP / Agent

PickUI 提供基于 Streamable HTTP 的 MCP 服务，让 Coding Agent 不只“读取列表”，还可以参与内容维护。

### 能做什么

| 权限 | 工具 |
| --- | --- |
| 公开只读 | `get_taxonomy`、`search_libraries`、`get_library` |
| Token 认证 | `inspect_url`、`upload_screenshot`、`submit_library`、`propose_edit`、`get_submission`、`list_submissions`、`update_submission`、`set_current_episode` |

写操作不会直接发布到前台，而是进入人工审核流程。

### Claude Code 示例

1. 使用管理员账号登录 PickUI，在 **后台 → Token 与日志** 创建 Token。Token 只展示一次。
2. 添加 MCP 服务：

```bash
claude mcp add --transport http pickui https://pickui.jarin.me/mcp \
  --header "Authorization: Bearer <YOUR_TOKEN>"
```

也可以通过 HTTP 上传投稿截图；服务端会将图片裁剪为 `1200×714` WebP，并限制文件大小不超过 8 MB：

```bash
curl -X POST https://<domain>/api/mcp/upload \
  -H "Authorization: Bearer <YOUR_TOKEN>" \
  -H "Content-Type: image/png" \
  --data-binary @shot.png
```

## 架构

```mermaid
flowchart TB
  U[浏览器用户] --> W[TanStack Start]
  A[Coding Agent] --> M[MCP Streamable HTTP]
  W --> S[服务端函数与审核流程]
  M --> S
  S --> D[(PostgreSQL)]
  S --> F[Sharp 与持久化文件]
```

- 前台、管理后台与 API 由同一个 TanStack Start 应用提供。
- PostgreSQL 保存用户、组件库、投稿、评论、Token 摘要与调用日志。
- MCP 匿名调用仅开放只读工具；认证写操作进入统一审核流程。
- Sharp 负责头像与投稿截图的裁剪、WebP 转换和 EXIF 清理。

## 技术栈

| 领域 | 技术 |
| --- | --- |
| Web | TanStack Start · TanStack Router · TanStack Query |
| UI | React · Tailwind CSS v4 · Geist |
| 数据 | PostgreSQL 17 · Drizzle ORM |
| 认证 | Better Auth · Email OTP · Google / GitHub OAuth |
| Agent | Model Context Protocol · Streamable HTTP |
| 图片 | Sharp |
| 构建与运行 | TypeScript · Vite 8 · Nitro · Node.js |

## 项目结构

```text
├── public/
│   ├── brand/                # 品牌资源与 OG 图片
│   └── previews/             # 组件库预览图
├── scripts/                  # 截图、图片变体和批量维护脚本
└── src/
    ├── components/           # 通用 UI 与业务组件
    ├── config/               # 站点配置
    ├── db/                   # Drizzle Schema、连接与种子数据
    ├── lib/                  # i18n、SEO、鉴权与审核规则
    ├── routes/
    │   ├── _site/            # 公开站点
    │   ├── admin/            # 管理后台
    │   └── api/              # Auth、MCP 与上传接口
    └── server/               # 服务端函数与 MCP 实现
```

## 配置

完整模板见 [`.env.example`](.env.example)。

<details>
<summary><strong>查看环境变量</strong></summary>

| 变量 | 必填 | 用途 |
| --- | --- | --- |
| `DATABASE_URL` | 是 | PostgreSQL 连接串 |
| `BETTER_AUTH_URL` | 是 | 站点完整 URL |
| `BETTER_AUTH_SECRET` | 是 | 认证密钥 |
| `TRUSTED_ORIGINS` | 否 | 额外可信来源，逗号分隔 |
| `ADMIN_EMAILS` | 否 | 注册后自动成为管理员的邮箱 |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | 否 | Google OAuth |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | 否 | GitHub OAuth |
| `RESEND_API_KEY` / `MAIL_FROM` | 否 | 邮件验证码 |
| `GITHUB_API_TOKEN` | 否 | 提高 MCP 调用 GitHub API 的速率上限 |
| `UPLOAD_DIR` | 否 | 上传文件持久化目录，默认 `./uploads` |
| `INDEXNOW_KEY` / `BAIDU_PUSH_TOKEN` | 否 | 搜索引擎主动推送 |

</details>

生成认证密钥：

```bash
pnpm dlx @better-auth/cli secret
```

## 生产部署

```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm build
node --env-file=.env.local .output/server/index.mjs
```

部署前请确认：

- 为 PostgreSQL 与 `UPLOAD_DIR` 配置持久化、备份和恢复策略。
- 使用 HTTPS 反向代理，并正确处理 `X-Real-IP` / `X-Forwarded-For`。
- 配置生产域名、可信来源、OAuth 回调地址和 Resend 发信。
- 将 Token 作为环境变量或 Secret 注入，不写入镜像和仓库。

## 安全

- `.env`、`.env.*`、`*.local`、上传目录和日志均已被 `.gitignore` 排除。
- MCP Token 由安全随机数生成，只在创建时返回一次，数据库仅保存 SHA-256 摘要和必要元数据。
- 匿名和认证请求分别按 IP、Token 限流。
- 外部抓取仅允许 HTTPS，并拒绝账号密码 URL、localhost、内网与保留地址；同时限制 DNS 结果、跳转、响应大小和超时。
- 上传图片会被重新编码为 WebP 并清除 EXIF。

如发现安全问题，请不要在公开 Issue 中附带利用细节或真实凭据；请通过 [GitHub Security Advisory](https://github.com/helson-lin/pickui/security/advisories/new) 私下报告。

## 贡献

欢迎提交组件库、修复问题或改进产品体验：

1. 先通过 [Issue](https://github.com/helson-lin/pickui/issues/new) 说明问题或提案。
2. Fork 仓库并从 `main` 创建独立分支。
3. 修改后运行 `pnpm typecheck` 与 `pnpm build`。
4. 在 PR 中说明行为变化、验证方式、界面截图及部署影响。

请勿提交 `.env`、真实 Token、用户上传文件或生产数据库。

## License

PickUI 基于 [MIT License](LICENSE) 开源。
