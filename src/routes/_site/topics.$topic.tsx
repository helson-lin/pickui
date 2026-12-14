import { useSuspenseQuery } from '@tanstack/react-query'
import { Link, createFileRoute, notFound } from '@tanstack/react-router'

import { ChevronLeftIcon } from '#/components/icons'
import { LibraryCard } from '#/components/library-card'
import { TopicLinks } from '#/components/topic-links'
import { site } from '#/config/site'
import { useFavorites } from '#/hooks/use-favorites'
import { PRICE_LABELS, STYLING_LABELS, localizeLibrary, useLocale } from '#/lib/i18n'
import { faqSchema, jsonLd, pageSeo, topicSchema } from '#/lib/seo'
import {
  TOPIC_MIN_ITEMS,
  buildTopicFaq,
  liveTopics,
  topicBySlug,
  topicIntro,
  topicItems,
  topicName,
  topicSeo,
} from '#/lib/topics'
import { librariesQuery } from '#/server/libraries'

export const Route = createFileRoute('/_site/topics/$topic')({
  loader: async ({ context, params }) => {
    const t = topicBySlug(params.topic)
    if (!t) throw notFound()
    const locale = context.getLocale()
    const libs = await context.queryClient.ensureQueryData(librariesQuery())
    const items = topicItems(t, libs)
    return {
      locale,
      slug: t.slug,
      year: new Date().getFullYear(),
      items: items.map((l) => ({
        name: l.name,
        slug: l.slug,
        price: l.price,
        license: l.license,
        tagline: localizeLibrary(l, locale).tagline,
        fitFor: localizeLibrary(l, locale).fitFor,
        updatedAt: l.updatedAt,
      })),
      faq: buildTopicFaq(t, items, locale),
    }
  },
  head: ({ loaderData }) => {
    const t = loaderData && topicBySlug(loaderData.slug)
    if (!loaderData || !t) return { meta: [{ title: '没有这个专题' }, { name: 'robots', content: 'noindex' }] }
    const { locale } = loaderData
    const seo = topicSeo(t, loaderData.items, loaderData.year, locale)
    const noindex = loaderData.items.length < TOPIC_MIN_ITEMS
    return {
      ...pageSeo({
        ...seo,
        path: `/topics/${t.slug}`,
        noindex,
        locale,
        markdownAlternate: !noindex,
      }),
      scripts: [
        jsonLd(topicSchema({ slug: t.slug, name: topicName(t, locale), description: seo.description }, loaderData.items, locale)),
        ...(loaderData.faq.length > 0 ? [jsonLd(faqSchema(loaderData.faq, locale))] : []),
      ],
    }
  },
  notFoundComponent: TopicNotFound,
  component: TopicPage,
})

function TopicNotFound() {
  const { locale } = useLocale()
  return (
    <main id="main" className="mx-auto max-w-[1240px] px-6 py-24 text-center">
      <h1 className="m-0 text-[28px] font-bold">{locale === 'en' ? 'Topic not found' : '没有这个专题'}</h1>
      <Link to="/topics" className="mt-6 inline-flex h-11 items-center rounded-[10px] bg-primary px-5 font-semibold text-on-primary no-underline">
        {locale === 'en' ? 'Browse all topics' : '看看全部专题'}
      </Link>
    </main>
  )
}

