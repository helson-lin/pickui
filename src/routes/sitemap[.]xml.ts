// sitemap.xml：列出所有可索引的双语页面（zh + /en），并带上完整的双向 hreflang 标注。
// 后台、登录、提交接口都在 robots.txt 里挡掉了，这里不出现。
import { createFileRoute } from '@tanstack/react-router'
import { desc, eq } from 'drizzle-orm'

import { db } from '#/db/index'
import { libraries } from '#/db/schema'
import { withLocale } from '#/lib/i18n'
import { abs } from '#/lib/seo'
import { liveTopics, topicItems, topicPath } from '#/lib/topics'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

type SitemapEntry = {
  path: string
  lastmod: Date
  priority: string
  changefreq: 'daily' | 'weekly' | 'monthly'
}

function renderBilingualEntry(entry: SitemapEntry): string {
  const zhUrl = esc(abs(withLocale(entry.path, 'zh')))
  const enUrl = esc(abs(withLocale(entry.path, 'en')))
  const lastmod = entry.lastmod.toISOString()
  const alternates = [
    `    <xhtml:link rel="alternate" hreflang="zh-CN" href="${zhUrl}"/>`,
    `    <xhtml:link rel="alternate" hreflang="zh-Hans" href="${zhUrl}"/>`,
    `    <xhtml:link rel="alternate" hreflang="en" href="${enUrl}"/>`,
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${zhUrl}"/>`,
  ].join('\n')

  return [zhUrl, enUrl]
    .map(
      (loc) =>
        `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n${alternates}\n    <changefreq>${entry.changefreq}</changefreq>\n    <priority>${entry.priority}</priority>\n  </url>`,
    )
    .join('\n')
}

export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET: async () => {
        const rows = await db
          .select({
            slug: libraries.slug,
            name: libraries.name,
            tagline: libraries.tagline,
            tags: libraries.tags,
            updatedAt: libraries.updatedAt,
            kind: libraries.kind,
            frameworks: libraries.frameworks,
            styling: libraries.styling,
            primitives: libraries.primitives,
            uses: libraries.uses,
            price: libraries.price,
            license: libraries.license,
          })
          .from(libraries)
          .where(eq(libraries.status, 'published'))
          .orderBy(desc(libraries.updatedAt))

        const newest = rows[0]?.updatedAt ?? new Date()
        const entries: SitemapEntry[] = [
          { path: '/', lastmod: newest, priority: '1.0', changefreq: 'daily' },
          { path: '/topics', lastmod: newest, priority: '0.7', changefreq: 'weekly' },
          // 专题页的更新时间 = 其中最新一条的更新时间；条目太少的专题不进 sitemap
          ...liveTopics(rows).map(({ topic }) => ({
            path: topicPath(topic.slug),
            lastmod: topicItems(topic, rows).reduce((m, r) => (r.updatedAt > m ? r.updatedAt : m), new Date(0)),
            priority: '0.9',
            changefreq: 'weekly' as const,
          })),
          ...rows.map((r) => ({
            path: `/lib/${r.slug}`,
            lastmod: r.updatedAt,
            priority: '0.8',
            changefreq: 'weekly' as const,
          })),
        ]

        const body = entries.map(renderBilingualEntry).join('\n')

        return new Response(
          `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n        xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${body}\n</urlset>\n`,
          { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=1800' } },
        )
      },
    },
  },
})
