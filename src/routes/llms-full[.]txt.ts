// llms-full.txt：整个目录的完整字段，给需要「一次读完」的模型用。
// 与 llms.txt 的分工：llms.txt 是导读，这里是数据。
import { createFileRoute } from '@tanstack/react-router'
import { desc, eq } from 'drizzle-orm'

import { site } from '#/config/site'
import { db } from '#/db/index'
import { libraries } from '#/db/schema'
import { FRAMEWORKS, KINDS, PRICES, STYLING, USES } from '#/lib/taxonomy'

const month = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
const line = (label: string, value: string | number | null | undefined) => (value ? `- ${label}: ${value}\n` : '')

export const Route = createFileRoute('/llms-full.txt')({
  server: {
    handlers: {
      GET: async () => {
        const rows = await db
          .select()
          .from(libraries)
          .where(eq(libraries.status, 'published'))
          .orderBy(desc(libraries.createdAt))

        const header = `# ${site.fullName} —— 完整收录数据

> ${site.tagline}。共 ${rows.length} 个组件库，字段由 ${site.accountName} 人工核对，最后一条更新于 ${rows[0]?.updatedAt?.toISOString() ?? '未知'}。

分类取值：类型 ${Object.values(KINDS).join(' / ')}；框架 ${Object.values(FRAMEWORKS).join(' / ')}；用途 ${Object.values(USES).join(' / ')}；价格 ${Object.values(PRICES).join(' / ')}；样式 ${Object.values(STYLING).join(' / ')}。

`

        const body = rows
          .map((l) => {
            const parts = [
              `## ${l.name}\n\n`,
              line('slug', l.slug),
              line('类型', KINDS[l.kind]),
              line('官网', l.url),
              line('仓库', l.repoUrl),
              line('定位', l.tagline),
              line('页面', `${site.url}/lib/${l.slug}`),
              line('框架', l.frameworks.map((f) => FRAMEWORKS[f]).join(' / ')),
              line('样式方案', l.styling.map((s) => STYLING[s]).join(' / ')),
              line('底层原语', l.primitives),
              line('价格', PRICES[l.price]),
              line('许可证', l.license),
              line('组件数', l.componentCount),
              line('用途', l.uses.map((u) => USES[u]).join(' / ')),
              line('标签', l.tags.join(' / ')),
              line('收录期数', l.issue),
              line('适合', l.fitFor),
              line('风险', l.caveat && `${l.caveat}${l.caveatCheckedAt ? `（核实于 ${month(l.caveatCheckedAt)}）` : ''}${l.caveatSource ? ` 来源：${l.caveatSource}` : ''}`),
              line('博主点评', l.note),
              line('更新时间', l.updatedAt.toISOString()),
            ]
            return parts.join('')
          })
          .join('\n')

        return new Response(header + body, {
          headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=600' },
        })
      },
    },
  },
})
