// SEO / GEO 的公共部分：绝对地址、每页 meta、结构化数据、FAQ 与 Markdown 对应路径。
// 规则：title 里带上站点名；description 写给人和模型看的一句话；canonical 永远用绝对地址且严格匹配当前语言。
import { site } from '#/config/site'
import { FRAMEWORK_LABELS, KIND_LABELS, PRICE_LABELS, STYLING_LABELS, htmlLang, ogLocale, withLocale } from './i18n'
import type { Locale } from './i18n'
import { FRAMEWORKS, KINDS, PRICES } from './taxonomy'
import type { Framework, Kind, Price, Styling } from './taxonomy'

/** 绝对地址。canonical、sitemap、og:image 都必须绝对 */
export const abs = (path: string) => `${site.url}${path.startsWith('/') ? path : `/${path}`}`

/** 某页面的纯 Markdown 镜像地址（给 AI Agent / LLM 抓取，无 HTML 噪声） */
export function markdownPath(path: string, locale: Locale = 'zh'): string {
  const clean = path === '/' ? '' : path.replace(/\/+$/, '')
  const prefix = locale === 'en' ? '/en' : ''
  if (!clean) return `${prefix}/index.md`
  return `${prefix}${clean}.md`
}

type MetaTag = { title: string } | { name: string; content: string } | { property: string; content: string }
type LinkTag = { rel: string; href: string; hrefLang?: string; type?: string; title?: string }

/** 生成一页的 head：title、description、Open Graph、Twitter、canonical、hreflang 与 Markdown 镜像链接 */
export function pageSeo(opts: {
  title: string
  description: string
  path: string
  image?: string | null
  imageAlt?: string
  type?: 'website' | 'article' | 'profile'
  noindex?: boolean
  locale?: Locale
  markdownAlternate?: boolean
}): { meta: MetaTag[]; links: LinkTag[] } {
  const locale = opts.locale ?? 'zh'
  const url = abs(withLocale(opts.path, locale))
  const zhUrl = abs(withLocale(opts.path, 'zh'))
  const enUrl = abs(withLocale(opts.path, 'en'))
  const image = abs(opts.image ?? '/brand/og.png?v=2')
  const imageAlt = opts.imageAlt ?? opts.title
  const siteName = locale === 'en' ? site.nameEn : site.fullName

  const meta: MetaTag[] = [
    { title: opts.title },
    { name: 'description', content: opts.description },
    { property: 'og:title', content: opts.title },
    { property: 'og:description', content: opts.description },
    { property: 'og:url', content: url },
    { property: 'og:type', content: opts.type ?? 'website' },
    { property: 'og:image', content: image },
    { property: 'og:image:alt', content: imageAlt },
    { property: 'og:site_name', content: siteName },
    { property: 'og:locale', content: ogLocale(locale) },
    { property: 'og:locale:alternate', content: ogLocale(locale === 'zh' ? 'en' : 'zh') },
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:url', content: url },
    { name: 'twitter:title', content: opts.title },
    { name: 'twitter:description', content: opts.description },
    { name: 'twitter:image', content: image },
    { name: 'twitter:image:alt', content: imageAlt },
  ]
  if (opts.noindex) meta.push({ name: 'robots', content: 'noindex,nofollow' })

  const links: LinkTag[] = [
    { rel: 'canonical', href: url },
    { rel: 'alternate', hrefLang: 'zh-CN', href: zhUrl },
    { rel: 'alternate', hrefLang: 'zh-Hans', href: zhUrl },
    { rel: 'alternate', hrefLang: 'en', href: enUrl },
    { rel: 'alternate', hrefLang: 'x-default', href: zhUrl },
  ]

  if (opts.markdownAlternate && !opts.noindex) {
    links.push({
      rel: 'alternate',
      type: 'text/markdown',
      href: markdownPath(opts.path, locale),
      title: locale === 'en' ? 'Markdown version' : 'Markdown 版本',
    })
  }

  return { meta, links }
}

/** 结构化数据（schema.org），给搜索引擎和 AI 答案引擎看 */
export const jsonLd = (data: unknown) => ({
  type: 'application/ld+json',
  children: JSON.stringify(data),
})

