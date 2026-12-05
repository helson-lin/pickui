import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { z } from 'zod'

import { ArrowUpRightIcon, CheckIcon, ChevronLeftIcon } from '#/components/icons'
import { LibraryCard } from '#/components/library-card'
import type { Library, LibraryTranslations, SubmissionStatus } from '#/db/schema'
import { useCurrentEpisode } from '#/hooks/use-episode'
import { errorText } from '#/lib/errors'
import { LIMITS, checkEditReview, reviewInput } from '#/lib/library-input'
import type { ReviewInput } from '#/lib/library-input'
import { FRAMEWORKS, KINDS, PREVIEW_KINDS, PRICES, STYLING, USES, isTool, keysOf } from '#/lib/taxonomy'
import { timeAgo } from '#/lib/time'
import { adminCountsQuery, approveSubmission, batchApprove, reviewQueueQuery, sendBackSubmission } from '#/server/admin'
import type { ReviewItem } from '#/server/admin'

const STATUS_TABS: Array<[SubmissionStatus, string]> = [
  ['pending', '待审核'],
  ['needs_changes', '已打回'],
  ['published', '已上线'],
  ['rejected', '已拒绝'],
]

const DECLINE_PRESETS = {
  needs_changes: [
    '缺少官网或 GitHub 的原文来源摘录',
    '截图模糊或缺失，请重新上传清晰预览图',
    '一句话定位不够准确，请突出核心用途',
    '请补充英文翻译（translations.en）',
  ],
  rejected: [
    '暂不符合站点选品标准',
    '已收录或与现有组件库高度重复',
    '项目已停止维护或官网无法访问',
  ],
} as const

