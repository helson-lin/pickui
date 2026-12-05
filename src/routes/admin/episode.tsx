import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'

import { CheckIcon } from '#/components/icons'
import { episodeLabel } from '#/config/site'
import { useCurrentEpisode } from '#/hooks/use-episode'
import { errorText } from '#/lib/errors'
import { issueCountsQuery, updateCurrentEpisode } from '#/server/episode'

export const Route = createFileRoute('/admin/episode')({
  loader: ({ context }) => context.queryClient.ensureQueryData(issueCountsQuery()),
  component: EpisodePage,
})

const input =
  'h-10 w-full min-w-0 rounded-[10px] border border-control bg-surface px-3.5 text-[15px] text-ink outline-none focus:border-accent focus:shadow-[0_0_0_3px_var(--color-accent-soft)]'

function EpisodePage() {
  const current = useCurrentEpisode()
  const { data: counts } = useSuspenseQuery(issueCountsQuery())
  const qc = useQueryClient()
  const [issue, setIssue] = useState(String(current.issue))
  const [title, setTitle] = useState(current.title)
  const [titleEn, setTitleEn] = useState(current.titleEn ?? '')
  const [saved, setSaved] = useState(false)

  const save = useMutation({
    mutationFn: () =>
      updateCurrentEpisode({
        data: {
          issue: Number(issue),
          title,
          titleEn: titleEn.trim() || undefined,
        },
      }),
    onSuccess: async () => {
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
      await qc.invalidateQueries({ queryKey: ['episode'] })
    },
  })

  const n = Number(issue)
  const itemsInIssue = counts.find((c) => c.issue === n)?.n ?? 0
  const changed =
    n !== current.issue ||
    title.trim() !== current.title ||
    (titleEn.trim() || '') !== (current.titleEn ?? '')

  return (
    <main className="mx-auto grid max-w-[1320px] gap-6 px-4 pt-6 pb-24 sm:px-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section className="rounded-[18px] bg-surface p-6 shadow-card">
        <h2 className="m-0 text-[20px] font-semibold tracking-[-0.015em]">当前展示的期数</h2>
        <p className="mt-1.5 mb-5 text-[14px] text-muted">
          首页的「本期」精选条、「只看本期」筛选、卡片上的「第 N 期」标记都按这里显示。保存后立即生效，不用重新部署。
        </p>
        <div className="mt-0 mb-5 flex flex-col gap-1 rounded-[12px] bg-chip px-4 py-3 text-[13.5px]">
          <div>
            当前中文：<strong>{episodeLabel(current.issue)}</strong> · {current.title}
          </div>
          <div className="text-muted">
            当前英文：<strong>Issue #{current.issue}</strong> · {current.titleEn || '（未填，英文站暂回退中文）'}
          </div>
        </div>
        <form
          method="post"
          onSubmit={(e) => {
            e.preventDefault()
            save.mutate()
          }}
          className="flex flex-col gap-4"
        >
          <div className="grid gap-4 sm:grid-cols-[130px_minmax(0,1fr)]">
            <label className="flex flex-col gap-1.5 text-[13.5px] font-medium">
              期数
              <input className={`${input} font-mono tabular-nums`} inputMode="numeric" value={issue} onChange={(e) => setIssue(e.target.value.replace(/\D/g, ''))} />
            </label>
            <label className="flex flex-col gap-1.5 text-[13.5px] font-medium">
              <span className="flex items-center justify-between">
                <span>中文标题</span>
                <span className="font-mono text-[11.5px] text-subtle tabular-nums">{title.length} / 80</span>
              </span>
              <input className={input} value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
            </label>
          </div>
          <label className="flex flex-col gap-1.5 text-[13.5px] font-medium">
            <span className="flex items-center justify-between">
              <span>英文标题（供 /en 首页展示，可选）</span>
              <span className="font-mono text-[11.5px] text-subtle tabular-nums">{titleEn.length} / 120</span>
            </span>
            <input
              className={input}
              value={titleEn}
              maxLength={120}
              placeholder="e.g. AI UI, Glass & Motion: 3 fresh picks this week"
              onChange={(e) => setTitleEn(e.target.value)}
            />
          </label>
          {n > 0 && itemsInIssue === 0 && (
            <p className="m-0 rounded-[10px] border border-warn-line bg-warn-soft px-3.5 py-2.5 text-[13.5px] text-warn">
              {episodeLabel(n)}还没有已上线的条目，切过去后首页的本期区块会是空的。可以先在审核时把条目的期数填成 {n}。
            </p>
          )}
          <div className="flex items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={save.isPending || !changed || !n}
              className="press h-10 cursor-pointer rounded-[10px] border-0 bg-primary px-5 text-[14px] font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-default disabled:opacity-50"
            >
              {save.isPending ? '保存中…' : '保存'}
            </button>
            {saved && (
              <span role="status" className="inline-flex items-center gap-1 text-[13.5px] font-medium text-ok">
                <CheckIcon size={14} />
                已保存并即时生效
              </span>
            )}
          </div>
          {save.error && <p role="alert" className="m-0 text-[14px] text-bad">{errorText(save.error)}</p>}
        </form>
      </section>

      <section className="h-fit rounded-[18px] bg-surface p-5 shadow-card">
        <h2 className="m-0 mb-3 text-[16px] font-semibold">各期已上线条目</h2>
        {counts.length === 0 ? (
          <p className="m-0 text-[14px] text-muted">还没有标了期数的条目</p>
        ) : (
          <ul className="m-0 flex list-none flex-col p-0">
            {counts.map((c) => (
              <li key={c.issue} className="flex items-center gap-2.5 border-t border-line-soft py-2.5 text-[14px] first:border-t-0">
                <span className="font-medium tabular-nums">{episodeLabel(c.issue)}</span>
                {c.issue === current.issue && (
                  <span className="rounded-[6px] bg-accent-soft px-1.5 py-0.5 text-[11px] font-semibold text-accent">展示中</span>
                )}
                <span className="ml-auto font-mono text-[13px] text-muted tabular-nums">{c.n} 个</span>
                {c.issue !== current.issue && (
                  <button
                    type="button"
                    onClick={() => setIssue(String(c.issue))}
                    className="press h-8 cursor-pointer rounded-[8px] border border-line-strong bg-surface px-2.5 text-[12.5px] font-medium transition-colors hover:bg-chip"
                  >
                    选这期
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}