function TopicPage() {
  const { locale, t: msg } = useLocale()
  const en = locale === 'en'
  const { topic: slug } = Route.useParams()
  const topic = topicBySlug(slug)!
  const { data: libs } = useSuspenseQuery(librariesQuery())
  const { has, toggle } = useFavorites()
  const items = topicItems(topic, libs)
  const related = liveTopics(libs).filter((x) => x.topic.slug !== topic.slug)
  const title = topicName(topic, locale)
  const faq = buildTopicFaq(topic, items, locale)

  return (
    <main id="main" className="mx-auto max-w-[1240px] px-4 pt-2 pb-24 sm:px-6">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[14px] text-muted">
        <Link to="/" className="inline-flex min-h-10 items-center gap-1.5 text-muted no-underline transition-colors hover:text-ink">
          <ChevronLeftIcon size={15} />
          {msg.allLibrariesCrumb}
        </Link>
        <span aria-hidden="true">/</span>
        <Link to="/topics" className="inline-flex min-h-10 items-center text-muted no-underline transition-colors hover:text-ink">
          {msg.navTopics}
        </Link>
      </nav>

      <header className="max-w-[760px] pt-3 pb-8">
        <h1 className="detail-title m-0 text-[clamp(30px,4vw,44px)] leading-[1.12] font-semibold tracking-[-0.025em]">
          {en ? title : `${title}推荐`}
        </h1>
        <p className="mt-3 mb-0 text-[16px] leading-relaxed text-ink-2">{topicIntro(topic, locale)}</p>
        <p className="mt-2.5 mb-0 text-[13.5px] text-muted tabular-nums">
          {en
            ? `${items.length} curated by ${site.accountName} · real screenshots & honest notes`
            : `共 ${items.length} 个 · 由 ${site.accountName} 人工挑选，附真实截图和点评`}
        </p>
      </header>

      {items.length === 0 ? (
        <p className="rounded-[18px] border border-dashed border-line-strong bg-surface px-6 py-14 text-center text-muted">
          {en ? 'No libraries in this topic yet.' : '这个专题还没有收录条目。'}
        </p>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,340px),1fr))] gap-6">
          {items.map((lib) => (
            <LibraryCard key={lib.id} lib={lib} favorite={has(lib.slug)} onToggleFavorite={() => toggle(lib.slug)} />
          ))}
        </div>
      )}

      {items.length > 0 && (
        <section className="mt-16">
          <h2 className="m-0 mb-4 text-[20px] font-semibold tracking-[-0.015em]">
            {en
              ? `Quick comparison: ${items.length} ${title}`
              : `怎么选：${items.length} 个${/^[A-Za-z]/.test(topic.name) ? ' ' : ''}${topic.name}对比速览`}
          </h2>
          <div className="overflow-x-auto rounded-[14px] border border-line bg-surface shadow-card">
            <table className="w-full min-w-[640px] border-collapse text-left text-[13.5px]">
              <thead>
                <tr className="border-b border-line bg-surface-soft text-[12px] font-semibold text-muted">
                  <th className="px-4 py-3">{en ? 'Library' : '名称'}</th>
                  <th className="px-4 py-3">{en ? 'Pricing & License' : '价格 / 许可'}</th>
                  <th className="px-4 py-3">{en ? 'Styling / Primitives' : '样式 / 原语'}</th>
                  <th className="px-4 py-3 text-right">{en ? 'Components' : '组件数'}</th>
                  <th className="px-4 py-3">{en ? 'Best fit / Highlight' : '定位与适用场景'}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((l) => {
                  const loc = localizeLibrary(l, locale)
                  const stylingText = l.styling.map((s) => STYLING_LABELS[locale][s]).join(', ')
                  const stack = [stylingText, l.primitives].filter(Boolean).join(' · ')
                  return (
                    <tr key={l.id} className="border-b border-line-soft last:border-b-0">
                      <td className="px-4 py-3 font-semibold whitespace-nowrap">
                        <Link to="/lib/$slug" params={{ slug: l.slug }} className="text-ink underline-offset-2 hover:text-accent hover:underline">
                          {l.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-ink-2">
                        {PRICE_LABELS[locale][l.price]}
                        {l.license ? <span className="text-muted"> · {l.license}</span> : null}
                      </td>
                      <td className="px-4 py-3 text-muted">{stack || '—'}</td>
                      <td className="px-4 py-3 text-right font-mono text-muted tabular-nums">
                        {l.componentCount ? l.componentCount.toLocaleString() : '—'}
                      </td>
                      <td className="px-4 py-3 leading-relaxed text-ink-2">
                        {loc.tagline}
                        {loc.fitFor ? <span className="text-muted">{en ? ` — ${loc.fitFor}` : `；${loc.fitFor}`}</span> : null}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {faq.length > 0 && (
        <section className="mt-14 max-w-[860px]" aria-labelledby="topic-faq-title">
          <h2 id="topic-faq-title" className="m-0 mb-4 text-[20px] font-semibold tracking-[-0.015em]">
            {en ? 'Frequently Asked Questions' : '选型常见问题'}
          </h2>
          <div className="divide-y divide-line-soft rounded-[14px] border border-line bg-surface shadow-card">
            {faq.map((item, i) => (
              <details key={item.q} open={i === 0} className="group px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-semibold text-ink">
                  <span>{item.q}</span>
                  <span aria-hidden="true" className="flex-none font-mono text-[16px] text-subtle transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-2.5 mb-0 text-[14px] leading-relaxed text-ink-2">{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      )}

      {related.length > 0 && (
        <TopicLinks title={en ? 'More Topics' : '其他专题'} topics={related} className="mt-16" />
      )}
    </main>
  )
}
