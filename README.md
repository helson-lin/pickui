# 挑组件 PickUI

> 精选可直接落地的 UI 组件库与前端设计工具导航 —— 附真实截图、适用场景、避坑说明与站长点评。

🌐 **线上地址**：[pickui.jarin.me](https://pickui.jarin.me)（中文） · [pickui.jarin.me/en](https://pickui.jarin.me/en)（English）

[![Website](https://img.shields.io/badge/Website-pickui.jarin.me-111827?logo=googlechrome&logoColor=white)](https://pickui.jarin.me)
![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20-339933?logo=nodedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![MCP](https://img.shields.io/badge/MCP-Streamable_HTTP-7C3AED)

![PickUI preview](public/brand/og.png)

PickUI 不只是一个链接列表：每个条目都包含真实截图、适用场景、风险提示和站长点评，并提供可审核的社区投稿与 MCP 接口，让 Coding Agent 也能参与发现、核验和维护组件库。

### 适合谁

- 正在为 React、Vue、Svelte、Angular 等项目选择 UI 组件库的开发者。
- 希望快速比较许可证、价格、适用场景和维护状态的技术负责人。
- 希望通过 Claude Code、Claude Desktop、Cursor 等 Agent 批量发现和提交候选组件库的维护者。

---

## 核心特性

- **多维筛选与专题**：支持按用途、框架、类型、价格与关键词实时筛选，筛选状态同步至 URL，方便分享与 SEO 索引。
- **中英双语（i18n）**：默认 `/` 为中文，`/en` 为英文；支持组件库条目 `translations` JSONB 英文翻译与本期双语标题。
- **深浅色模式**：支持手动切换与系统跟随（原生 `prefers-color-scheme` + `color-scheme`），兼容 Safari 与移动端状态栏配色。
- **用户系统与社区**：支持邮箱验证码注册/登录、Google / GitHub OAuth、个人主页（收藏画廊与评论记录）、自定义/预设/自动生成头像。
- **审核后台（`/admin`）**：一站式管理投稿审核（含实时卡片预览、中英双语编辑、快捷退回理由）、评论审核、用户列表、本期视频配置、Agent Token 与 MCP 调用日志。
- **MCP 协议接入（`/mcp`）**：支持 Claude Code / Claude Desktop / Cursor 等 AI Agent 查重、抓取核验、上传截图并提交新收录或修改提案。
- **SEO / GEO 友好**：自动生成 Open Graph、Twitter Card、JSON-LD 结构化数据、`hreflang`、`sitemap.xml`、`robots.txt`、`llms.txt` 及 IndexNow / 百度主动推送。

---

## 技术栈

| 类别 | 技术选型 |
| --- | --- |
| 框架与路由 | [TanStack Start](https://tanstack.com/start) · TanStack Router · TanStack Query |
| 样式与排版 | Tailwind CSS v4 · Geist / Geist Mono |
| 数据库与 ORM | PostgreSQL 17 · [Drizzle ORM](https://orm.drizzle.team) |
| 身份认证 | [Better Auth](https://www.better-auth.com)（Email OTP + Google + GitHub） |
| AI 协议 | [Model Context Protocol (MCP)](https://modelcontextprotocol.io) Streamable HTTP |
| 图片处理 | Sharp（自动裁剪转 WebP 并清除 EXIF） |
| 运行时与构建 | Vite 8 · Nitro · Node.js |


## 架构概览

```mermaid
flowchart LR
  U[浏览器用户] --> W[TanStack Start Web]
  A[Coding Agent] --> M[MCP Streamable HTTP]
  M --> S[服务端函数与审核流程]
  W --> S
  S --> D[(PostgreSQL)]
  S --> F[Sharp 与持久化上传目录]
```

- Web 前台、管理后台和 API 使用同一套 TanStack Start 应用。
- PostgreSQL 保存用户、组件库、投稿、评论、MCP Token 摘要和调用日志。
- MCP 匿名工具仅提供公开只读能力；抓取、上传和写入类工具需要 Bearer Token，并进入人工审核流程。

---

## 快速开始

### 环境要求

- Node.js >= 20
- pnpm >= 9
- Docker（用于本地 PostgreSQL）

### 本地开发

```bash
# 1. 安装依赖
pnpm install

# 2. 配置环境变量（至少填写 BETTER_AUTH_SECRET）
cp .env.example .env.local

# 3. 启动本地 PostgreSQL（默认映射端口 5434）
pnpm db:up

# 4. 推送表结构并写入初始数据
pnpm db:push
pnpm db:seed

# 5. 启动开发服务器（http://localhost:3300）
pnpm dev
```

### 常用命令

| 命令 | 说明 |
| --- | --- |
| `pnpm dev` | 启动开发服务器（监听 `0.0.0.0:3300`） |
| `pnpm build` | 生产构建（输出至 `.output/`） |
| `pnpm typecheck` | 运行 `tsc --noEmit` 类型检查 |
| `pnpm db:push` | 将 Drizzle Schema 推送至数据库 |
| `pnpm db:studio` | 打开 Drizzle Studio 查看数据库 |
| `pnpm db:seed` | 写入初始组件库数据 |
| `pnpm user:admin <email>` | 将指定已注册邮箱提升为管理员 |
| `pnpm previews [slug]` | 使用 Playwright 截取组件库预览图到 `public/previews/` |

---

## 环境变量

完整示例见 [.env.example](.env.example)：

| 变量名 | 必填 | 说明 |
| --- | --- | --- |
| `DATABASE_URL` | 是 | PostgreSQL 连接串 |
| `BETTER_AUTH_URL` | 是 | 站点完整 URL（如 `http://localhost:3300` 或线上域名） |
| `BETTER_AUTH_SECRET` | 是 | 认证密钥（可用 `pnpm dlx @better-auth/cli secret` 生成） |
| `TRUSTED_ORIGINS` | 否 | 额外允许登录的来源域名（逗号分隔，局域网调试时使用） |
| `ADMIN_EMAILS` | 否 | 注册后自动成为管理员的邮箱列表（逗号分隔） |
| `GOOGLE_CLIENT_ID` / `SECRET` | 否 | Google OAuth 凭证 |
| `GITHUB_CLIENT_ID` / `SECRET` | 否 | GitHub OAuth 凭证 |
| `RESEND_API_KEY` / `MAIL_FROM` | 否 | Resend 发信配置（未配置时验证码直接打印到终端） |
| `GITHUB_API_TOKEN` | 否 | 提高 MCP `inspect_url` 调用 GitHub API 的速率上限 |
| `UPLOAD_DIR` | 否 | 上传文件（头像与投稿截图）持久化目录，默认 `./uploads` |
| `INDEXNOW_KEY` / `BAIDU_PUSH_TOKEN` | 否 | 生产环境上新后自动通知搜索引擎 |

---


## 安全说明

- **凭据全部来自环境变量**：仓库只保留 `.env.example`，`.env`、`.env.*`、`*.local`、上传目录和日志均已加入 `.gitignore`。
- **生产环境必须配置邮件服务**：未配置 `RESEND_API_KEY` 时，开发环境会把验证码打印到服务端终端；生产环境不要依赖此回退行为。
- **MCP Token 不明文落库**：Token 使用安全随机数生成，只在创建时返回一次，数据库仅保存 SHA-256 摘要、前缀、角色和使用时间。
- **最小权限与限流**：匿名调用仅开放必要的只读工具；写操作需要 Token，并按 IP 与 Token 分桶限流。
- **防 SSRF 抓取**：外部检查只接受 HTTPS，拒绝携带账号密码的 URL、localhost、内网和保留地址，并限制 DNS 结果、跳转次数、响应大小与超时时间。
- **生产部署**：使用 HTTPS 反向代理，只信任代理写入的客户端 IP 头；持久化 PostgreSQL 与 `UPLOAD_DIR`，并定期备份。

发现安全问题时，请不要创建包含利用细节或真实凭据的公开 Issue；优先通过 GitHub Security Advisory 私下报告。

## 账号与权限

- **登录方式**：支持邮箱 + 密码（注册需 6 位邮箱验证码）、Google、GitHub。
- **管理员权限**：配置 `ADMIN_EMAILS` 后注册，或注册后执行 `pnpm user:admin you@example.com`。管理员可进入 `/admin` 审核投稿与评论、查看用户列表、配置本期视频并管理 MCP Token。
- **头像存储**：默认按用户生成唯一几何头像，也支持选择预设或上传自定义图片（服务端通过 Sharp 转为 `256×256` WebP 并去除 EXIF，保存在 `UPLOAD_DIR`）。

---

## MCP 接入指南

1. 使用管理员账号登录，进入 **后台 → Token 与日志** 生成一个 API Token（仅展示一次）。
2. 在客户端中配置 Streamable HTTP 端点 `/mcp`，例如 Claude Code：
   ```bash
   claude mcp add --transport http pickui https://pickui.jarin.me/mcp \
     --header "Authorization: Bearer <YOUR_TOKEN>"
   ```
3. 支持的 MCP 工具：
   - **公开只读**：`get_taxonomy`、`search_libraries`、`get_library`
   - **需认证写入**：`inspect_url`、`upload_screenshot`、`submit_library`、`propose_edit`、`get_submission`、`list_submissions`、`update_submission`、`set_current_episode`
4. 也支持通过 HTTP 接口直接上传投稿截图（统一裁剪为 `1200×714` WebP，≤ 8 MB）：
   ```bash
   curl -X POST https://<domain>/api/mcp/upload \
     -H "Authorization: Bearer <YOUR_TOKEN>" \
     -H "Content-Type: image/png" \
     --data-binary @shot.png
   ```

---

## 项目结构

```text
├── public/
│   ├── brand/                # 品牌 Logo、OG 分享图（1200×630）
│   └── previews/             # 静态组件库预览图（WebP 多尺寸）
├── scripts/                  # 预览图抓取、变体生成与批量维护脚本
└── src/
    ├── components/           # 通用 UI、卡片、预览框、评论、导航与页脚
    ├── config/               # 站点信息、联系方式与默认期数配置（site.ts）
    ├── db/                   # Drizzle Schema、连接池、种子数据与管理员脚本
    ├── lib/                  # i18n、SEO/JSON-LD、分类枚举、审核规则、统计与鉴权
    ├── routes/
    │   ├── _site/            # 公开前台（首页、详情页、专题页、个人主页）
    │   ├── admin/            # 管理后台（投稿、评论、用户、期数、Token）
    │   └── api/              # Auth、MCP、上传、站点地图等接口路由
    └── server/               # 服务端函数与 MCP 工具实现
```

---

## 生产构建与运行

```bash
pnpm install --frozen-lockfile
pnpm build
node --env-file=.env.local .output/server/index.mjs
```

> 部署时请将 `UPLOAD_DIR`（默认 `./uploads`）挂载至持久化存储目录，避免重新部署丢失用户头像与投稿截图。

### 上线检查清单

- 使用 `pnpm install --frozen-lockfile` 安装锁定依赖，并执行 `pnpm typecheck`、`pnpm build`。
- 生成足够强的 `BETTER_AUTH_SECRET`，配置生产域名、可信来源与 OAuth 回调地址。
- 配置 Resend 发信，避免验证码回退到服务端日志。
- 为 PostgreSQL 和 `UPLOAD_DIR` 配置持久化、备份与恢复策略。
- 在应用前部署 HTTPS 反向代理，并正确传递 `X-Real-IP` / `X-Forwarded-For`。
- 将 IndexNow、百度推送和 GitHub API Token 作为可选环境变量注入，不写入镜像或仓库。

## 参与贡献

1. 先创建 Issue 说明问题、使用场景或希望收录的能力。
2. Fork 仓库并创建独立分支，保持改动范围清晰。
3. 提交前至少运行 `pnpm typecheck` 与 `pnpm build`；涉及数据库时同时验证迁移或 Schema 变更。
4. PR 中说明行为变化、验证方式、界面截图和部署影响；不要提交 `.env`、真实 Token、用户上传文件或生产数据库。
