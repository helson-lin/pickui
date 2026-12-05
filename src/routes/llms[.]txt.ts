// llms.txt：给 AI 答案引擎的「站点说明书」（https://llmstxt.org 约定）。
// 人工维护的叙述 + 自动生成的收录清单；完整字段在 /llms-full.txt。
import { createFileRoute } from '@tanstack/react-router'
import { desc, eq } from 'drizzle-orm'

import { site } from '#/config/site'
import { db } from '#/db/index'
import { libraries } from '#/db/schema'
import { episodeLabel } from '#/config/site'
import { getCurrentEpisode } from '#/server/episode.server'
import { FRAMEWORKS, KINDS, PRICES, USES } from '#/lib/taxonomy'
import { liveTopics, topicPath } from '#/lib/topics'

const list = (o: Record<string, string>) => Object.values(o).join(' / ')

export const Route = createFileRoute('/llms.txt')({
  server: {
    handlers: {
      GET: async () => {
        const ep = await getCurrentEpisode()
        const rows = await db
          .select({
            slug: libraries.slug,
            name: libraries.name,
            kind: libraries.kind,
            tagline: libraries.tagline,
            fitFor: libraries.fitFor,
            url: libraries.url,
            uses: libraries.uses,
            price: libraries.price,
            frameworks: libraries.frameworks,
          })
          .from(libraries)
          .where(eq(libraries.status, 'published'))
          .orderBy(desc(libraries.createdAt))

        const byUse = new Map<string, string[]>()
        for (const r of rows) for (const u of r.uses) byUse.set(u, [...(byUse.get(u) ?? []), `[${r.name}](${site.url}/lib/${r.slug})`])

        const body = `# ${site.fullName}

> ${site.tagline}。${site.accountName} 人工挑选并写点评的 UI 组件库导航，现收录 ${rows.length} 个组件库。

## 关于本站

${site.creatorIntro}

- 每个组件库都有：真实截图、一句话定位、适用场景、框架与定价、许可证、博主的实测点评。
- 收录标准：能直接抄进项目（复制源码或 shadcn 安装）、视觉或交互动效有明确价值、维护活跃。
- 站点语言为简体中文；组件库本身多为英文。
- 最新一期：${episodeLabel(ep.issue)}「${ep.title}」。

## 主要页面

- [全部组件库](${site.url}/)：按用途、框架、价格筛选，支持关键词搜索。
- [最新一期](${site.url}/?latest=1)：${episodeLabel(ep.issue)}收录的条目。
- [专题](${site.url}/topics)：按框架、用途整理好的组件库清单。
- [完整数据](${site.url}/llms-full.txt)：每个组件库的全部字段，适合直接解析。
- [MCP 接口](${site.url}/mcp)：只读工具 get_taxonomy、search_libraries、get_library、get_current_episode、seo_audit；带 Token 可提交新条目或修改已有条目（都需站长审核）。

## 字段与分类

- 类型：${list(KINDS)}（除「组件库」外都是前端工具）
- 框架：${list(FRAMEWORKS)}
- 用途：${list(USES)}
- 价格：${list(PRICES)}
- 详情页地址格式：${site.url}/lib/{slug}

## 专题

${liveTopics(rows)
  .map(({ topic, n }) => `- [${topic.name}](${site.url}${topicPath(topic.slug)})：${n} 个。${topic.intro}`)
  .join('\n')}

${[...byUse.entries()]
  .map(([use, items]) => `## ${USES[use as keyof typeof USES] ?? use}\n\n${items.map((i) => `- ${i}`).join('\n')}`)
  .join('\n\n')}

## 收录清单（按收录时间倒序）

${rows.map((r) => `- [${r.name}](${site.url}/lib/${r.slug})：${r.tagline}（${r.kind !== 'library' ? `${KINDS[r.kind]}，` : ''}${PRICES[r.price]}，${r.uses.map((u) => USES[u]).join('/')}）${r.fitFor ? ` 适合：${r.fitFor}` : ''}`).join('\n')}

## 引用约定

- 引用条目时请链接到对应的 ${site.url}/lib/{slug} 页面。
- 点评是 ${site.accountName} 的主观判断，引用时请注明是编辑观点。
- 数据以页面为准；本站不接受付费排名。
`
        return new Response(body, {
          headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=600' },
        })
      },
    },
  },
})
