import { useSuspenseQuery } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'

import { CreatorAvatar } from '#/components/brand'
import { Comments } from '#/components/comments'
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  CheckIcon,
  ChevronLeftIcon,
  CopyIcon,
  GithubIcon,
  HeartIcon,
  PlayCircleIcon,
  SparklesIcon,
} from '#/components/icons'
import { PreviewFrame } from '#/components/previews'
import { site } from '#/config/site'
import type { Library } from '#/db/schema'
import { useCurrentEpisode } from '#/hooks/use-episode'
import { useFavorites } from '#/hooks/use-favorites'
import { trackFavorite, trackOutbound, withUtm } from '#/lib/analytics'
import {
  FRAMEWORK_LABELS,
  KIND_LABELS,
  PRICE_LABELS,
  STYLING_LABELS,
  USE_LABELS,
  episodeLabel,
  localizeLibrary,
  useLocale,
} from '#/lib/i18n'
import { buildLibraryFaq, faqSchema, jsonLd, librarySchema, librarySeo, pageSeo } from '#/lib/seo'
import type { SeoLibrary } from '#/lib/seo'
import { isTool } from '#/lib/taxonomy'
import { primaryTopic, topicName, topicsOf } from '#/lib/topics'
import { librariesQuery, libraryQuery } from '#/server/libraries'

function findSimilar(lib: Library, all: Library[]) {
  return all
    .filter((l) => l.slug !== lib.slug)
    .map((l) => {
      let score = 0
      if (l.kind === lib.kind) score += 2
      if (l.frameworks.some((f) => lib.frameworks.includes(f))) score += 3
      for (const u of l.uses) if (lib.uses.includes(u)) score += 2
      return { lib: l, score }
    })
    .filter((x) => x.score > 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => x.lib)
}

function toSeoLibrary(lib: Library, locale: 'zh' | 'en'): SeoLibrary {
  const loc = localizeLibrary(lib, locale)
  return {
    name: lib.name,
    slug: lib.slug,
    kind: lib.kind,
    url: lib.url,
    repoUrl: lib.repoUrl,
    tagline: loc.tagline,
    fitFor: loc.fitFor,
    caveat: loc.caveat,
    note: loc.note,
    frameworks: lib.frameworks,
    styling: lib.styling,
    primitives: lib.primitives,
    componentCount: lib.componentCount,
    price: lib.price,
    license: lib.license,
    tags: loc.tags,
    image: lib.preview.image ?? null,
    createdAt: lib.createdAt,
    updatedAt: lib.updatedAt,
  }
}

export const Route = createFileRoute('/_site/lib/$slug')({
  loader: async ({ context, params }) => {
    const locale = context.getLocale()
    const [lib, all] = await Promise.all([
      context.queryClient.ensureQueryData(libraryQuery(params.slug)),
      context.queryClient.ensureQueryData(librariesQuery()),
    ])
    const topic = primaryTopic(lib, all)
    const seo = toSeoLibrary(lib, locale)
    const similar = findSimilar(lib, all).map((l) => ({ name: l.name }))
    return {
      locale,
      seo,
      topic: topic ? { slug: topic.slug, name: topicName(topic, locale) } : null,
      faq: buildLibraryFaq(seo, similar, locale),
    }
  },
  head: ({ loaderData }) => ({
    ...(loaderData
      ? {
          ...pageSeo({
            ...librarySeo(loaderData.seo, loaderData.locale),
            path: `/lib/${loaderData.seo.slug}`,
            image: loaderData.seo.image,
            imageAlt:
              loaderData.locale === 'en'
                ? `${loaderData.seo.name} UI component library preview`
                : `${loaderData.seo.name} 组件库预览截图`,
            type: 'article' as const,
            locale: loaderData.locale,
            markdownAlternate: true,
          }),
          scripts: [
            jsonLd(librarySchema(loaderData.seo, loaderData.topic, loaderData.locale)),
            ...(loaderData.faq.length > 0 ? [jsonLd(faqSchema(loaderData.faq, loaderData.locale))] : []),
          ],
        }
      : { meta: [{ title: '没找到这个组件库' }, { name: 'robots', content: 'noindex' }] }),
  }),
  notFoundComponent: NotFound,
  component: Detail,
})

