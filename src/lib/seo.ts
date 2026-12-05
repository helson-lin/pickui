// SEO / GEO 的公共部分：绝对地址、每页 meta、结构化数据。
// 规则：title 里带上站点名；description 写给人和模型看的一句话；canonical 永远用绝对地址。
import { site } from '#/config/site'
import { ogLocale, withLocale } from './i18n'
import type { Locale } from './i18n'
import { FRAMEWORKS, KINDS, PRICES } from './taxonomy'
import type { Framework, Kind, Price } from './taxonomy'

/** 绝对地址。canonical、sitemap、og:image 都必须绝对 */
export const abs = (path: string) => `${site.url}${path.startsWith('/') ? path : `/${path}`}`

type MetaTag = { title: string } | { name: string; content: string } | { property: string; content: string }
type LinkTag = { rel: string; href: string; hrefLang?: string }

/** 生成一页的 head：title、description、Open Graph、Twitter、canonical 与 hreflang */
export function pageSeo(opts: {
  title: string
  description: string
  path: string
  image?: string | null
  type?: 'website' | 'article' | 'profile'
  noindex?: boolean
  locale?: Locale
}): { meta: MetaTag[]; links: LinkTag[] } {
  const locale = opts.locale ?? 'zh'
  const url = abs(withLocale(opts.path, locale))
  const zhUrl = abs(withLocale(opts.path, 'zh'))
  const enUrl = abs(withLocale(opts.path, 'en'))
  const image = abs(opts.image ?? '/brand/og.png?v=2')
  const meta: MetaTag[] = [
    { title: opts.title },
    { name: 'description', content: opts.description },
    { property: 'og:title', content: opts.title },
    { property: 'og:description', content: opts.description },
    { property: 'og:url', content: url },
    { property: 'og:type', content: opts.type ?? 'website' },
    { property: 'og:image', content: image },
    { property: 'og:site_name', content: site.fullName },
    { property: 'og:locale', content: ogLocale(locale) },
    { property: 'og:locale:alternate', content: ogLocale(locale === 'zh' ? 'en' : 'zh') },
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:url', content: url },
    { name: 'twitter:title', content: opts.title },
    { name: 'twitter:description', content: opts.description },
    { name: 'twitter:image', content: image },
  ]
  if (opts.noindex) meta.push({ name: 'robots', content: 'noindex,nofollow' })
  return {
    meta,
    links: [
      { rel: 'canonical', href: url },
      { rel: 'alternate', hrefLang: 'zh-CN', href: zhUrl },
      { rel: 'alternate', hrefLang: 'en', href: enUrl },
      { rel: 'alternate', hrefLang: 'x-default', href: zhUrl },
    ],
  }
}

/** 结构化数据（schema.org），给搜索引擎和 AI 答案引擎看 */
export const jsonLd = (data: unknown) => ({
  type: 'application/ld+json',
  children: JSON.stringify(data),
})

/**
 * 站长（作者）。每处引用都带上 name：Google 不会跨页面解析 @id，
 * 只写 { '@id': … } 的话，详情页和专题页会报「author 缺少 name」。
 */
const creator = () => ({ '@type': 'Person', '@id': `${site.url}/#creator`, name: site.accountName, url: site.url })

/** 站点级：谁在做这个站、站内搜索在哪 */
export function websiteSchema() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${site.url}/#website`,
        url: site.url,
        name: site.fullName,
        alternateName: site.nameEn,
        description: site.tagline,
        inLanguage: 'zh-CN',
        publisher: creator(),
        potentialAction: {
          '@type': 'SearchAction',
          target: { '@type': 'EntryPoint', urlTemplate: `${site.url}/?q={search_term_string}` },
          'query-input': 'required name=search_term_string',
        },
      },
      { ...creator(), description: site.creatorIntro },
    ],
  }
}

type SeoLibrary = {
  name: string
  slug: string
  kind: Kind
  url: string
  repoUrl?: string | null
  tagline: string
  fitFor?: string | null
  note?: string | null
  frameworks: readonly Framework[]
  price: Price
  license?: string | null
  tags: readonly string[]
  image?: string | null
  createdAt: Date | string
  updatedAt: Date | string
}

const iso = (d: Date | string) => new Date(d).toISOString()