/**
 * 站长（作者）。每处引用都带上 name 与 sameAs：Google 不会跨页面解析 @id，
 * 只写 { '@id': … } 的话，详情页和专题页会报「author 缺少 name」。
 */
export const creator = (locale: Locale = 'zh') => ({
  '@type': 'Person',
  '@id': `${site.url}/#creator`,
  name: site.accountName,
  url: site.url,
  sameAs: [site.contact.github, ...site.products.map((p) => p.url.split('?')[0])],
  description:
    locale === 'en'
      ? 'Curator of PickUI and maker of macOS indie utilities FanBar and Framecho.'
      : site.creatorIntro,
})

/** 站点级：谁在做这个站、站内搜索在哪 */
export function websiteSchema(locale: Locale = 'zh') {
  const en = locale === 'en'
  const homeUrl = abs(withLocale('/', locale))
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${site.url}/#website`,
        url: homeUrl,
        name: en ? site.nameEn : site.fullName,
        alternateName: en ? site.fullName : site.nameEn,
        description: en
          ? 'Curated UI component libraries and frontend tools with real screenshots, use cases, and honest curator notes.'
          : site.tagline,
        inLanguage: htmlLang(locale),
        publisher: creator(locale),
        potentialAction: {
          '@type': 'SearchAction',
          target: { '@type': 'EntryPoint', urlTemplate: `${homeUrl}?q={search_term_string}` },
          'query-input': 'required name=search_term_string',
        },
      },
      creator(locale),
    ],
  }
}

export type SeoLibrary = {
  name: string
  slug: string
  kind: Kind
  url: string
  repoUrl?: string | null
  tagline: string
  fitFor?: string | null
  caveat?: string | null
  note?: string | null
  frameworks: readonly Framework[]
  styling?: readonly Styling[]
  primitives?: string | null
  componentCount?: number | null
  price: Price
  license?: string | null
  tags: readonly string[]
  image?: string | null
  createdAt: Date | string
  updatedAt: Date | string
}

const iso = (d: Date | string) => new Date(d).toISOString()

/** 详情页的 title 和 description。页面 head 和 MCP 的 seo_audit 共用，保证 agent 看到的就是线上效果 */
export function librarySeo(lib: SeoLibrary, locale: Locale = 'zh') {
  const fw = lib.frameworks.map((f) => FRAMEWORK_LABELS[f]).join(' / ')
  if (locale === 'en') {
    const category = lib.kind === 'library' ? `${fw ? `${fw} ` : ''}UI Library` : KIND_LABELS.en[lib.kind]
    const title = `${lib.name}: ${lib.tagline} | ${category} · ${site.nameEn}`
    const facts = [
      fw && `Supports ${fw}`,
      lib.price !== 'unknown' && PRICE_LABELS.en[lib.price],
      lib.license && `${lib.license} license`,
      lib.componentCount && `${lib.componentCount}+ components`,
    ]
      .filter(Boolean)
      .join(', ')
    const description = [
      `${lib.name} — ${lib.tagline}.`,
      lib.fitFor && `Best for: ${lib.fitFor}.`,
      facts && `${facts}.`,
      `Real screenshots and honest notes by ${site.accountName}.`,
    ]
      .filter(Boolean)
      .join(' ')
    return { title, description, category }
  }

  // 标题里带上分类词（如「React 组件库」），这是用户实际会搜的词
  const category = lib.kind === 'library' ? `${fw ? `${fw} ` : ''}组件库` : KINDS[lib.kind]
  const title = `${lib.name}：${lib.tagline}｜${category} · ${site.nameEn}`
  const fit = lib.fitFor ? (lib.fitFor.startsWith('适合') ? lib.fitFor : `适合${lib.fitFor}`) : null
  const facts = [
    fw && `支持 ${fw}`,
    lib.price !== 'unknown' && PRICES[lib.price],
    lib.license && `${lib.license} 许可`,
    lib.componentCount && `${lib.componentCount} 个组件`,
  ]
    .filter(Boolean)
    .join('，')
  const description = [`${lib.name}：${lib.tagline}。`, fit && `${fit}。`, facts && `${facts}。`, `附真实截图与 ${site.accountName} 的点评。`]
    .filter(Boolean)
    .join('')
  return { title, description, category }
}