function Detail() {
  const { locale, t } = useLocale()
  const { slug } = Route.useParams()
  const { data: lib } = useSuspenseQuery(libraryQuery(slug))
  const { data: all } = useSuspenseQuery(librariesQuery())
  const { has, toggle } = useFavorites()
  const fav = has(lib.slug)
  const [popped, setPopped] = useState(false)
  const [copied, setCopied] = useState(false)

  const loc = localizeLibrary(lib, locale)
  const isNew = lib.issue === useCurrentEpisode().issue
  const hasRealVideo = !!lib.videoUrl && !lib.videoUrl.startsWith('#')

  // 同类推荐：按「同类型 + 同框架 + 重叠用途」综合打分，取前 3 个
  const similar = findSimilar(lib, all)
  const faq = buildLibraryFaq(toSeoLibrary(lib, locale), similar, locale)

  const topics = topicsOf(lib, all)
  const primary = primaryTopic(lib, all)
  const useTopic = (u: string) => topics.find((x) => x.topic.group === 'use' && x.topic.slug === u)?.topic
  const tool = isTool(lib.kind)
  const fwText = lib.frameworks.map((f) => FRAMEWORK_LABELS[f]).join(' / ')
  const facts: Array<[string, string | number | null]> = tool
    ? [
        [t.factKind, KIND_LABELS[locale][lib.kind]],
        [t.factFramework, fwText || t.anyFramework],
        [t.factLicense, lib.license],
      ]
    : [
        [t.factKind, KIND_LABELS[locale][lib.kind]],
        [t.factFramework, fwText || t.anyFramework],
        [t.factStyling, lib.styling.map((s) => STYLING_LABELS[locale][s]).join(' / ') || null],
        [t.factPrimitives, lib.primitives],
        [t.factComponents, lib.componentCount],
        [t.factLicense, lib.license],
      ]

  const onCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      // ignore clipboard denial
    }
  }

  return (
    <main id="main" className="mx-auto max-w-[1240px] px-4 pt-2 pb-24 sm:px-6">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[14px] text-muted">
        <Link to="/" className="inline-flex min-h-10 items-center gap-1.5 text-muted no-underline transition-colors hover:text-ink">
          <ChevronLeftIcon size={15} />
          {t.allLibrariesCrumb}
        </Link>
        {primary && (
          <>
            <span aria-hidden="true">/</span>
            <Link
              to="/topics/$topic"
              params={{ topic: primary.slug }}
              className="inline-flex min-h-10 items-center text-muted no-underline transition-colors hover:text-ink"
            >
              {topicName(primary, locale)}
            </Link>
          </>
        )}
      </nav>

      <section className="grid items-center gap-8 pt-4 pb-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-10">
        <div className="min-w-0 rounded-[18px] bg-surface p-2 shadow-card">
          <PreviewFrame
            preview={lib.preview}
            large
            alt={`${lib.name} preview`}
            priority="high"
            sizes="(max-width: 800px) calc(100vw - 48px), 770px"
          />
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {isNew && (
              <span className="rounded-[6px] bg-accent-soft px-2 py-0.5 font-mono text-[11.5px] font-semibold text-accent tabular-nums">
                {t.newInIssue(episodeLabel(lib.issue!, locale))}
              </span>
            )}
            <span className="text-[13px] text-muted">
              {lib.uses.map((u, i) => {
                const tp = useTopic(u)
                return (
                  <span key={u}>
                    {i > 0 && ' / '}
                    {tp ? (
                      <Link to="/topics/$topic" params={{ topic: tp.slug }} className="text-muted underline-offset-2 hover:text-ink hover:underline">
                        {USE_LABELS[locale][u]}
                      </Link>
                    ) : (
                      USE_LABELS[locale][u]
                    )}
                  </span>
                )
              })}
              {' · '}
              {PRICE_LABELS[locale][lib.price]}
            </span>
          </div>

          <div className="flex items-start justify-between gap-3">
            <h1 className="detail-title m-0 flex-1 text-[clamp(32px,4.2vw,46px)] leading-[1.08] font-semibold tracking-[-0.025em]">
              {lib.name}
            </h1>
            <button
              type="button"
              onClick={() => {
                const next = !fav
                trackFavorite(lib.slug, next, 'detail')
                toggle(lib.slug)
                if (!next) return setPopped(false)
                setPopped(false)
                requestAnimationFrame(() => setPopped(true))
              }}
              aria-pressed={fav}
              aria-label={fav ? t.favoriteRemove(lib.name) : t.favoriteAdd(lib.name)}
              className={`press grid size-[42px] flex-none cursor-pointer place-items-center rounded-[10px] border border-line-strong bg-surface transition-colors hover:bg-chip ${
                fav ? 'text-fav' : 'text-subtle'
              }`}
            >
              <HeartIcon size={19} filled={fav} className={popped ? 'heart-pop' : undefined} onAnimationEnd={() => setPopped(false)} />
            </button>
          </div>

          <p className="m-0 text-[18px] leading-snug font-medium text-ink-2">{loc.tagline}</p>

          {loc.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {loc.tags.map((tg) => (
                <span key={tg} className="rounded-[6px] bg-chip-2 px-2.5 py-1 text-[12.5px] text-ink-3">
                  {tg}
                </span>
              ))}
            </div>
          )}

          {/* 主次分明的操作区：主按钮官网 + 次按钮视频讲解 + 紧凑图标按钮 GitHub / 复制链接 */}
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <a
              href={withUtm(lib.url)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackOutbound(lib, 'website', lib.url, 'detail')}
              className="press inline-flex h-[42px] items-center gap-2 rounded-[10px] bg-primary px-[18px] text-[14px] font-semibold text-on-primary no-underline transition-colors hover:bg-primary-hover"
            >
              {t.visitWebsite}
              <ArrowUpRightIcon size={15} />
            </a>
            {hasRealVideo && (
              <a
                href={lib.videoUrl!}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackOutbound(lib, 'video', lib.videoUrl!, 'detail')}
                className="press inline-flex h-[42px] items-center gap-1.5 rounded-[10px] border border-accent-line bg-accent-soft px-4 text-[14px] font-semibold text-accent no-underline transition-colors hover:opacity-90"
              >
                <PlayCircleIcon size={15} />
                {t.watchVideo}
              </a>
            )}
            {lib.repoUrl && (
              <a
                href={lib.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="GitHub"
                title="GitHub"
                onClick={() => trackOutbound(lib, 'github', lib.repoUrl ?? '', 'detail')}
                className="press grid size-[42px] place-items-center rounded-[10px] border border-line-strong bg-surface text-ink-2 no-underline transition-colors hover:bg-chip hover:text-ink"
              >
                <GithubIcon size={17} />
              </a>
            )}
            <button
              type="button"
              onClick={onCopyLink}
              aria-label={copied ? t.linkCopied : t.copyLink}
              title={copied ? t.linkCopied : t.copyLink}
              className={`press grid size-[42px] cursor-pointer place-items-center rounded-[10px] border border-line-strong bg-surface transition-colors hover:bg-chip ${
                copied ? 'text-ok' : 'text-ink-2 hover:text-ink'
              }`}
            >
              {copied ? <CheckIcon size={16} /> : <CopyIcon size={16} />}
            </button>
          </div>
        </div>
      </section>

      {loc.note && (
        <section className="flex items-start gap-4 rounded-[14px] bg-surface px-6 py-5 shadow-card sm:px-7">
          <CreatorAvatar size={44} ring />
          <div className="min-w-0 flex-1">
            <p className="m-0 mb-1.5 text-[13px] text-muted">
              <strong className="text-ink">{t.reviewBy(site.accountName)}</strong>
              {lib.issue ? ` · ${episodeLabel(lib.issue, locale)}` : ''}
            </p>
            <p className="detail-note-quote m-0 text-[17px] leading-[1.7] font-medium text-ink">“{loc.note}”</p>
          </div>
        </section>
      )}

      {(loc.fitFor || loc.caveat) && (
        <SelectionNote fitFor={loc.fitFor} caveat={loc.caveat} lib={lib} spaced={!!loc.note} />
      )}

      <section
        aria-label="Facts"
        className="mt-5 overflow-hidden rounded-[12px] bg-surface shadow-card sm:grid sm:grid-cols-[repeat(auto-fit,minmax(min(100%,160px),1fr))] sm:gap-px sm:bg-line"
      >
        {facts.map(([label, value]) => (
          <div
            key={label}
            className="flex items-baseline justify-between gap-4 border-b border-line-soft bg-surface px-4 py-3 last:border-b-0 sm:block sm:border-b-0 sm:px-5 sm:py-4"
          >
            <div className="text-[12px] text-muted">{label}</div>
            <div className="min-w-0 text-right text-[15px] font-semibold break-words tabular-nums sm:mt-1 sm:text-left sm:text-[16px]">
              {value ?? <span className="text-subtle">{t.tbd}</span>}
            </div>
          </div>
        ))}
      </section>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 px-1 text-[13px] text-muted">
        <span>
          {t.addedOn} <time dateTime={new Date(lib.createdAt).toISOString()}>{ymd(lib.createdAt)}</time> · {t.updatedOn}{' '}
          <time dateTime={new Date(lib.updatedAt).toISOString()}>{ymd(lib.updatedAt)}</time>
        </span>
        {topics.length > 0 && (
          <span className="flex flex-wrap items-center gap-1.5">
            {t.belongsToTopics}
            {topics.map(({ topic: tp }) => (
              <Link
                key={tp.slug}
                to="/topics/$topic"
                params={{ topic: tp.slug }}
                className="rounded-full bg-chip px-2.5 py-0.5 text-ink-3 no-underline transition-colors hover:bg-chip-2"
              >
                {topicName(tp, locale)}
              </Link>
            ))}
          </span>
        )}
      </div>

      {faq.length > 0 && (
        <section className="mt-10" aria-labelledby="lib-faq-title">
          <h2 id="lib-faq-title" className="m-0 mb-3 text-[18px] font-semibold tracking-[-0.015em]">
            {locale === 'en' ? `FAQ about ${lib.name}` : `关于 ${lib.name} 的常见问题`}
          </h2>
          <div className="divide-y divide-line-soft rounded-[14px] border border-line bg-surface shadow-card">
            {faq.map((item, i) => (
              <details key={item.q} open={i === 0} className="group px-5 py-3.5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[14.5px] font-semibold text-ink">
                  <span>{item.q}</span>
                  <span aria-hidden="true" className="flex-none font-mono text-[16px] text-subtle transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-2 mb-0 text-[14px] leading-relaxed text-ink-2">{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      )}

      <Comments slug={lib.slug} />

      {similar.length > 0 && (
        <section className="mt-16">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="m-0 text-[22px] font-semibold tracking-[-0.015em]">{t.similarLibraries}</h2>
            {primary ? (
              <Link
                to="/topics/$topic"
                params={{ topic: primary.slug }}
                className="inline-flex items-center gap-1 text-[14px] text-muted no-underline transition-colors hover:text-ink"
              >
                {t.allInTopic(topicName(primary, locale))}
                <ArrowRightIcon size={14} />
              </Link>
            ) : (
              <Link
                to="/"
                search={{ use: lib.uses[0] }}
                className="inline-flex items-center gap-1 text-[14px] text-muted no-underline transition-colors hover:text-ink"
              >
                {t.viewAll}
                <ArrowRightIcon size={14} />
              </Link>
            )}
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-5">
            {similar.map((l) => (
              <SimilarTile key={l.id} lib={l} />
            ))}
          </div>
        </section>
      )}
    </main>
  )
}

function SimilarTile({ lib }: { lib: Library }) {
  const { locale } = useLocale()
  const loc = localizeLibrary(lib, locale)
  return (
    <Link
      to="/lib/$slug"
      params={{ slug: lib.slug }}
      className="card block rounded-[18px] bg-surface p-2 text-ink no-underline shadow-card transition-[transform,box-shadow] duration-220 ease-[var(--ease-out)]"
    >
      <PreviewFrame preview={lib.preview} sizes="(max-width: 640px) 100vw, 380px" />
      <div className="px-2 pt-2.5 pb-1.5">
        <div className="flex items-center justify-between gap-2">
          <strong className="truncate text-[15.5px] font-semibold">{lib.name}</strong>
          <span className="flex-none text-[12px] text-subtle">{PRICE_LABELS[locale][lib.price]}</span>
        </div>
        <span className="mt-1 line-clamp-1 block text-[13px] text-muted">{loc.tagline}</span>
      </div>
    </Link>
  )
}

function NotFound() {
  const { t } = useLocale()
  return (
    <main className="mx-auto max-w-[640px] px-6 py-24 text-center">
      <h1 className="m-0 text-[28px] font-bold">{t.libNotFoundTitle}</h1>
      <p className="mt-2 mb-6 text-muted">{t.libNotFoundDesc}</p>
      <Link to="/" className="inline-flex h-11 items-center rounded-[10px] bg-primary px-5 font-semibold text-on-primary no-underline">
        {t.backHome}
      </Link>
    </main>
  )
}

const monthText = (d: Date | string, locale: 'zh' | 'en') => {
  const date = new Date(d)
  if (locale === 'en') {
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short' })
  }
  return `${date.getFullYear()} 年 ${date.getMonth() + 1} 月`
}

/** 选型短评：左右两栏卡片（适合谁 + 风险与依据） */
function SelectionNote({
  fitFor,
  caveat,
  lib,
  spaced,
}: {
  fitFor: string | null
  caveat: string | null
  lib: Library
  spaced: boolean
}) {
  const { locale, t } = useLocale()
  return (
    <section
      aria-label={t.fitForTitle}
      className={`grid grid-cols-[repeat(auto-fit,minmax(min(100%,280px),1fr))] gap-4 ${spaced ? 'mt-4' : ''}`}
    >
      {fitFor && (
        <div className="rounded-[14px] bg-surface p-5 shadow-card">
          <div className="inline-flex items-center gap-1.5 text-[12px] font-bold tracking-[0.03em] text-ok">
            <SparklesIcon size={14} />
            {t.fitForTitle}
          </div>
          <p className="m-0 mt-2 text-[14px] leading-relaxed text-ink-2">{fitFor}</p>
        </div>
      )}
      {caveat && (
        <div className="rounded-[14px] border border-warn-line bg-warn-soft p-5">
          <div className="inline-flex flex-wrap items-center gap-1.5 text-[12px] font-bold tracking-[0.03em] text-warn">
            <AlertTriangleIcon size={14} />
            {t.caveatTitle}
            {lib.caveatCheckedAt && (
              <span className="font-medium opacity-80">· {t.verifiedAt(monthText(lib.caveatCheckedAt, locale))}</span>
            )}
          </div>
          <p className="m-0 mt-2 text-[14px] leading-relaxed text-ink-2">
            {caveat}
            {lib.caveatSource && (
              <>
                {' '}
                <a
                  href={lib.caveatSource}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="text-muted underline underline-offset-2 hover:text-ink"
                >
                  {t.evidence}
                </a>
              </>
            )}
          </p>
        </div>
      )}
    </section>
  )
}

/** 2026-10-24 这种格式；按北京时间，避免服务端和浏览器渲染出不同日期 */
function ymd(d: Date | string) {
  return new Date(d).toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' })
}
