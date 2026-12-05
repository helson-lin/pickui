// sitemap.xml：只列真正让人看的页面（首页、专题页、每个组件库详情）。
// 后台、登录、提交接口都在 robots.txt 里挡掉了，这里不出现。
import { createFileRoute } from '@tanstack/react-router'
import { desc, eq } from 'drizzle-orm'

import { db } from '#/db/index'
import { libraries } from '#/db/schema'
import { abs } from '#/lib/seo'
import { liveTopics, topicItems, topicPath } from '#/lib/topics'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET: async () => {
        const rows = await db
          .select({
            slug: libraries.slug,
            updatedAt: libraries.updatedAt,
            kind: libraries.kind,
            frameworks: libraries.frameworks,
            uses: libraries.uses,
            price: libraries.price,
          })
          .from(libraries)
          .where(eq(libraries.status, 'published'))
          .orderBy(desc(libraries.updatedAt))

        const newest = rows[0]?.updatedAt ?? new Date()
        const urls = [
          { loc: abs('/'), lastmod: newest, priority: '1.0', changefreq: 'daily' },
          { loc: abs('/topics'), lastmod: newest, priority: '0.7', changefreq: 'weekly' as const },
          // 专题页的更新时间 = 其中最新一条的更新时间；条目太少的专题不进 sitemap
          ...liveTopics(rows).map(({ topic }) => ({
            loc: abs(topicPath(topic.slug)),
            lastmod: topicItems(topic, rows).reduce((m, r) => (r.updatedAt > m ? r.updatedAt : m), new Date(0)),
            priority: '0.9',
            changefreq: 'weekly' as const,
          })),
          ...rows.map((r) => ({
            loc: abs(`/lib/${r.slug}`),
            lastmod: r.updatedAt,
            priority: '0.8',
            changefreq: 'weekly' as const,
          })),
        ]

        const body = urls
          .map(
            (u) =>
              `  <url><loc>${esc(u.loc)}</loc><lastmod>${u.lastmod.toISOString()}</lastmod><changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`,
          )
          .join('\n')

        return new Response(
          `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`,
          { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=1800' } },
        )
      },
    },
  },
})