export const Route = createFileRoute('/admin/')({
  validateSearch: z.object({ status: z.enum(['pending', 'needs_changes', 'published', 'rejected']).optional().catch(undefined) }),
  loaderDeps: ({ search }) => ({ status: search.status ?? 'pending' }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(reviewQueueQuery(deps.status)),
  component: ReviewQueue,
})

const PREVIEW_LABEL: Record<(typeof PREVIEW_KINDS)[number], string> = {
  chat: 'AI 对话',
  kit: '亮暗按钮',
  micro: '微交互',
  form: '表单卡片',
  glow: '光效',
  marquee: '动效按钮',
  calendar: '日历',
  admin: '后台表格',
  material: 'Material',
  theme: '多主题',
  hero: '落地页',
}

function useInvalidateAdmin() {
  const qc = useQueryClient()
  return () =>
    Promise.all([qc.invalidateQueries({ queryKey: ['admin'] }), qc.invalidateQueries({ queryKey: ['libraries'] })])
}

function ReviewQueue() {
  const { status = 'pending' } = Route.useSearch()
  const { data: items } = useSuspenseQuery(reviewQueueQuery(status))
  const { data: counts } = useSuspenseQuery(adminCountsQuery())
  const [open, setOpen] = useState<string | null>(items[0]?.id ?? null)
  const [selected, setSelected] = useState<string[]>([])
  const [result, setResult] = useState<string | null>(null)
  const invalidate = useInvalidateAdmin()
  const clean = useMemo(() => items.filter((i) => i.flags.length === 0 && i.type === 'new').map((i) => i.id), [items])

  const batch = useMutation({
    mutationFn: () => batchApprove({ data: { ids: selected } }),
    onSuccess: async (r) => {
      setSelected([])
      setResult(
        `已上线 ${r.done.length} 个${r.skipped.length ? `；跳过 ${r.skipped.length} 个（${r.skipped.map((s) => `${s.name}：${s.reason}`).join('；')}）` : ''}`,
      )
      await invalidate()
    },
  })

  const openNextAfter = (id: string) => {
    const idx = items.findIndex((i) => i.id === id)
    const next = items[idx + 1]?.id ?? items[idx - 1]?.id ?? null
    setOpen(next)
  }

  return (
    <main className="mx-auto max-w-[1320px] px-4 pt-6 pb-24 sm:px-6">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="inline-flex gap-0.5 rounded-[12px] bg-chip-2 p-1" role="group" aria-label="按状态筛选">
          {STATUS_TABS.map(([s, label]) => {
            const n = counts.submissions[s] ?? 0
            return (
              <Link
                key={s}
                to="/admin"
                search={{ status: s === 'pending' ? undefined : s }}
                className={`inline-flex h-9 items-center gap-1.5 rounded-[9px] px-3.5 text-[13.5px] font-medium no-underline transition-colors ${
                  status === s ? 'bg-surface text-ink shadow-[0_1px_2px_rgba(0,0,0,.1)]' : 'text-muted hover:text-ink'
                }`}
              >
                {label}
                <span className="font-mono text-[11.5px] text-subtle tabular-nums">{n}</span>
              </Link>
            )
          })}
        </div>
        {status === 'pending' && items.length > 0 && (
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelected(selected.length === clean.length ? [] : clean)}
              disabled={clean.length === 0}
              className="press h-9 cursor-pointer rounded-[10px] border border-line-strong bg-surface px-3.5 text-[13.5px] font-medium transition-colors hover:bg-chip disabled:cursor-default disabled:opacity-50"
            >
              {selected.length === clean.length && clean.length > 0 ? '取消全选' : `全选无问题（${clean.length}）`}
            </button>
            <button
              type="button"
              onClick={() => batch.mutate()}
              disabled={selected.length === 0 || batch.isPending}
              className="press h-9 cursor-pointer rounded-[10px] border-0 bg-primary px-4 text-[13.5px] font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-default disabled:opacity-40"
            >
              {batch.isPending ? '处理中…' : `批量通过（${selected.length}）`}
            </button>
          </div>
        )}
      </div>

      {(result || batch.error) && (
        <p role="status" className="mb-4 flex items-center justify-between gap-3 rounded-[12px] bg-surface px-4 py-3 text-[14px] shadow-card">
          <span className={batch.error ? 'text-bad' : 'text-ink'}>{batch.error ? errorText(batch.error) : result}</span>
          <button type="button" onClick={() => setResult(null)} className="cursor-pointer border-0 bg-transparent text-[12px] text-muted hover:text-ink">
            关闭
          </button>
        </p>
      )}

      {items.length === 0 ? (
        <div className="rounded-[18px] border border-dashed border-line-strong bg-surface px-6 py-16 text-center text-[14px] text-muted">
          {status === 'pending' ? '没有待审核的提交。让你的 agent 通过 MCP 提交吧，接入方法在「Token 与日志」页。' : '这里还没有内容'}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {items.map((item) => (
            <SubmissionRow
              key={`${item.id}-${item.version}`}
              item={item}
              open={open === item.id}
              onToggle={() => setOpen(open === item.id ? null : item.id)}
              onHandled={() => openNextAfter(item.id)}
              selectable={status === 'pending' && item.flags.length === 0 && item.type === 'new'}
              selected={selected.includes(item.id)}
              onSelect={(on) => setSelected(on ? [...selected, item.id] : selected.filter((x) => x !== item.id))}
            />
          ))}
        </div>
      )}
    </main>
  )
}

