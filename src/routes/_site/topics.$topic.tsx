import { useSuspenseQuery } from '@tanstack/react-query'
import { Link, createFileRoute, notFound } from '@tanstack/react-router'

import { ChevronLeftIcon } from '#/components/icons'
import { LibraryCard } from '#/components/library-card'
import { TopicLinks } from '#/components/topic-links'
import { site } from '#/config/site'
import { useFavorites } from '#/hooks/use-favorites'
import { PRICE_LABELS, localizeLibrary, useLocale } from '#/lib/i18n'
import { jsonLd, pageSeo, topicSchema } from '#/lib/seo'
import { TOPIC_MIN_ITEMS, liveTopics, topicBySlug, topicIntro, topicItems, topicName, topicSeo } from '#/lib/topics'
import { librariesQuery } from '#/server/libraries'

export const Route = createFileRoute('/_site/topics/$topic')({
  loader: async ({ context, params }) => {
    const t = topicBySlug(params.topic)
    if (!t) throw notFound()
    const libs = await context.queryClient.ensureQueryData(librariesQuery())
    const items = topicItems(t, libs)
    return {
      slug: t.slug,
      year: new Date().getFullYear(),
      items: items.map((l) => ({ name: l.name, slug: l.slug, updatedAt: l.updatedAt })),
    }
  },
  head: ({ loaderData }) => {
    const t = loaderData && topicBySlug(loaderData.slug)
    if (!loaderData || !t) return { meta: [{ title: '没有这个专题' }, { name: 'robots', content: 'noindex' }] }
    const seo = topicSeo(t, loaderData.items, loaderData.year)
    return {
      ...pageSeo({ ...seo, path: `/topics/${t.slug}`, noindex: loaderData.items.length < TOPIC_MIN_ITEMS }),
      scripts: [jsonLd(topicSchema({ slug: t.slug, name: t.name, description: seo.description }, loaderData.items))],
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
  const { topic: slug } = Route.useParams()
  const topic = topicBySlug(slug)!
  const { data: libs } = useSuspenseQuery(librariesQuery())
  const { has, toggle } = useFavorites()
  const items = topicItems(topic, libs)
  const related = liveTopics(libs).filter((x) => x.topic.slug !== topic.slug)
  const title = topicName(topic, locale)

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
          {locale === 'en' ? title : `${title}推荐`}
        </h1>
        <p className="mt-3 mb-0 text-[16px] leading-relaxed text-ink-2">{topicIntro(topic, locale)}</p>
        <p className="mt-2.5 mb-0 text-[13.5px] text-muted tabular-nums">
          {locale === 'en'
            ? `${items.length} curated by ${site.accountName} · real screenshots & honest notes`
            : `共 ${items.length} 个 · 由 ${site.accountName} 人工挑选，附真实截图和点评`}
        </p>
      </header>

      {items.length === 0 ? (
        <p className="rounded-[18px] border border-dashed border-line-strong bg-surface px-6 py-14 text-center text-muted">
          {locale === 'en' ? 'No libraries in this topic yet.' : '这个专题还没有收录条目。'}
        </p>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,340px),1fr))] gap-6">
          {items.map((lib) => (
            <LibraryCard key={lib.id} lib={lib} favorite={has(lib.slug)} onToggleFavorite={() => toggle(lib.slug)} />
          ))}
        </div>
      )}

      {items.length > 0 && (
        <section className="mt-16 max-w-[860px]">
          <h2 className="m-0 mb-4 text-[20px] font-semibold tracking-[-0.015em]">
            {locale === 'en'
              ? `Quick comparison: ${items.length} ${title}`
              : `怎么选：${items.length} 个${/^[A-Za-z]/.test(topic.name) ? ' ' : ''}${topic.name}速览`}
          </h2>
          <ol className="m-0 flex flex-col gap-3 pl-6 text-[14.5px] leading-relaxed">
            {items.map((l) => {
              const loc = localizeLibrary(l, locale)
              return (
                <li key={l.id}>
                  <Link to="/lib/$slug" params={{ slug: l.slug }} className="font-semibold text-ink">
                    {l.name}
                  </Link>
                  {locale === 'en' ? ' — ' : '：'}
                  {loc.tagline}
                  {locale === 'en' ? '. ' : '。'}
                  {loc.fitFor && <span className="text-ink-2">{loc.fitFor}</span>}
                  <span className="text-muted">
                    {' '}
                    {PRICE_LABELS[locale][l.price]}
                    {l.license ? ` · ${l.license}` : ''}
                  </span>
                </li>
              )
            })}
          </ol>
        </section>
      )}

      {related.length > 0 && (
        <TopicLinks title={locale === 'en' ? 'More Topics' : '其他专题'} topics={related} className="mt-16" />
      )}
    </main>
  )
}