/** 组件库详情页：WebPage（作者 + 发布/更新时间）+ 组件库本身（CreativeWork，含博主点评）+ 面包屑 */
export function librarySchema(
  lib: SeoLibrary,
  topic?: { slug: string; name: string } | null,
  locale: Locale = 'zh',
) {
  const en = locale === 'en'
  const page = abs(withLocale(`/lib/${lib.slug}`, locale))
  const homeUrl = abs(withLocale('/', locale))
  const free = lib.price === 'free'
  const siteName = en ? site.nameEn : site.fullName
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': page,
        url: page,
        name: librarySeo(lib, locale).title,
        inLanguage: htmlLang(locale),
        datePublished: iso(lib.createdAt),
        dateModified: iso(lib.updatedAt),
        author: creator(locale),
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
        description: lib.fitFor ? `${lib.tagline}${en ? '. ' : '。'}${lib.fitFor}` : lib.tagline,
        url: lib.url,
        sameAs: lib.repoUrl ? [lib.repoUrl] : undefined,
        genre: lib.kind === 'library' ? (en ? 'UI Component Library' : 'UI 组件库') : KIND_LABELS[locale][lib.kind],
        about: [
          ...lib.frameworks.map((f) => FRAMEWORKS[f]),
          ...(lib.styling ?? []).map((s) => STYLING_LABELS[locale][s]),
          ...(lib.primitives ? [lib.primitives] : []),
        ],
        keywords: lib.tags.join(', '),
        image: lib.image ? abs(lib.image) : undefined,
        isAccessibleForFree: lib.price === 'free' || lib.price === 'freemium',
        offers: free ? { '@type': 'Offer', price: 0, priceCurrency: 'USD' } : undefined,
        license: lib.license ?? undefined,
        // 站长点评：作为带署名的评论，而不是 Review（Review 必须有评分）
        comment: lib.note
          ? { '@type': 'Comment', author: creator(locale), text: lib.note, dateCreated: iso(lib.updatedAt) }
          : undefined,
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${page}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: siteName, item: homeUrl },
          ...(topic
            ? [{ '@type': 'ListItem', position: 2, name: topic.name, item: abs(withLocale(`/topics/${topic.slug}`, locale)) }]
            : []),
          { '@type': 'ListItem', position: topic ? 3 : 2, name: lib.name, item: page },
        ],
      },
    ],
  }
}

/** 专题页：CollectionPage + 有序列表 + 面包屑 */
export function topicSchema(
  t: { slug: string; name: string; description: string },
  items: Array<{ name: string; slug: string; updatedAt: Date | string }>,
  locale: Locale = 'zh',
) {
  const en = locale === 'en'
  const page = abs(withLocale(`/topics/${t.slug}`, locale))
  const homeUrl = abs(withLocale('/', locale))
  const topicsUrl = abs(withLocale('/topics', locale))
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
        inLanguage: htmlLang(locale),
        dateModified: modified ? new Date(modified).toISOString() : undefined,
        author: creator(locale),
        isPartOf: { '@id': `${site.url}/#website` },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: items.length,
          itemListElement: items.map((l, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: l.name,
            url: abs(withLocale(`/lib/${l.slug}`, locale)),
          })),
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: en ? site.nameEn : site.fullName, item: homeUrl },
          { '@type': 'ListItem', position: 2, name: en ? 'Topics' : '专题', item: topicsUrl },
          { '@type': 'ListItem', position: 3, name: t.name, item: page },
        ],
      },
    ],
  }
}

export type FaqItem = { q: string; a: string }

/** FAQPage 结构化数据（必须与页面可见 FAQ 问答一一对应） */
export function faqSchema(items: readonly FaqItem[], locale: Locale = 'zh') {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    inLanguage: htmlLang(locale),
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a,
      },
    })),
  }
}

