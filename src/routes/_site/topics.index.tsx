import { useSuspenseQuery } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'

import { ChevronLeftIcon } from '#/components/icons'
import { site } from '#/config/site'
import { htmlLang, useLocale, withLocale } from '#/lib/i18n'
import { abs, jsonLd, pageSeo } from '#/lib/seo'
import { liveTopics, topicIntro, topicName } from '#/lib/topics'
import type { Topic } from '#/lib/topics'
import { librariesQuery } from '#/server/libraries'

const GROUPS: Array<[Topic['group'], string, string]> = [
  ['framework', '按框架', 'By Framework'],
  ['use', '按用途', 'By Use Case'],
  ['combo', '热门组合', 'Popular Combos'],
  ['stack', '按样式与原语', 'By Styling & Primitives'],
  ['price', '按价格与开源', 'By Pricing & License'],
  ['tool', '前端工具', 'Frontend Tools'],
]

export const Route = createFileRoute('/_site/topics/')({
  loader: async ({ context }) => {
    const locale = context.getLocale()
    const libs = await context.queryClient.ensureQueryData(librariesQuery())
    return {
      locale,
      topics: liveTopics(libs).map(({ topic, n }) => ({ slug: topic.slug, name: topicName(topic, locale), n })),
    }
  },
  head: ({ loaderData }) => {
    const locale = loaderData?.locale ?? 'zh'
    const en = locale === 'en'
    const list = loaderData?.topics ?? []
    const title = en
      ? `UI Component Library Topics: Browse by Framework & Use Case · ${site.nameEn}`
      : `UI 组件库专题：按框架、用途挑选 · ${site.fullName}`
    const description = en
      ? `${list.length} curated UI library collections organized by framework (React, Vue, Svelte), styling (Tailwind, shadcn), and use case (AI chat, motion, dashboards), with real screenshots and curator notes.`
      : `按框架（React、Vue、Svelte）、样式方案（Tailwind、shadcn）和用途（AI 界面、动效、落地页、中后台）整理的 UI 组件库专题，共 ${list.length} 个，每个专题都附真实截图和 ${site.accountName} 的点评。`
    return {
      ...pageSeo({
        title,
        description,
        path: '/topics',
        locale,
        markdownAlternate: true,
      }),
      scripts: [
        jsonLd({
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: en ? `${site.nameEn} Topics` : `${site.fullName} 专题`,
          url: abs(withLocale('/topics', locale)),
          inLanguage: htmlLang(locale),
          hasPart: list.map((t) => ({
            '@type': 'CollectionPage',
            name: t.name,
            url: abs(withLocale(`/topics/${t.slug}`, locale)),
          })),
        }),
      ],
    }
  },
  component: TopicsIndex,
})

function TopicsIndex() {
  const { locale, t } = useLocale()
  const { data: libs } = useSuspenseQuery(librariesQuery())
  const topics = liveTopics(libs)

  return (
    <main id="main" className="mx-auto max-w-[1240px] px-4 pt-2 pb-24 sm:px-6">
      <Link to="/" className="inline-flex min-h-10 items-center gap-1.5 text-[14px] text-muted no-underline transition-colors hover:text-ink">
        <ChevronLeftIcon size={15} />
        {t.allLibrariesCrumb}
      </Link>
      <header className="max-w-[760px] pt-3 pb-10">
        <h1 className="detail-title m-0 text-[clamp(30px,4vw,44px)] leading-[1.12] font-semibold tracking-[-0.025em]">
          {t.navTopics}
        </h1>
        <p className="mt-3 mb-0 text-[16px] leading-relaxed text-muted">
          {locale === 'en'
            ? 'Curated UI library collections organized by framework, use case, and pricing.'
            : '按框架和用途整理好的组件库清单，直接挑。'}
        </p>
      </header>

      <div className="flex flex-col gap-10">
        {GROUPS.map(([group, labelZh, labelEn]) => {
          const list = topics.filter((x) => x.topic.group === group)
          if (!list.length) return null
          return (
            <section key={group}>
              <h2 className="m-0 mb-4 text-[18px] font-semibold tracking-[-0.015em]">{locale === 'en' ? labelEn : labelZh}</h2>
              <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,260px),1fr))] gap-3.5 p-0">
                {list.map(({ topic, n }) => (
                  <li key={topic.slug}>
                    <Link
                      to="/topics/$topic"
                      params={{ topic: topic.slug }}
                      className="card block h-full rounded-[18px] bg-surface px-5 py-4 text-ink no-underline shadow-card transition-[transform,box-shadow] duration-220 ease-[var(--ease-out)]"
                    >
                      <span className="flex items-baseline justify-between gap-3">
                        <strong className="text-[15.5px] font-semibold">{topicName(topic, locale)}</strong>
                        <span className="font-mono text-[12.5px] text-subtle tabular-nums">
                          {locale === 'en' ? n : `${n} 个`}
                        </span>
                      </span>
                      <span className="mt-1.5 block text-[13px] leading-relaxed text-muted">{topicIntro(topic, locale)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>
    </main>
  )
}