/** 详情页的 title 和 description。页面 head 和 MCP 的 seo_audit 共用，保证 agent 看到的就是线上效果 */
export function librarySeo(lib: SeoLibrary) {
  const fw = lib.frameworks.map((f) => FRAMEWORKS[f]).join(' / ')
  // 标题里带上分类词（如「React 组件库」），这是用户实际会搜的词
  const category = lib.kind === 'library' ? `${fw ? `${fw} ` : ''}组件库` : KINDS[lib.kind]
  const title = `${lib.name}：${lib.tagline}｜${category} · ${site.nameEn}`
  const fit = lib.fitFor ? (lib.fitFor.startsWith('适合') ? lib.fitFor : `适合${lib.fitFor}`) : null
  const facts = [fw && `支持 ${fw}`, lib.price !== 'unknown' && PRICES[lib.price], lib.license && `${lib.license} 许可`].filter(Boolean).join('，')
  const description = [`${lib.name}：${lib.tagline}。`, fit && `${fit}。`, facts && `${facts}。`, `附真实截图与 ${site.accountName} 的点评。`]
    .filter(Boolean)
    .join('')
  return { title, description, category }
}

/** 组件库详情页：WebPage（作者 + 发布/更新时间）+ 组件库本身（CreativeWork，含博主点评）+ 面包屑 */
export function librarySchema(lib: SeoLibrary, topic?: { slug: string; name: string } | null) {
  const page = abs(`/lib/${lib.slug}`)
  const free = lib.price === 'free'
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': page,
        url: page,
        name: librarySeo(lib).title,
        inLanguage: 'zh-CN',
        datePublished: iso(lib.createdAt),
        dateModified: iso(lib.updatedAt),
        author: creator(),
        isPartOf: { '@id': `${site.url}/#website` },
        mainEntity: { '@id': `${page}#app` },
        breadcrumb: { '@id': `${page}#breadcrumb` },
      },
      {
        // 不用 SoftwareApplication：Google 会把它当「软件应用」富媒体结果检查，要求带评分（aggregateRating / reviewRating），
        // 我们的点评没有打分，会报严重错误。用通用的 CreativeWork + additionalType 保留「这是个软件」的语义。
        '@type': 'CreativeWork',
        additionalType: 'https://schema.org/SoftwareApplication',
        '@id': `${page}#app`,
        name: lib.name,
        description: lib.fitFor ? `${lib.tagline}。${lib.fitFor}` : lib.tagline,
        url: lib.url,
        sameAs: lib.repoUrl ? [lib.repoUrl] : undefined,
        genre: lib.kind === 'library' ? 'UI 组件库' : KINDS[lib.kind],
        about: lib.frameworks.map((f) => FRAMEWORKS[f]),
        keywords: lib.tags.join(', '),
        image: lib.image ? abs(lib.image) : undefined,
        isAccessibleForFree: lib.price === 'free' || lib.price === 'freemium',
        offers: free ? { '@type': 'Offer', price: 0, priceCurrency: 'USD' } : undefined,
        license: lib.license ?? undefined,
        // 站长点评：作为带署名的评论，而不是 Review（Review 必须有评分）
        comment: lib.note ? { '@type': 'Comment', author: creator(), text: lib.note, dateCreated: iso(lib.updatedAt) } : undefined,
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${page}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: site.fullName, item: site.url },
          ...(topic ? [{ '@type': 'ListItem', position: 2, name: topic.name, item: abs(`/topics/${topic.slug}`) }] : []),
          { '@type': 'ListItem', position: topic ? 3 : 2, name: lib.name, item: page },
        ],
      },
    ],
  }
}

/** 专题页：CollectionPage + 有序列表 + 面包屑 */
export function topicSchema(t: { slug: string; name: string; description: string }, items: Array<{ name: string; slug: string; updatedAt: Date | string }>) {
  const page = abs(`/topics/${t.slug}`)
  const modified = items.reduce((m, l) => Math.max(m, new Date(l.updatedAt).getTime()), 0)
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': page,
        url: page,
        name: t.name,
        description: t.description,
        inLanguage: 'zh-CN',
        dateModified: modified ? new Date(modified).toISOString() : undefined,
        author: creator(),
        isPartOf: { '@id': `${site.url}/#website` },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: items.length,
          itemListElement: items.map((l, i) => ({ '@type': 'ListItem', position: i + 1, name: l.name, url: abs(`/lib/${l.slug}`) })),
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: site.fullName, item: site.url },
          { '@type': 'ListItem', position: 2, name: t.name, item: page },
        ],
      },
    ],
  }
}