/** 组件库详情页的真实数据 FAQ（页面展示与 FAQPage JSON-LD 共用） */
export function buildLibraryFaq(
  lib: SeoLibrary,
  similar: Array<{ name: string }>,
  locale: Locale = 'zh',
): FaqItem[] {
  const fw = lib.frameworks.map((f) => FRAMEWORK_LABELS[f]).join(' / ')
  const styling = (lib.styling ?? []).map((s) => STYLING_LABELS[locale][s]).join(' / ')
  const items: FaqItem[] = []

  if (locale === 'en') {
    const priceText =
      lib.price === 'free'
        ? `${lib.name} is free to use.`
        : lib.price === 'freemium'
          ? `${lib.name} offers a free tier with optional paid Pro components or features.`
          : lib.price === 'paid'
            ? `${lib.name} is a paid commercial product.`
            : `${lib.name}'s pricing details should be checked on its official site.`
    const licText = lib.license
      ? ` It is distributed under the ${lib.license} license.`
      : ' Check the official repository or website for current license terms.'
    items.push({
      q: `Is ${lib.name} free and what license does it use?`,
      a: `${priceText}${licText}`,
    })

    const stackParts = [
      fw ? `Supports ${fw}` : 'Works across frameworks',
      styling ? `styled with ${styling}` : null,
      lib.primitives ? `built on ${lib.primitives} primitives` : null,
      lib.componentCount ? `with around ${lib.componentCount} components/examples` : null,
    ].filter(Boolean)
    items.push({
      q: `Which frameworks and styling tools work with ${lib.name}?`,
      a: `${stackParts.join(', ')}.`,
    })

    if (lib.fitFor || lib.caveat) {
      const parts = [
        lib.fitFor ? `Best fit: ${lib.fitFor}.` : null,
        lib.caveat ? `Caveat: ${lib.caveat}.` : null,
      ].filter(Boolean)
      items.push({
        q: `When should you choose ${lib.name} (and what to watch out for)?`,
        a: parts.join(' '),
      })
    }

    if (similar.length > 0) {
      items.push({
        q: `What are good alternatives to ${lib.name}?`,
        a: `Similar curated options on ${site.nameEn} include ${similar.map((s) => s.name).join(', ')}.`,
      })
    }
    return items
  }

  const priceZh =
    lib.price === 'free'
      ? `${lib.name} 可以免费使用。`
      : lib.price === 'freemium'
        ? `${lib.name} 提供免费基础版，同时包含付费 Pro 组件或高级功能。`
        : lib.price === 'paid'
          ? `${lib.name} 为付费商业产品。`
          : `${lib.name} 的具体定价请以官网最新说明为准。`
  const licZh = lib.license ? `开源 / 授权协议为 ${lib.license}。` : '商用前请以官网或仓库的最新许可证为准。'
  items.push({
    q: `${lib.name} 免费吗？可以商用吗？`,
    a: `${priceZh}${licZh}`,
  })

  const stackZh = [
    fw ? `支持 ${fw}` : '不限框架',
    styling ? `样式方案为 ${styling}` : null,
    lib.primitives ? `底层原语基于 ${lib.primitives}` : null,
    lib.componentCount ? `包含约 ${lib.componentCount} 个组件或示例` : null,
  ].filter(Boolean)
  items.push({
    q: `${lib.name} 支持哪些框架和样式方案？`,
    a: `${stackZh.join('，')}。`,
  })

  if (lib.fitFor || lib.caveat) {
    const parts = [
      lib.fitFor ? `适合场景：${lib.fitFor}。` : null,
      lib.caveat ? `选型注意：${lib.caveat}。` : null,
    ].filter(Boolean)
    items.push({
      q: `${lib.name} 适合什么项目？有什么坑需要注意？`,
      a: parts.join(' '),
    })
  }

  if (similar.length > 0) {
    items.push({
      q: `${lib.name} 有哪些同类替代方案？`,
      a: `${site.fullName} 收录的同类替代选择包括：${similar.map((s) => s.name).join('、')}。`,
    })
  }
  return items
}

