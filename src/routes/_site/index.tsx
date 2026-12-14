import { useSuspenseQuery } from '@tanstack/react-query'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { z } from 'zod'

import {
  ArrowRightIcon,
  CheckIcon,
  HeartIcon,
  SearchIcon,
  SlidersIcon,
  XIcon,
} from '#/components/icons'
import { LibraryCard } from '#/components/library-card'
import { PreviewArt } from '#/components/previews'
import { TopicLinks } from '#/components/topic-links'
import { site } from '#/config/site'
import type { Library } from '#/db/schema'
import { useCurrentEpisode } from '#/hooks/use-episode'
import { useFavorites } from '#/hooks/use-favorites'
import { useViewer } from '#/hooks/use-viewer'
import { track } from '#/lib/analytics'
import {
  FRAMEWORK_LABELS,
  KIND_LABELS,
  PRICE_LABELS,
  USE_LABELS,
  episodeLabel,
  htmlLang,
  localizeLibrary,
  useLocale,
  withLocale,
} from '#/lib/i18n'
import type { Locale } from '#/lib/i18n'
import { abs, jsonLd, pageSeo, websiteSchema } from '#/lib/seo'
import { FRAMEWORKS, KINDS, PRICES, USES, isTool, keysOf } from '#/lib/taxonomy'
import type { Framework, Kind, Price, Use } from '#/lib/taxonomy'
import { liveTopics } from '#/lib/topics'
import { librariesQuery } from '#/server/libraries'

const Q_MAX = 60

const KIND_FILTERS = ['library', 'tool', ...keysOf(KINDS).filter((k) => k !== 'library')] as const
type KindFilter = (typeof KIND_FILTERS)[number]

const SORT_OPTIONS = ['latest', 'issue', 'components'] as const
type SortOption = (typeof SORT_OPTIONS)[number]

const validFws = new Set<string>(keysOf(FRAMEWORKS))
const validPrices = new Set<string>(keysOf(PRICES))

/** URL 里既兼容旧单值 ?fw=react，也支持新多选 ?fw=react,vue */
const parseMulti = <T extends string>(raw: string | undefined, allowed: Set<string>): T[] =>
  raw
    ? Array.from(new Set(raw.split(',').filter((v) => allowed.has(v)))) as T[]
    : []

const serializeMulti = (vals: string[]): string | undefined => (vals.length ? vals.join(',') : undefined)

const searchSchema = z.object({
  use: z.enum(keysOf(USES)).optional().catch(undefined),
  kind: z.enum(KIND_FILTERS).optional().catch(undefined),
  fw: z.string().optional().catch(undefined),
  price: z.string().optional().catch(undefined),
  sort: z.enum(SORT_OPTIONS).optional().catch(undefined),
  q: z
    .string()
    .optional()
    .catch(undefined)
    .transform((v) => v?.slice(0, Q_MAX)),
  latest: z.boolean().optional().catch(undefined),
  fav: z.boolean().optional().catch(undefined),
})

type Search = z.infer<typeof searchSchema>

export const Route = createFileRoute('/_site/')({
  validateSearch: searchSchema,
  loader: async ({ context }) => {
    const locale = context.getLocale()
    const libs = await context.queryClient.ensureQueryData(librariesQuery())
    return { locale, libs }
  },
  head: ({ loaderData }) => {
    const locale = loaderData?.locale ?? 'zh'
    const en = locale === 'en'
    const libs = loaderData?.libs ?? []
    const title = en
      ? `${site.nameEn} · Hand-Picked UI Component Libraries & Frontend Tools`
      : `${site.fullName} · ${site.tagline}`
    const description = en
      ? `${libs.length} hand-picked UI component libraries & frontend tools for React, Vue, Svelte, and Tailwind — with real screenshots, use cases, caveats, and honest curator notes by ${site.accountName}.`
      : `${site.accountName} 人工挑选的 UI 组件库导航：${libs.length} 个组件库，真实截图 + 一句话点评，按用途、框架和价格筛选。`
    return {
      ...pageSeo({
        title,
        description,
        path: '/',
        locale,
        markdownAlternate: true,
      }),
      scripts: [
        jsonLd(websiteSchema(locale)),
        jsonLd({
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: en ? `Curated UI Component Libraries on ${site.nameEn}` : `${site.fullName} 收录的 UI 组件库`,
          inLanguage: htmlLang(locale),
          numberOfItems: libs.length,
          itemListElement: libs.map((lib, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: lib.name,
            url: abs(withLocale(`/lib/${lib.slug}`, locale)),
          })),
        }),
      ],
    }
  },
  component: Home,
})

