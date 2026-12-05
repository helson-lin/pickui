import { Link } from '@tanstack/react-router'
import { useState } from 'react'

import type { Library } from '#/db/schema'
import { useCurrentEpisode } from '#/hooks/use-episode'
import { trackFavorite, trackOutbound, withUtm } from '#/lib/analytics'
import {
  FRAMEWORK_LABELS,
  KIND_LABELS,
  PRICE_LABELS,
  episodeLabel,
  localizeLibrary,
  useLocale,
} from '#/lib/i18n'
import { isTool } from '#/lib/taxonomy'
import { ArrowUpRightIcon, HeartIcon, PlayCircleIcon } from './icons'
import { PreviewFrame } from './previews'

export function LibraryCard({
  lib,
  favorite,
  onToggleFavorite,
  priority,
}: {
  lib: Library
  favorite: boolean
  onToggleFavorite: () => void
  /** 列表第一张卡片在手机首屏内，是 LCP，不懒加载 */
  priority?: 'high' | 'eager'
}) {
  const { locale, t } = useLocale()
  const loc = localizeLibrary(lib, locale)
  const inLatest = lib.issue === useCurrentEpisode().issue
  const tool = isTool(lib.kind)
  const [popped, setPopped] = useState(false)

  const summary = loc.note || loc.tagline
  const fwText = lib.frameworks.map((f) => FRAMEWORK_LABELS[f]).join(' / ')
  const metaLeft = tool
    ? `${KIND_LABELS[locale][lib.kind]} · ${PRICE_LABELS[locale][lib.price]}`
    : `${fwText || t.anyFramework} · ${PRICE_LABELS[locale][lib.price]}`
  const hasRealVideo = !!lib.videoUrl && !lib.videoUrl.startsWith('#')

  return (
    <article className="card relative flex cursor-pointer flex-col rounded-[18px] bg-surface p-2 shadow-card transition-[transform,box-shadow] duration-220 ease-[var(--ease-out)]">
      <PreviewFrame preview={lib.preview} priority={priority} />

      <div className="flex flex-1 flex-col px-2 pt-3 pb-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <h3 className="m-0 truncate text-[16.5px] leading-snug font-semibold tracking-[-0.015em]">
              <Link to="/lib/$slug" params={{ slug: lib.slug }} className="stretch text-ink no-underline">
                {lib.name}
              </Link>
            </h3>
            {inLatest && (
              <span className="flex-none rounded-[6px] bg-accent-soft px-1.5 py-0.5 font-mono text-[11px] font-semibold text-accent tabular-nums">
                {episodeLabel(lib.issue!, locale)}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              const next = !favorite
              trackFavorite(lib.slug, next, 'card')
              onToggleFavorite()
              if (!next) return setPopped(false)
              setPopped(false)
              requestAnimationFrame(() => setPopped(true))
            }}
            aria-pressed={favorite}
            aria-label={favorite ? t.favoriteRemove(lib.name) : t.favoriteAdd(lib.name)}
            className={`lift press -my-2 -mr-2 grid size-11 flex-none cursor-pointer place-items-center rounded-[10px] border-0 bg-transparent transition-colors hover:bg-tint sm:-my-1 sm:-mr-1.5 sm:size-9 ${
              favorite ? 'text-fav' : 'text-subtle'
            }`}
          >
            <HeartIcon
              size={18}
              filled={favorite}
              className={popped ? 'heart-pop' : undefined}
              onAnimationEnd={() => setPopped(false)}
            />
          </button>
        </div>

        <p className="m-0 mt-1.5 line-clamp-2 min-h-[3.1em] text-[13.5px] leading-[1.55] text-ink-3">{summary}</p>

        <div className="mt-auto flex items-center justify-between gap-2 pt-3 text-[12.5px] text-subtle">
          <span className="truncate">{metaLeft}</span>
          <span className="-mr-1.5 flex flex-none items-center gap-0.5">
            {hasRealVideo && (
              <a
                href={lib.videoUrl!}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackOutbound(lib, 'video', lib.videoUrl!, 'card')}
                className="lift inline-flex h-[30px] items-center gap-1 rounded-[6px] px-2 text-[12.5px] font-medium text-muted no-underline transition-colors hover:bg-accent-soft hover:text-accent"
              >
                <PlayCircleIcon size={13} />
                {t.video}
              </a>
            )}
            <a
              href={withUtm(lib.url)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${lib.name} ${t.website}`}
              onClick={() => trackOutbound(lib, 'website', lib.url, 'card')}
              className="lift inline-flex h-[30px] items-center gap-1 rounded-[6px] px-2 text-[12.5px] font-medium text-muted no-underline transition-colors hover:bg-chip hover:text-ink"
            >
              {t.website}
              <ArrowUpRightIcon size={12} />
            </a>
          </span>
        </div>
      </div>
    </article>
  )
}