function SubmissionRow({
  item,
  open,
  onToggle,
  onHandled,
  selectable,
  selected,
  onSelect,
}: {
  item: ReviewItem
  open: boolean
  onToggle: () => void
  onHandled: () => void
  selectable: boolean
  selected: boolean
  onSelect: (on: boolean) => void
}) {
  const l = item.library
  return (
    <section className="overflow-hidden rounded-[18px] bg-surface shadow-card">
      <div className="flex flex-wrap items-center gap-3 px-5 py-3.5">
        {selectable && (
          <input
            type="checkbox"
            checked={selected}
            onChange={(e) => onSelect(e.target.checked)}
            aria-label={`选择 ${l.name}`}
            className="size-[18px] accent-ink"
          />
        )}
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className="flex min-w-0 flex-1 cursor-pointer flex-wrap items-center gap-x-2.5 gap-y-1 border-0 bg-transparent p-0 text-left"
        >
          <ChevronLeftIcon
            size={15}
            className={`flex-none text-muted transition-transform duration-180 ${open ? '-rotate-90' : 'rotate-180'}`}
          />
          <strong className="text-[16px] font-semibold">{l.name}</strong>
          {item.type === 'edit' ? (
            <span className="rounded-[6px] bg-warn-soft px-2 py-0.5 text-[11.5px] font-semibold text-warn">
              修改 · {item.current?.slug ?? '条目已删除'}
            </span>
          ) : (
            <span className="rounded-[6px] bg-chip px-2 py-0.5 text-[11.5px] font-semibold text-ink-3">新收录</span>
          )}
          {(l.kind ?? 'library') !== 'library' && <span className="text-[12.5px] text-muted">{KINDS[l.kind!]}</span>}
          <span className="font-mono text-[12px] text-subtle">{l.url.replace(/^https:\/\//, '')}</span>
          <span className="text-[12.5px] text-muted">
            {l.frameworks.map((f) => FRAMEWORKS[f]).join(' / ')} · {PRICES[l.price]}
          </span>
          <span className="text-[12.5px] text-subtle">
            {item.tokenName ? `来自 ${item.tokenName}` : '来源未知'} · {timeAgo(item.updatedAt)}
            {item.version > 1 && ` · 第 ${item.version} 版`}
          </span>
        </button>
        {item.status === 'pending' &&
          (item.flags.length ? (
            <span className="rounded-full bg-warn-soft px-2.5 py-0.5 text-[12px] font-semibold text-warn">{item.flags.length} 个问题</span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-chip px-2.5 py-0.5 text-[12px] font-medium text-ok">
              <CheckIcon size={12} />
              无问题
            </span>
          ))}
        {item.publishedSlug && (
          <Link to="/lib/$slug" params={{ slug: item.publishedSlug }} className="inline-flex items-center gap-1 text-[13.5px] font-medium text-muted no-underline hover:text-ink">
            查看页面
            <ArrowUpRightIcon size={13} />
          </Link>
        )}
      </div>
      {item.reviewNote && item.status !== 'pending' && (
        <p className="mx-5 mb-4 rounded-[10px] bg-chip px-3.5 py-2.5 text-[13.5px] text-ink-3">审核意见：{item.reviewNote}</p>
      )}
      {open && item.status === 'pending' && <ReviewPanel item={item} onHandled={onHandled} />}
      {open && item.status !== 'pending' && (
        <div className="border-t border-line-soft px-5 py-5">
          <Evidence item={item} />
        </div>
      )}
    </section>
  )
}

type Form = Omit<ReviewInput, 'tags' | 'componentCount' | 'issue' | 'translations'> & {
  tags: string
  componentCount: string
  issue: string
  enTagline: string
  enNote: string
  enFitFor: string
  enCaveat: string
  enTags: string
}

function initialForm(item: ReviewItem): Form {
  const l = item.library
  const en = l.translations?.en
  return {
    slug: item.suggestedSlug,
    name: l.name,
    kind: l.kind ?? 'library',
    url: l.url,
    repoUrl: l.repoUrl ?? null,
    frameworks: l.frameworks,
    styling: l.styling ?? [],
    primitives: l.primitives ?? null,
    price: l.price,
    license: l.license ?? null,
    uses: l.uses ?? [],
    tagline: l.tagline ?? '',
    tags: (l.tags ?? []).join('，'),
    componentCount: l.componentCount ? String(l.componentCount) : '',
    fitFor: l.fitFor ?? null,
    caveat: l.caveat ?? null,
    caveatSource: l.caveatSource ?? null,
    previewKind: item.current?.previewKind ?? item.suggestedPreview,
    note: item.current?.note ?? null,
    videoUrl: item.current?.videoUrl ?? null,
    issue: item.current?.issue ? String(item.current.issue) : '',
    enTagline: en?.tagline ?? '',
    enNote: en?.note ?? '',
    enFitFor: en?.fitFor ?? '',
    enCaveat: en?.caveat ?? '',
    enTags: (en?.tags ?? []).join(', '),
  }
}

const nil = (v: string | null) => (v && v.trim() ? v.trim() : null)

function buildTranslations(f: Form): LibraryTranslations | undefined {
  const enTags = f.enTags.split(/[,，]/).map((t) => t.trim()).filter(Boolean)
  const en = {
    ...(f.enTagline.trim() ? { tagline: f.enTagline.trim() } : {}),
    ...(f.enNote.trim() ? { note: f.enNote.trim() } : {}),
    ...(f.enFitFor.trim() ? { fitFor: f.enFitFor.trim() } : {}),
    ...(f.enCaveat.trim() ? { caveat: f.enCaveat.trim() } : {}),
    ...(enTags.length ? { tags: enTags } : {}),
  }
  return Object.keys(en).length ? { en } : undefined
}

function toReview(f: Form): ReviewInput {
  return {
    slug: f.slug,
    name: f.name,
    kind: f.kind,
    url: f.url,
    repoUrl: nil(f.repoUrl),
    frameworks: f.frameworks,
    styling: f.styling,
    primitives: nil(f.primitives),
    price: f.price,
    license: nil(f.license),
    uses: f.uses,
    tagline: f.tagline,
    tags: f.tags.split(/[,，、]/).map((t) => t.trim()).filter(Boolean),
    componentCount: f.componentCount ? Number(f.componentCount) : null,
    fitFor: nil(f.fitFor),
    caveat: nil(f.caveat),
    caveatSource: nil(f.caveatSource),
    previewKind: f.previewKind,
    note: nil(f.note),
    videoUrl: nil(f.videoUrl),
    issue: f.issue ? Number(f.issue) : null,
    translations: buildTranslations(f),
  }
}

function ReviewPanel({ item, onHandled }: { item: ReviewItem; onHandled: () => void }) {
  const [f, setF] = useState<Form>(() => initialForm(item))
  const ep = useCurrentEpisode()
  const [errors, setErrors] = useState<string[]>([])
  const [decline, setDecline] = useState<null | 'needs_changes' | 'rejected'>(null)
  const [note, setNote] = useState('')
  const hasEnData = !!(f.enTagline || f.enNote || f.enFitFor || f.enCaveat || f.enTags)
  const [showEn, setShowEn] = useState(hasEnData)
  const invalidate = useInvalidateAdmin()
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((cur) => ({ ...cur, [k]: v }))
  const isEdit = item.type === 'edit'
  const tool = isTool(f.kind)

  const approve = useMutation({
    mutationFn: (review: ReviewInput) => approveSubmission({ data: { id: item.id, review } }),
    onSuccess: async () => {
      onHandled()
      await invalidate()
    },
  })
  const sendBack = useMutation({
    mutationFn: () => sendBackSubmission({ data: { id: item.id, status: decline!, note } }),
    onSuccess: async () => {
      onHandled()
      await invalidate()
    },
  })

  const onApprove = () => {
    const parsed = isEdit
      ? checkEditReview(toReview(f), { ...item.before, ...item.current })
      : (() => {
          const r = reviewInput.safeParse(toReview(f))
          return r.success ? { success: true as const, data: r.data } : { success: false as const, issues: r.error.issues }
        })()
    if (!parsed.success) {
      setErrors(parsed.issues.map((i) => `${i.path.join('.')}: ${i.message}`))
      return
    }
    setErrors([])
    approve.mutate(parsed.data)
  }

  const review = toReview(f)
  const previewLib: Library = {
    id: 'preview',
    slug: review.slug,
    name: review.name || '（未命名）',
    kind: review.kind,
    url: review.url,
    repoUrl: review.repoUrl,
    frameworks: review.frameworks,
    styling: review.styling,
    primitives: review.primitives,
    price: review.price,
    license: review.license,
    uses: review.uses,
    tagline: review.tagline || '（缺少一句话定位）',
    tags: review.tags,
    componentCount: review.componentCount,
    fitFor: review.fitFor,
    caveat: review.caveat,
    caveatSource: review.caveatSource,
    caveatCheckedAt: review.caveat ? new Date() : null,
    preview: item.screenshot
      ? { kind: review.previewKind, image: item.screenshot }
      : isEdit && item.current
        ? { ...item.current.preview, kind: review.previewKind }
        : { kind: review.previewKind },
    note: review.note,
    videoUrl: review.videoUrl,
    translations: review.translations ?? {},
    issue: review.issue,
    status: 'published',
    createdAt: new Date(),
    updatedAt: new Date(),
  }

  const input =
    'h-10 w-full rounded-[10px] border border-control bg-surface px-3 text-[15px] text-ink outline-none focus:border-accent focus:shadow-[0_0_0_3px_var(--color-accent-soft)] sm:text-[14px]'

  return (
    <div className="grid gap-6 border-t border-line-soft px-5 py-5 lg:grid-cols-[380px_minmax(0,1fr)]">
      {/* 左侧吸顶：滚动表单时卡片预览与证据始终可见 */}
      <div className="flex flex-col gap-4 lg:sticky lg:top-[72px] lg:self-start">
        <div>
          <p className="m-0 mb-2 text-[12.5px] font-medium text-muted">上线后卡片实时预览</p>
          <div inert className="pointer-events-none">
            <LibraryCard lib={previewLib} favorite={false} onToggleFavorite={() => {}} />
          </div>
        </div>
        <Evidence item={item} />
      </div>

      <div className="flex min-w-0 flex-col gap-4">
        {isEdit && <DiffTable item={item} />}
        <div className="grid gap-3 sm:grid-cols-2">
          <Labeled label="名称">
            <input className={input} value={f.name} onChange={(e) => set('name', e.target.value)} />
          </Labeled>
          <Labeled label={isEdit ? 'slug（修改时不能改）' : 'slug（页面地址）'}>
            <input className={`${input} font-mono ${isEdit ? 'bg-chip text-muted' : ''}`} value={f.slug} readOnly={isEdit} onChange={(e) => set('slug', e.target.value)} />
          </Labeled>
          <Labeled label="类型">
            <select className={input} value={f.kind} onChange={(e) => set('kind', e.target.value as Form['kind'])}>
              {keysOf(KINDS).map((k) => <option key={k} value={k}>{KINDS[k]}</option>)}
            </select>
          </Labeled>
          <Labeled label="官网">
            <input className={input} value={f.url} onChange={(e) => set('url', e.target.value)} />
          </Labeled>
          <Labeled label="仓库">
            <input className={input} value={f.repoUrl ?? ''} onChange={(e) => set('repoUrl', e.target.value)} />
          </Labeled>
        </div>

        <Labeled label="一句话定位" count={`${f.tagline.length} / ${LIMITS.tagline}`}>
          <input className={input} value={f.tagline} maxLength={LIMITS.tagline} onChange={(e) => set('tagline', e.target.value)} />
        </Labeled>

        <div className="flex flex-col gap-3 rounded-[14px] border border-line p-4">
          <p className="m-0 text-[13px] font-semibold">选型短评</p>
          <Labeled label="适合谁 / 什么场景" count={`${(f.fitFor ?? '').length} / ${LIMITS.fitFor}`}>
            <input className={input} maxLength={LIMITS.fitFor} value={f.fitFor ?? ''} onChange={(e) => set('fitFor', e.target.value)} />
          </Labeled>
          <Labeled label="风险 / 不适合（没有就留空）" count={`${(f.caveat ?? '').length} / ${LIMITS.caveat}`}>
            <input className={input} maxLength={LIMITS.caveat} value={f.caveat ?? ''} onChange={(e) => set('caveat', e.target.value)} />
          </Labeled>
          <Labeled label="风险的证据链接（填了风险就必填）">
            <input className={input} value={f.caveatSource ?? ''} onChange={(e) => set('caveatSource', e.target.value)} />
          </Labeled>
        </div>

        <Checks label={tool ? '框架（和框架无关可以不选）' : '框架'} options={FRAMEWORKS} value={f.frameworks} onChange={(v) => set('frameworks', v)} />
        <Checks label={`用途（最多 ${LIMITS.uses} 个）`} options={USES} value={f.uses} onChange={(v) => set('uses', v.slice(-LIMITS.uses))} />
        {!tool && <Checks label="样式方案" options={STYLING} value={f.styling} onChange={(v) => set('styling', v)} />}

        <div className="grid gap-3 sm:grid-cols-3">
          <Labeled label="价格">
            <select className={input} value={f.price} onChange={(e) => set('price', e.target.value as Form['price'])}>
              {keysOf(PRICES).map((p) => <option key={p} value={p}>{PRICES[p]}</option>)}
            </select>
          </Labeled>
          {!tool && (
            <Labeled label="底层原语">
              <input className={input} value={f.primitives ?? ''} onChange={(e) => set('primitives', e.target.value)} />
            </Labeled>
          )}
          <Labeled label="许可证">
            <input className={input} value={f.license ?? ''} onChange={(e) => set('license', e.target.value)} />
          </Labeled>
          {!tool && (
            <Labeled label="组件数">
              <input className={`${input} font-mono tabular-nums`} inputMode="numeric" value={f.componentCount} onChange={(e) => set('componentCount', e.target.value.replace(/\D/g, ''))} />
            </Labeled>
          )}
          <Labeled label="预览样式">
            <select className={input} value={f.previewKind} onChange={(e) => set('previewKind', e.target.value as Form['previewKind'])}>
              {PREVIEW_KINDS.map((k) => <option key={k} value={k}>{PREVIEW_LABEL[k]}</option>)}
            </select>
          </Labeled>
          <Labeled
            label={`期数（本期 ${ep.issue}）`}
            action={
              f.issue !== String(ep.issue) ? (
                <button
                  type="button"
                  onClick={() => set('issue', String(ep.issue))}
                  className="cursor-pointer border-0 bg-transparent p-0 text-[12px] font-medium text-accent hover:underline"
                >
                  设为本期
                </button>
              ) : undefined
            }
          >
            <input className={`${input} font-mono tabular-nums`} inputMode="numeric" value={f.issue} onChange={(e) => set('issue', e.target.value.replace(/\D/g, ''))} />
          </Labeled>
        </div>

        <Labeled label={`特色标签（逗号分隔，最多 ${LIMITS.tags} 个，每个 ≤ ${LIMITS.tag} 字）`}>
          <input className={input} value={f.tags} onChange={(e) => set('tags', e.target.value)} />
        </Labeled>

        <div className="rounded-[14px] bg-chip p-4">
          <p className="m-0 mb-2.5 text-[13px] font-semibold">站长专属字段（不填也能上线）</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Labeled label="我的点评" count={`${(f.note ?? '').length} / ${LIMITS.note}`}>
              <input className={input} maxLength={LIMITS.note} value={f.note ?? ''} onChange={(e) => set('note', e.target.value)} />
            </Labeled>
            <Labeled label="讲解视频链接">
              <input className={input} value={f.videoUrl ?? ''} onChange={(e) => set('videoUrl', e.target.value)} />
            </Labeled>
          </div>
        </div>

        {/* 英文翻译可折叠编辑区 */}
        <div className="rounded-[14px] border border-line p-4">
          <button
            type="button"
            onClick={() => setShowEn((v) => !v)}
            className="flex w-full cursor-pointer items-center justify-between border-0 bg-transparent p-0 text-left text-[13px] font-semibold text-ink"
          >
            <span>英文翻译（EN，供 /en 展示）{hasEnData ? ' · 已填' : ' · 可选'}</span>
            <span className="text-[12px] font-medium text-muted">{showEn ? '收起' : '展开编辑'}</span>
          </button>
          {showEn && (
            <div className="mt-3 flex flex-col gap-3">
              <Labeled label="English tagline">
                <input className={input} maxLength={120} value={f.enTagline} onChange={(e) => set('enTagline', e.target.value)} />
              </Labeled>
              <Labeled label="English note（博主点评英文版）">
                <input className={input} maxLength={240} value={f.enNote} onChange={(e) => set('enNote', e.target.value)} />
              </Labeled>
              <div className="grid gap-3 sm:grid-cols-2">
                <Labeled label="English fitFor">
                  <input className={input} maxLength={200} value={f.enFitFor} onChange={(e) => set('enFitFor', e.target.value)} />
                </Labeled>
                <Labeled label="English tags（逗号分隔）">
                  <input className={input} value={f.enTags} onChange={(e) => set('enTags', e.target.value)} />
                </Labeled>
              </div>
              <Labeled label="English caveat">
                <input className={input} maxLength={280} value={f.enCaveat} onChange={(e) => set('enCaveat', e.target.value)} />
              </Labeled>
            </div>
          )}
        </div>

        {(errors.length > 0 || approve.error || sendBack.error) && (
          <div role="alert" className="rounded-[12px] bg-bad-soft px-3.5 py-2.5 text-[13.5px] text-bad">
            {approve.error ? errorText(approve.error) : sendBack.error ? errorText(sendBack.error) : errors.map((e) => <div key={e}>{e}</div>)}
          </div>
        )}

        {decline ? (
          <div className="flex flex-col gap-2.5 rounded-[14px] border border-line bg-ground/60 p-4">
            <label htmlFor={`note-${item.id}`} className="text-[13.5px] font-semibold">
              {decline === 'needs_changes' ? '打回原因（agent 会看到并据此修改）' : '拒绝原因'}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {DECLINE_PRESETS[decline].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setNote((cur) => (cur.trim() ? `${cur.trim()}；${preset}` : preset))}
                  className="press cursor-pointer rounded-full border border-line bg-surface px-2.5 py-1 text-[12px] text-ink-2 transition-colors hover:border-line-strong hover:bg-chip"
                >
                  + {preset}
                </button>
              ))}
            </div>
            <textarea
              id={`note-${item.id}`}
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="rounded-[10px] border border-control bg-surface p-2.5 text-[15px] text-ink outline-none focus:border-accent sm:text-[14px]"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDecline(null)} className="press h-9 cursor-pointer rounded-[10px] border border-line-strong bg-surface px-3.5 text-[13.5px]">
                取消
              </button>
              <button
                type="button"
                disabled={sendBack.isPending || note.trim().length < 2}
                onClick={() => sendBack.mutate()}
                className="press h-9 cursor-pointer rounded-[10px] border-0 bg-primary px-4 text-[13.5px] font-semibold text-on-primary disabled:opacity-40"
              >
                {decline === 'needs_changes' ? '确认打回' : '确认拒绝'}
              </button>
            </div>
          </div>
        ) : (
          <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center justify-end gap-2 rounded-[14px] border border-line-soft bg-surface/95 px-3 py-2.5 backdrop-blur-md">
            <button
              type="button"
              onClick={() => setDecline('rejected')}
              className="press h-10 cursor-pointer rounded-[10px] border border-line-strong bg-surface px-4 text-[13.5px] text-muted transition-colors hover:bg-chip hover:text-ink"
            >
              拒绝
            </button>
            <button
              type="button"
              onClick={() => setDecline('needs_changes')}
              className="press h-10 cursor-pointer rounded-[10px] border border-line-strong bg-surface px-4 text-[13.5px] font-medium transition-colors hover:bg-chip"
            >
              打回修改
            </button>
            <button
              type="button"
              onClick={onApprove}
              disabled={approve.isPending || item.conflict}
              title={item.conflict ? '条目在提交后被修改过，只能打回' : undefined}
              className="press h-10 cursor-pointer rounded-[10px] border-0 bg-primary px-5 text-[13.5px] font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {approve.isPending ? (isEdit ? '更新中…' : '上线中…') : isEdit ? '通过并更新' : '通过并上线'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

const FIELD_LABEL: Record<string, string> = {
  name: '名称', kind: '类型', url: '官网', repoUrl: '仓库', frameworks: '框架', styling: '样式方案', primitives: '底层原语',
  price: '价格', license: '许可证', uses: '用途', tagline: '一句话定位', tags: '标签', componentCount: '组件数',
  fitFor: '适合谁', caveat: '风险', caveatSource: '风险证据', translations: '英文翻译',
}

function showValue(field: string, v: unknown): string {
  if (v == null || (Array.isArray(v) && v.length === 0) || v === '') return '（空）'
  if (field === 'translations') return JSON.stringify(v)
  const map: Record<string, Record<string, string>> = { kind: KINDS, frameworks: FRAMEWORKS, styling: STYLING, price: PRICES, uses: USES }
  const m = map[field]
  if (Array.isArray(v)) return v.map((x) => (m ? (m[String(x)] ?? String(x)) : String(x))).join(' / ')
  return m ? (m[String(v)] ?? String(v)) : String(v)
}

function DiffTable({ item }: { item: ReviewItem }) {
  if (!item.diff.length) return <p className="m-0 rounded-[12px] bg-warn-soft p-3 text-[13.5px] text-warn">这条修改和条目当前的值完全一样。</p>
  return (
    <div className="overflow-x-auto rounded-[12px] border border-line">
      <table className="w-full border-collapse text-left text-[13px]">
        <thead>
          <tr className="bg-chip text-muted">
            <th className="px-3 py-2 font-semibold">字段</th>
            <th className="px-3 py-2 font-semibold">原值</th>
            <th className="px-3 py-2 font-semibold">新值</th>
          </tr>
        </thead>
        <tbody>
          {item.diff.map((d) => (
            <tr key={d.field} className="border-t border-line-soft align-top">
              <td className="px-3 py-2 whitespace-nowrap text-ink-3">{FIELD_LABEL[d.field] ?? d.field}</td>
              <td className="px-3 py-2 break-words text-muted line-through decoration-line-strong">{showValue(d.field, d.before)}</td>
              <td className="px-3 py-2 break-words font-medium text-ink">{showValue(d.field, d.after)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Evidence({ item }: { item: ReviewItem }) {
  const ins = item.inspect
  return (
    <div className="flex flex-col gap-3 text-[13px]">
      {item.flags.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-1 rounded-[12px] border border-warn-line bg-warn-soft p-3 text-warn">
          {item.flags.map((f) => <li key={f}>⚠ {f}</li>)}
        </ul>
      )}
      {item.noteToReviewer && (
        <p className="m-0 rounded-[12px] bg-chip p-3 text-ink-3">
          <strong>agent 备注：</strong>
          {item.noteToReviewer}
        </p>
      )}
      {item.sources.length > 0 && (
        <div className="rounded-[12px] border border-line p-3">
          <p className="m-0 mb-2 font-semibold">字段来源</p>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {item.sources.map((s, i) => (
              <li key={i} className="flex gap-2">
                <span
                  className={`flex-none font-semibold ${s.verified ? 'text-ok' : s.verified === false ? 'text-bad' : 'text-subtle'}`}
                  title={s.verified ? '已在页面找到摘录' : s.verified === false ? '页面里没找到这段摘录' : '页面打不开'}
                >
                  {s.verified ? '✓' : s.verified === false ? '✗' : '?'}
                </span>
                <span className="min-w-0">
                  <span className="font-mono text-ink-3">{s.field}</span>「{s.quote}」
                  <a href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="ml-1 break-all text-muted hover:text-ink">
                    {s.url.replace(/^https:\/\//, '')}
                  </a>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {ins && (
        <div className="rounded-[12px] border border-line p-3">
          <p className="m-0 mb-2 font-semibold">
            服务端抓取（{ins.reachable ? `可访问 ${ins.status ?? ''}` : `打不开：${ins.error ?? ins.status}`}）
          </p>
          {ins.title && <p className="m-0">标题：{ins.title}</p>}
          {ins.description && <p className="m-0 mt-1 text-muted">描述：{ins.description}</p>}
          {ins.github && (
            <p className="m-0 mt-1 tabular-nums">
              GitHub {ins.github.repo} · ★ {ins.github.stars.toLocaleString()} · {ins.github.license ?? '无许可证信息'}
              {ins.github.pushedAt && ` · 最近提交 ${timeAgo(ins.github.pushedAt)}`}
              {ins.github.archived && ' · 已归档'}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

function Labeled({
  label,
  count,
  action,
  children,
}: {
  label: string
  count?: string
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-[13px] text-muted">
      <span className="flex items-center justify-between gap-2">
        <span>{label}</span>
        {count && <span className="font-mono text-[11.5px] text-subtle tabular-nums">{count}</span>}
        {action}
      </span>
      {children}
    </label>
  )
}

function Checks<K extends string>({ label, options, value, onChange }: { label: string; options: Record<K, string>; value: K[]; onChange: (v: K[]) => void }) {
  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className="mb-1.5 p-0 text-[13px] text-muted">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {(Object.keys(options) as K[]).map((k) => {
          const on = value.includes(k)
          return (
            <button
              key={k}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? value.filter((x) => x !== k) : [...value, k])}
              className={`press h-8 cursor-pointer rounded-full border px-3 text-[13px] transition-colors ${
                on ? 'border-primary bg-primary text-on-primary' : 'border-line-strong bg-surface text-ink hover:bg-chip'
              }`}
            >
              {options[k]}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
