// 条目上线或更新后，主动通知搜索引擎来抓，不用干等爬虫。
// - IndexNow：Bing、Yandex、Seznam 等共用（Google 不支持，Google 靠 sitemap）。需要 INDEXNOW_KEY，
//   验证文件由 /indexnow.txt 提供。
// - 百度普通收录：需要 BAIDU_PUSH_TOKEN（百度搜索资源平台 → 普通收录 → API 提交里的 token）。
// 两个都没配置就什么也不做；只在生产环境推送，避免本地开发误推线上地址。
import { eq } from 'drizzle-orm'

import { site } from '#/config/site'
import { db } from '#/db/index'
import { libraries } from '#/db/schema'
import { withLocale } from '#/lib/i18n'
import { abs } from '#/lib/seo'
import { topicPath, topicsOf } from '#/lib/topics'

const TIMEOUT = 8000

async function post(url: string, init: RequestInit) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT) })
  return `${res.status} ${(await res.text().catch(() => '')).slice(0, 200)}`
}

export async function pushUrls(urls: string[], baiduUrls: string[] = urls) {
  if (process.env.NODE_ENV !== 'production' || !urls.length) return
  const host = new URL(site.url).host
  const jobs: Array<Promise<unknown>> = []
  const indexNowKey = process.env.INDEXNOW_KEY
  if (indexNowKey) {
    jobs.push(
      post('https://api.indexnow.org/indexnow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({ host, key: indexNowKey, keyLocation: abs('/indexnow.txt'), urlList: urls }),
      }).then((r) => console.info('[indexing] indexnow', r)),
    )
  }
  const baidu = process.env.BAIDU_PUSH_TOKEN
  if (baidu && baiduUrls.length) {
    jobs.push(
      post(`http://data.zz.baidu.com/urls?site=${encodeURIComponent(site.url)}&token=${encodeURIComponent(baidu)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: baiduUrls.join('\n'),
      }).then((r) => console.info('[indexing] baidu', r)),
    )
  }
  const results = await Promise.allSettled(jobs)
  for (const r of results) if (r.status === 'rejected') console.warn('[indexing] push failed', r.reason)
}

/** 某个条目上线 / 更新：推中英文详情页、首页和所属专题页（百度只推中文页）。不等结果、不抛错 */
export function notifyLibraryChanged(slug: string) {
  void (async () => {
    const all = await db.query.libraries.findMany({
      where: eq(libraries.status, 'published'),
      columns: {
        slug: true,
        name: true,
        tagline: true,
        tags: true,
        kind: true,
        frameworks: true,
        styling: true,
        primitives: true,
        uses: true,
        price: true,
        license: true,
      },
    })
    const lib = all.find((l) => l.slug === slug)
    if (!lib) return
    const paths = [`/lib/${slug}`, '/', ...topicsOf(lib, all).map(({ topic }) => topicPath(topic.slug))]
    const zhUrls = paths.map((p) => abs(withLocale(p, 'zh')))
    const enUrls = paths.map((p) => abs(withLocale(p, 'en')))
    await pushUrls([...zhUrls, ...enUrls], zhUrls)
  })().catch((e) => console.warn('[indexing] notify failed', e))
}
