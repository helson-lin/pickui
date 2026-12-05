# 挑组件 PickUI

收录 UI 组件库的网站：按用途、框架、价格筛选，每个库附博主点评。

技术栈：TanStack Start · TanStack Router / Query · Drizzle + PostgreSQL · Tailwind CSS v4 · Better Auth · MCP

## 本地开发

```bash
pnpm install
cp .env.example .env.local   # 填 BETTER_AUTH_SECRET
pnpm db:up                   # 用 Docker 启动 Postgres（端口 5434）
pnpm db:push                 # 建表
pnpm db:seed                 # 写入初始组件库
pnpm dev                     # http://localhost:3300（同时监听 0.0.0.0）
```

## 账号

- 登录方式：邮箱 + 密码（注册时发 6 位验证码）、Google、GitHub。第三方登录要在 `.env.local` 填对应的 Client ID / Secret，回调地址见 `.env.example`。
- 没配置发信服务时，验证码会打印在 `pnpm dev` 的终端里。
- 站长（评论里显示「博主」、可删除和置顶任意评论）：把邮箱填进 `ADMIN_EMAILS` 再注册，或者注册后运行 `pnpm user:admin 你的邮箱`。
- 用局域网 IP 打开时，要把地址加进 `TRUSTED_ORIGINS`，否则登录会被拒绝。
- 头像：没上传时按账号自动生成一个几何头像；也可以选 8 个预设之一，或上传图片（浏览器里裁剪，服务端用 sharp 转成 256×256 WebP 并去掉 EXIF）。上传的文件存在 `UPLOAD_DIR`（默认 `./uploads`），部署时要放在持久化磁盘上。

## 让 agent 提交组件库（MCP）

1. 用站长账号登录，打开右上角「后台」→「Token 与日志」，生成一个 Token（只显示一次）。
2. 按页面上的命令接入，例如 Claude Code：
   `claude mcp add --transport http pickui http://localhost:3300/mcp --header "Authorization: Bearer <Token>"`
3. 对 agent 说：「帮我找 3 个最近新出的 React 动效组件库，查重后提交收录」。
4. 回到「后台」→「提交审核」：看卡片预览和字段证据，改字段、补点评，然后「通过并上线」「打回修改」或「拒绝」。没有问题标记的提交可以批量通过。

MCP 地址 `/mcp`（Streamable HTTP，无会话模式）。工具：`get_taxonomy`、`search_libraries`、`get_library`、`inspect_url`、`upload_screenshot`、`submit_library`、`propose_edit`、`get_submission`、`list_submissions`、`update_submission`。
不带 Token 只能用 `get_taxonomy`、`search_libraries`、`get_library`。服务端会自己打开官网和 GitHub 核对信息，并检查 agent 给的原文摘录是否真的在来源页面上。

修改已上线条目：对 agent 说「把 Sombra 的类型改成背景与渐变，补一句适合人群」。agent 会 `search_libraries` → `get_library` 读当前值 → `propose_edit` 只提交改动和原因。修改同样进「提交审核」，标签是「修改 · slug」，展开后有原值 / 新值对照表，点「通过并更新」才写入。slug 和官网地址不能通过 MCP 改；条目在提交后又被改过时不能直接通过，只能打回。修改类提交不参与批量通过。

条目字段里的「类型」（组件库 / 背景与渐变 / 图标 / 动效工具 / 配色 / 字体 / 其他工具）和「选型短评」（适合谁 + 风险，风险必须附证据链接，前台显示核实月份）也都可以通过 MCP 提交和修改。

截图：先 `upload_screenshot`（base64）拿到 `path`，再传给 `submit_library` / `update_submission` 的 `screenshot`；上线后它就是卡片预览图。也可以用 HTTP 接口上传：

```bash
curl -X POST https://<域名>/api/mcp/upload \
  -H "Authorization: Bearer <Token>" \
  -H "Content-Type: image/png" --data-binary @shot.png
# → { "path": "/uploads/submissions/…webp" }
```

图片统一裁成 1200×714 的 WebP，≤ 8 MB，只接受 PNG / JPEG / WebP。
可选：配置 `GITHUB_API_TOKEN` 提高 GitHub 接口的调用额度（未配置时每小时 60 次）。

## 目录

- `src/config/site.ts` — 账号名、平台链接、品牌色、本期的默认值（之后在后台「期数」页或 MCP 的 set_current_episode 切换）。上线前替换方括号占位。
- `src/lib/taxonomy.ts` — 框架、用途、价格等枚举，筛选和校验共用。
- `src/db/seed-data.ts` — 初始组件库数据（点评为示例文字，上线前替换）。
- `src/components/previews.tsx` — 卡片预览：有截图显示截图，没有就用手绘示意。
- `scripts/capture-previews.ts` — 截取各组件库的特色组件生成预览图（`pnpm previews`，或 `pnpm previews <slug>` 只截一个）。新增组件库时在里面加一条：页面地址 + 截取区域。截图存在 `public/previews/`。
- `src/routes/_site/index.tsx` — 首页，筛选条件存在 URL 里（可分享）。
- `src/routes/_site/lib.$slug.tsx` — 组件库详情页（含评论）。
- `src/routes/_site/u.$handle.tsx` — 用户主页。
- `src/routes/login.tsx` — 登录 / 注册 / 验证码 / 重置密码。
- `src/lib/auth.ts` — Better Auth 配置。
- `src/lib/moderation.ts` — 评论自动审核规则（链接、敏感词、新账号限速）。
- `src/server/*` — 服务端函数（组件库、收藏、评论、个人资料、后台）。
- `src/server/mcp/*` — MCP 工具、网页抓取与摘录核对（带内网地址拦截）。
- `src/server/submissions.server.ts` — 查重、提交、审核上线的核心逻辑。
- `src/routes/admin/*` — 审核后台：提交审核、评论审核、Token 与调用日志。