function buildHaystack(lib: Library, locale: Locale) {
  const loc = localizeLibrary(lib, locale)
  return [
    lib.name,
    lib.tagline,
    loc.tagline,
    lib.primitives,
    lib.note,
    loc.note,
    ...lib.tags,
    ...loc.tags,
    ...lib.frameworks.map((f) => FRAMEWORKS[f]),
    ...lib.uses.map((u) => `${USES[u]} ${USE_LABELS.en[u]}`),
    KINDS[lib.kind],
    KIND_LABELS.en[lib.kind],
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
}

function matches(
  lib: Library,
  s: Search,
  fws: Framework[],
  prices: Price[],
  favs: string[],
  currentIssue: number,
  hay: string,
) {
  if (fws.length > 0 && !lib.frameworks.some((f) => fws.includes(f))) return false
  if (prices.length > 0 && !prices.includes(lib.price)) return false
  if (s.use && !lib.uses.includes(s.use)) return false
  if (s.kind && !(s.kind === 'tool' ? isTool(lib.kind) : lib.kind === s.kind)) return false
  if (s.fav && !favs.includes(lib.slug)) return false
  if (s.latest && lib.issue !== currentIssue) return false
  const q = s.q?.trim().toLowerCase()
  if (q && !hay.includes(q)) return false
  return true
}

function Home() {
  const { locale, t } = useLocale()
  const { data: libs } = useSuspenseQuery(librariesQuery())
  const ep = useCurrentEpisode()
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const viewer = useViewer()
  const { favorites, toggle, has } = useFavorites()

  const [popoverOpen, setPopoverOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [query, setQuery] = useState(search.q ?? '')
  const composing = useRef(false)
  const searchInput = useRef<HTMLInputElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const tabsWrapRef = useRef<HTMLDivElement>(null)
  const prevLocaleRef = useRef(locale)
  const [sliderStyle, setSliderStyle] = useState<{ left: number; width: number; ready: boolean; animate: boolean }>({
    left: 0,
    width: 0,
    ready: false,
    animate: false,
  })

  const selectedFws = useMemo(() => parseMulti<Framework>(search.fw, validFws), [search.fw])
  const selectedPrices = useMemo(() => parseMulti<Price>(search.price, validPrices), [search.price])
  const currentSort: SortOption = search.sort ?? 'latest'

  // 预建搜索索引，避免每次筛选/敲字重复拼接字符串
  const haystacks = useMemo(() => {
    const map = new Map<string, string>()
    for (const lib of libs) map.set(lib.id, buildHaystack(lib, locale))
    return map
  }, [libs, locale])

  const set = useCallback(
    (patch: Partial<Search>, opts: { replace?: boolean } = {}) =>
      navigate({ search: (prev) => ({ ...prev, ...patch }), replace: opts.replace ?? false, resetScroll: false }),
    [navigate],
  )

  const commitQuery = (value: string) => {
    const q = value || undefined
    if ((search.q || undefined) === q) return
    set({ q }, { replace: true })
  }

  useEffect(() => {
    if (composing.current || document.activeElement === searchInput.current) return
    setQuery(search.q ?? '')
  }, [search.q])

  useEffect(() => {
    const sync = () => setQuery(new URLSearchParams(window.location.search).get('q') ?? '')
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [])

  // "/" 快捷键聚焦搜索；Escape 关闭 Popover
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPopoverOpen(false)
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        !e.metaKey &&
        !e.ctrlKey
      ) {
        e.preventDefault()
        searchInput.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // 点击外部关闭轻量 Popover
  useEffect(() => {
    if (!popoverOpen) return
    const onDown = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setPopoverOpen(false)
      }
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [popoverOpen])

  const shown = useMemo(() => {
    const filtered = libs.filter((l) =>
      matches(l, search, selectedFws, selectedPrices, favorites, ep.issue, haystacks.get(l.id) ?? ''),
    )
    if (currentSort === 'issue') {
      return [...filtered].sort((a, b) => (b.issue ?? 0) - (a.issue ?? 0))
    }
    if (currentSort === 'components') {
      return [...filtered].sort((a, b) => (b.componentCount ?? 0) - (a.componentCount ?? 0))
    }
    return filtered
  }, [libs, search, selectedFws, selectedPrices, favorites, ep.issue, haystacks, currentSort])

  // 搜索统计（防抖 1.5s）
  const lastSearch = useRef<string | null>(null)
  useEffect(() => {
    const q = search.q?.trim()
    if (!q || q === lastSearch.current) return
    const timer = window.setTimeout(() => {
      lastSearch.current = q
      const catalog = libs.filter((l) =>
        matches(l, { q }, [], [], favorites, ep.issue, haystacks.get(l.id) ?? ''),
      ).length
      track('search', { query: q.slice(0, 40), results: shown.length, catalog })
      if (catalog === 0) track('search-empty', { query: q.slice(0, 40) })
    }, 1500)
    return () => window.clearTimeout(timer)
  }, [search.q, shown.length, libs, favorites, ep.issue, haystacks])

  // 方案 A：测量当前激活的用途 Tab；切用途时播平滑位移动画，切语言/缩放时瞬时对齐不晃动
  const updateSlider = useCallback(
    (animate: boolean) => {
      const wrap = tabsWrapRef.current
      if (!wrap) return
      const key = search.use ?? 'all'
      const btn = wrap.querySelector<HTMLButtonElement>(`button[data-use="${key}"]`)
      if (!btn) return
      setSliderStyle({ left: btn.offsetLeft, width: btn.offsetWidth, ready: true, animate })
    },
    [search.use],
  )

  useLayoutEffect(() => {
    const localeChanged = prevLocaleRef.current !== locale
    prevLocaleRef.current = locale
    updateSlider(!localeChanged && sliderStyle.ready)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [updateSlider, locale, libs.length])

  useEffect(() => {
    const onResize = () => updateSlider(false)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [updateSlider])

  const useCount = (u: Use | undefined) =>
    libs.filter((l) =>
      matches(l, { ...search, use: u }, selectedFws, selectedPrices, favorites, ep.issue, haystacks.get(l.id) ?? ''),
    ).length

  const latest = useMemo(() => libs.filter((l) => l.issue === ep.issue), [libs, ep.issue])
  const topics = useMemo(() => liveTopics(libs), [libs])

  const kindLabel = (k: KindFilter) => (k === 'tool' ? t.toolsLabel : KIND_LABELS[locale][k])
  const sortLabelMap: Record<SortOption, string> = {
    latest: t.sortLatest,
    issue: t.sortIssue,
    components: t.sortComponents,
  }

  const toggleFw = (f: Framework) => {
    const next = selectedFws.includes(f) ? selectedFws.filter((x) => x !== f) : [...selectedFws, f]
    set({ fw: serializeMulti(next) })
  }

  const togglePrice = (p: Price) => {
    const next = selectedPrices.includes(p) ? selectedPrices.filter((x) => x !== p) : [...selectedPrices, p]
    set({ price: serializeMulti(next) })
  }

  const presentKinds = new Set<Kind>(libs.map((l) => l.kind))
  const kindOptions = KIND_FILTERS.filter(
    (k) => k === 'library' || (k === 'tool' ? libs.some((l) => isTool(l.kind)) : presentKinds.has(k)),
  )

  const popoverCount =
    (search.kind ? 1 : 0) + selectedFws.length + selectedPrices.length + (currentSort !== 'latest' ? 1 : 0)

  const active: Array<{ key: string; label: string; clear: () => void }> = [
    ...(search.use ? [{ key: 'use', label: USE_LABELS[locale][search.use], clear: () => set({ use: undefined }) }] : []),
    ...(search.kind ? [{ key: 'kind', label: kindLabel(search.kind), clear: () => set({ kind: undefined }) }] : []),
    ...selectedFws.map((f) => ({ key: `fw-${f}`, label: FRAMEWORK_LABELS[f], clear: () => toggleFw(f) })),
    ...selectedPrices.map((p) => ({ key: `price-${p}`, label: PRICE_LABELS[locale][p], clear: () => togglePrice(p) })),
    ...(currentSort !== 'latest'
      ? [{ key: 'sort', label: sortLabelMap[currentSort], clear: () => set({ sort: undefined }) }]
      : []),
    ...(search.q ? [{ key: 'q', label: `“${search.q}”`, clear: () => { setQuery(''); set({ q: undefined }) } }] : []),
    ...(search.latest
      ? [{ key: 'latest', label: t.onlyLatestChip(episodeLabel(ep.issue, locale)), clear: () => set({ latest: undefined }) }]
      : []),
    ...(search.fav ? [{ key: 'fav', label: t.myFavorites, clear: () => set({ fav: undefined }) }] : []),
  ]

  const onFavorite = (lib: Library) => {
    const adding = !has(lib.slug)
    toggle(lib.slug)
    if (adding && !viewer) setToast(t.favoriteToast(lib.name))
  }

  return (
    <main id="main">
      {/* 轻量化编辑部 Hero：固定高度节奏，中英文切换零抖动 */}
      <section className="mx-auto grid max-w-[1240px] items-center gap-4 px-4 pt-3 pb-4.5 sm:px-6 sm:pt-4.5 sm:pb-6 lg:min-h-[118px] lg:grid-cols-[minmax(0,1fr)_minmax(0,376px)] lg:gap-10">
        <div className="min-w-0">
          <h1 className="hero-title m-0 text-[clamp(26px,2.75vw,36px)] leading-[1.2] font-semibold tracking-[-0.025em] text-balance text-ink lg:whitespace-nowrap">
            {t.heroTitlePrefix}
            <span className="hero-accent text-accent">{t.heroTitleAccent}</span>
            {t.heroTitleSuffix}
          </h1>
          <p className="mt-2 mb-0 max-w-[560px] text-[14.5px] leading-[1.6] text-muted lg:line-clamp-1">{t.heroIntro}</p>
        </div>

        {latest.length > 0 && (
          <button
            type="button"
            onClick={() => set({ latest: search.latest ? undefined : true })}
            className={`press flex w-full cursor-pointer flex-col gap-2 rounded-[10px] border px-3.5 py-3 text-left transition-colors ${
              search.latest
                ? 'border-accent bg-surface shadow-[0_0_0_3px_var(--color-accent-soft)]'
                : 'border-line bg-surface-soft hover:border-line-strong hover:bg-surface'
            }`}
          >
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5">
                <span className="flex-none rounded-[6px] bg-accent-soft px-1.5 py-0.5 font-mono text-[11px] font-semibold text-accent tabular-nums">
                  {episodeLabel(ep.issue, locale)}
                </span>
                <div className="flex items-center">
                  {latest.slice(0, 3).map((lib, i) => (
                    <div
                      key={lib.id}
                      className={`h-6 w-[38px] overflow-hidden rounded-[6px] border-[1.5px] border-surface bg-chip ${i > 0 ? '-ml-2' : ''}`}
                    >
                      <PreviewArt preview={lib.preview} priority={i === 0 ? 'eager' : undefined} sizes="48px" />
                    </div>
                  ))}
                </div>
              </div>
              <span
                className={`inline-flex items-center gap-1 text-[12px] font-semibold whitespace-nowrap ${
                  search.latest ? 'text-accent' : 'text-ink-3'
                }`}
              >
                {search.latest ? (
                  <>
                    <CheckIcon size={13} />
                    {t.issueFiltering}
                  </>
                ) : (
                  <>
                    {t.issueFilter(latest.length)}
                    <ArrowRightIcon size={13} />
                  </>
                )}
              </span>
            </div>
            <p className="m-0 line-clamp-1 text-[13px] font-medium text-ink-2">
              {locale === 'en' ? (ep.titleEn || ep.title) : ep.title}
            </p>
          </button>
        )}
      </section>

      <section id="list" aria-labelledby="list-title" className="mx-auto max-w-[1240px] scroll-mt-0 px-4 pb-24 sm:px-6">
        <h2 id="list-title" className="sr-only">
          {t.allLibrariesCrumb}
        </h2>

        {/* 方案 A：单行一体化工具栏（左：丝滑滑块用途 Tab · 右：聚焦展开搜索 + 轻量 Popover 筛选 + 收藏） */}
        <div className="sticky-glass sticky top-0 z-20 -mx-4 border-b border-line-soft px-4 py-2.5 sm:-mx-6 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2.5 md:flex-nowrap md:gap-3">
            {/* 左侧：无边框用途 Tab + 丝滑滑块 */}
            <div
              ref={tabsWrapRef}
              role="group"
              aria-label={t.browseByTopic}
              className="no-scrollbar tabs-fade relative flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto py-0.5"
            >
              {sliderStyle.ready && (
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-0.5 bottom-0.5 left-0 z-0 rounded-full bg-primary ${
                    sliderStyle.animate ? 'transition-[transform,width] duration-240 ease-[var(--ease-out)]' : ''
                  }`}
                  style={{ width: sliderStyle.width, transform: `translateX(${sliderStyle.left}px)` }}
                />
              )}
              {([undefined, ...keysOf(USES)] as Array<Use | undefined>).map((u) => {
                const on = search.use === u
                const cnt = useCount(u)
                return (
                  <button
                    key={u ?? 'all'}
                    type="button"
                    data-use={u ?? 'all'}
                    aria-pressed={on}
                    onClick={() => {
                      track('filter-use', { use: u ?? 'all' })
                      set({ use: u })
                    }}
                    className={`relative z-1 inline-flex h-[34px] flex-none cursor-pointer items-center gap-1.5 rounded-full border-0 bg-transparent px-3 text-[13.5px] font-medium whitespace-nowrap transition-colors ${
                      on ? 'text-on-primary' : 'text-muted hover:text-ink'
                    }`}
                  >
                    {u ? USE_LABELS[locale][u] : t.allUses}
                    <span className="font-mono text-[11px] opacity-65 tabular-nums">{cnt}</span>
                  </button>
                )
              })}
            </div>

            {/* 右侧：聚焦展开搜索 + 轻量 Popover 筛选 + 收藏 */}
            <div ref={popoverRef} className="relative flex w-full flex-none items-center gap-1.5 md:w-auto">
              <label
                className={`flex h-9 flex-1 cursor-text items-center gap-2 rounded-full border px-2.5 transition-[width,background-color,border-color,box-shadow] duration-240 ease-[var(--ease-out)] md:flex-none ${
                  query
                    ? 'border-accent bg-surface shadow-[0_0_0_3px_var(--color-accent-soft)] md:w-[252px]'
                    : 'border-transparent bg-chip focus-within:border-accent focus-within:bg-surface focus-within:shadow-[0_0_0_3px_var(--color-accent-soft)] md:w-[176px] md:focus-within:w-[252px]'
                }`}
              >
                <SearchIcon size={15} className="flex-none text-muted" />
                <span className="sr-only">{t.searchAria}</span>
                <input
                  ref={searchInput}
                  type="text"
                  value={query}
                  maxLength={Q_MAX}
                  enterKeyHint="search"
                  onChange={(e) => {
                    setQuery(e.target.value)
                    if ((e.nativeEvent as InputEvent).isComposing) return
                    composing.current = false
                    commitQuery(e.target.value)
                  }}
                  onCompositionStart={() => {
                    composing.current = true
                  }}
                  onCompositionEnd={(e) => {
                    composing.current = false
                    commitQuery(e.currentTarget.value)
                  }}
                  placeholder={t.searchPlaceholder}
                  className="h-full min-w-0 flex-1 border-0 bg-transparent text-[13.5px] text-ink outline-none placeholder:text-subtle"
                />
                {query ? (
                  <button
                    type="button"
                    aria-label={t.clearSearch}
                    onClick={() => {
                      setQuery('')
                      commitQuery('')
                    }}
                    className="grid size-5 flex-none cursor-pointer place-items-center rounded-full border-0 bg-chip-2 text-muted hover:text-ink"
                  >
                    <XIcon size={11} />
                  </button>
                ) : (
                  <span className="hidden rounded-[6px] border border-line-strong bg-surface px-1.5 py-px font-mono text-[11px] text-subtle sm:inline">
                    /
                  </span>
                )}
              </label>

              <button
                type="button"
                aria-expanded={popoverOpen}
                aria-haspopup="dialog"
                onClick={() => {
                  const next = !popoverOpen
                  track('filters-open', { open: next })
                  setPopoverOpen(next)
                }}
                className={`press inline-flex h-9 min-w-[78px] flex-none cursor-pointer items-center justify-center gap-1.5 rounded-full border px-3 text-[13px] font-medium whitespace-nowrap tabular-nums transition-colors ${
                  popoverCount > 0 || popoverOpen
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink'
                }`}
              >
                <SlidersIcon size={14} />
                {t.filterBtn}
                {popoverCount > 0 && <span className="font-mono text-[11.5px] opacity-80">· {popoverCount}</span>}
              </button>

              <button
                type="button"
                aria-pressed={!!search.fav}
                aria-label={t.myFavorites}
                onClick={() => {
                  track('favorite-filter', { enabled: !search.fav })
                  set({ fav: search.fav ? undefined : true })
                }}
                className={`press inline-flex h-9 flex-none cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium tabular-nums transition-colors ${
                  search.fav
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink'
                }`}
              >
                <HeartIcon size={14} filled={!!search.fav} className={search.fav ? 'text-on-primary' : 'text-fav'} />
                <span className="font-mono text-[12px]">{favorites.length}</span>
              </button>

              {/* 锚定式轻量 Popover（多选框架 / 价格 / 类型 / 排序，不遮黑全屏） */}
              {popoverOpen && (
                <div
                  role="dialog"
                  aria-label={t.filterBtn}
                  className="pop-in absolute top-[calc(100%+8px)] right-0 z-40 flex w-[min(calc(100vw-32px),340px)] flex-col gap-3.5 rounded-[18px] border border-line bg-surface p-4 shadow-lift"
                >
                  {kindOptions.length > 1 && (
                    <div>
                      <p className="m-0 mb-2 text-[11.5px] font-semibold tracking-[0.04em] text-subtle uppercase">{t.kindLabel}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {([undefined, ...kindOptions] as Array<KindFilter | undefined>).map((k) => (
                          <PopoverChip key={k ?? 'all'} on={search.kind === k} onClick={() => set({ kind: k })}>
                            {k ? kindLabel(k) : t.allKinds}
                          </PopoverChip>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <p className="m-0 mb-2 text-[11.5px] font-semibold tracking-[0.04em] text-subtle uppercase">{t.frameworkLabel}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {keysOf(FRAMEWORKS).map((f) => (
                        <PopoverChip key={f} on={selectedFws.includes(f)} onClick={() => toggleFw(f)}>
                          {FRAMEWORK_LABELS[f]}
                        </PopoverChip>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="m-0 mb-2 text-[11.5px] font-semibold tracking-[0.04em] text-subtle uppercase">{t.priceLabel}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {keysOf(PRICES).map((p) => (
                        <PopoverChip key={p} on={selectedPrices.includes(p)} onClick={() => togglePrice(p)}>
                          {PRICE_LABELS[locale][p]}
                        </PopoverChip>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="m-0 mb-2 text-[11.5px] font-semibold tracking-[0.04em] text-subtle uppercase">{t.sortLabel}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {SORT_OPTIONS.map((s) => (
                        <PopoverChip key={s} on={currentSort === s} onClick={() => set({ sort: s === 'latest' ? undefined : s })}>
                          {sortLabelMap[s]}
                        </PopoverChip>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-line-soft pt-2.5">
                    <button
                      type="button"
                      onClick={() => set({ kind: undefined, fw: undefined, price: undefined, sort: undefined })}
                      className="cursor-pointer border-0 bg-transparent px-1.5 py-1 text-[12.5px] font-medium text-muted hover:text-ink"
                    >
                      {t.reset}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPopoverOpen(false)}
                      className="press h-8 cursor-pointer rounded-[10px] border-0 bg-primary px-3.5 text-[12.5px] font-semibold text-on-primary hover:bg-primary-hover"
                    >
                      {t.showResults(shown.length)}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 结果数 + 已选条件（放在网格上方，不侵占吸顶栏高度） */}
        <div className="flex min-h-9 flex-wrap items-center gap-1.5 pt-4 text-[13px]">
          <span role="status" aria-live="polite" className="mr-1 text-muted tabular-nums">
            {t.totalCount(shown.length)}
          </span>
          {active.map((a) => (
            <button
              key={a.key}
              type="button"
              onClick={a.clear}
              aria-label={t.removeFilter(a.label)}
              className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border-0 bg-tint pr-2 pl-2.5 text-[12px] text-ink-2 transition-colors hover:bg-tint-strong"
            >
              {a.label}
              <XIcon size={11} className="text-muted" />
            </button>
          ))}
          {active.length > 1 && (
            <button
              type="button"
              onClick={() => {
                setQuery('')
                navigate({ search: {}, resetScroll: false })
              }}
              className="h-7 cursor-pointer border-0 bg-transparent px-2 text-[12px] text-muted underline-offset-2 hover:text-ink hover:underline"
            >
              {t.clearAll}
            </button>
          )}
        </div>

        {shown.length === 0 ? (
          <EmptyState
            search={search}
            hasFavorites={favorites.length > 0}
            loggedIn={!!viewer}
            active={active}
            onClearAll={() => {
              setQuery('')
              navigate({ search: {}, resetScroll: false })
            }}
            onClearFav={() => set({ fav: undefined })}
          />
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,340px),1fr))] gap-6 pt-3.5">
            {shown.map((lib, i) => (
              <LibraryCard
                key={lib.id}
                lib={lib}
                favorite={has(lib.slug)}
                onToggleFavorite={() => onFavorite(lib)}
                priority={i === 0 ? 'eager' : undefined}
              />
            ))}
          </div>
        )}
      </section>

      {topics.length > 0 && (
        <TopicLinks title={t.browseByTopic} topics={topics} className="mx-auto -mt-10 max-w-[1240px] px-4 pb-20 sm:px-6" />
      )}

      <Toast message={toast} onDone={() => setToast(null)} />
    </main>
  )
}

function PopoverChip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`press inline-flex h-8 cursor-pointer items-center rounded-full border px-3 text-[12.5px] font-medium whitespace-nowrap transition-colors ${
        on
          ? 'border-primary bg-primary text-on-primary'
          : 'border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink'
      }`}
    >
      {children}
    </button>
  )
}

function EmptyState({
  search,
  hasFavorites,
  loggedIn,
  active,
  onClearAll,
  onClearFav,
}: {
  search: Search
  hasFavorites: boolean
  loggedIn: boolean
  active: Array<{ key: string; label: string; clear: () => void }>
  onClearAll: () => void
  onClearFav: () => void
}) {
  const { t } = useLocale()
  const box = 'mt-4 rounded-[18px] border border-dashed border-line-strong bg-surface px-6 py-14 text-center'

  if (search.fav && !hasFavorites) {
    return (
      <div className={box}>
        <span aria-hidden="true" className="mx-auto grid size-12 place-items-center rounded-full bg-fav-soft text-fav">
          <HeartIcon size={22} filled />
        </span>
        <p className="m-0 mt-4 text-[18px] font-semibold text-ink">{t.emptyFavTitle}</p>
        <p className="mx-auto mt-2 mb-6 max-w-[360px] text-[14px] leading-relaxed text-muted">
          {loggedIn ? t.emptyFavLoggedIn : t.emptyFavGuest}
        </p>
        <button
          type="button"
          onClick={onClearFav}
          className="press h-10 cursor-pointer rounded-[10px] border-0 bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover"
        >
          {t.viewAllLibraries}
        </button>
      </div>
    )
  }

  return (
    <div className={box}>
      <p className="m-0 text-[18px] font-semibold text-ink">
        {active.length
          ? `${active.map((a) => `「${a.label.replace(/[“”]/g, '')}」`).join(' + ')}${t.emptyResultSuffix}`
          : t.emptyNone}
      </p>
      {active.length > 0 && <p className="mt-2 mb-5 text-[14px] text-muted">{t.tryRemoveOne}</p>}
      <div className="flex flex-wrap justify-center gap-2">
        {active.map((a) => (
          <button
            key={a.key}
            type="button"
            onClick={a.clear}
            className="press inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-[10px] border border-line-strong bg-surface px-3.5 text-[13.5px] text-ink hover:border-control"
          >
            {t.removeOne(a.label.replace(/[“”]/g, ''))}
            <XIcon size={12} className="text-muted" />
          </button>
        ))}
        {active.length > 1 && (
          <button
            type="button"
            onClick={onClearAll}
            className="press h-10 cursor-pointer rounded-[10px] border-0 bg-primary px-4 text-[13.5px] font-semibold text-on-primary hover:bg-primary-hover"
          >
            {t.clearAll}
          </button>
        )}
      </div>
      <p className="mt-6 mb-0 text-[13px] text-muted">
        {t.notFoundSuggest}{' '}
        <a href={`mailto:${site.contact.email}?subject=${encodeURIComponent(`推荐组件库 · ${site.fullName}`)}`} className="font-medium text-ink underline-offset-2 hover:underline">
          {t.emailAuthor(site.accountName)}
        </a>
      </p>
    </div>
  )
}

function Toast({ message, onDone }: { message: string | null; onDone: () => void }) {
  const { t } = useLocale()
  const [shown, setShown] = useState<string | null>(null)
  const [closing, setClosing] = useState(false)

  useEffect(() => {
    if (message) {
      setShown(message)
      setClosing(false)
      return
    }
    if (!shown) return
    setClosing(true)
    const timer = window.setTimeout(() => {
      setShown(null)
      setClosing(false)
    }, 180)
    return () => window.clearTimeout(timer)
  }, [message, shown])

  useEffect(() => {
    if (!message) return
    const timer = window.setTimeout(onDone, 5000)
    return () => window.clearTimeout(timer)
  }, [message, onDone])

  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-4">
      {shown && (
        <div
          data-closing={closing || undefined}
          className="toast-in pointer-events-auto flex max-w-[480px] items-center gap-3 rounded-[14px] bg-inverse py-3 pr-2 pl-4 text-[14px] text-white shadow-[0_16px_40px_-12px_rgba(24,24,27,.5)]"
        >
          <HeartIcon size={16} filled className="flex-none text-fav" />
          <span>
            {shown}
            <span className="text-white/70">{t.favoriteToastSync}</span>
          </span>
          <Link to="/login" search={{ redirect: '/' }} className="flex-none rounded-[8px] px-2.5 py-1.5 font-semibold text-white no-underline hover:bg-white/10">
            {t.navLogin}
          </Link>
          <button type="button" onClick={onDone} aria-label={t.closeToast} className="grid size-8 flex-none cursor-pointer place-items-center rounded-[8px] border-0 bg-transparent text-white/70 hover:bg-white/10">
            <XIcon size={14} />
          </button>
        </div>
      )}
    </div>
  )
}
