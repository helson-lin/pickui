import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'

import { CheckIcon, XIcon } from '#/components/icons'
import { errorText } from '#/lib/errors'
import { timeAgo } from '#/lib/time'
import { moderateComments, pendingCommentsQuery } from '#/server/admin'

export const Route = createFileRoute('/admin/comments')({
  loader: ({ context }) => context.queryClient.ensureQueryData(pendingCommentsQuery()),
  component: CommentQueue,
})

function CommentQueue() {
  const { data: items } = useSuspenseQuery(pendingCommentsQuery())
  const [selected, setSelected] = useState<string[]>([])
  const qc = useQueryClient()
  const act = useMutation({
    mutationFn: (v: { ids: string[]; action: 'approve' | 'hide' }) => moderateComments({ data: v }),
    onSuccess: async () => {
      setSelected([])
      await Promise.all([qc.invalidateQueries({ queryKey: ['admin'] }), qc.invalidateQueries({ queryKey: ['comments'] })])
    },
  })
  const all = items.map((i) => i.id)
  const allSelected = all.length > 0 && selected.length === all.length

  return (
    <main className="mx-auto max-w-[1000px] px-4 pt-6 pb-24 sm:px-6">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <p className="m-0 text-[13.5px] text-muted">含链接、敏感词的评论会先隐藏在这里，只有作者自己看得到。通过后公开，屏蔽后作者也看不到。</p>
        {items.length > 0 && (
          <span className="text-[13px] font-medium text-muted tabular-nums">共 {items.length} 条待审</span>
        )}
      </div>
      {items.length > 0 && (
        <div className="sticky top-[68px] z-10 mb-4 flex flex-wrap items-center gap-2 rounded-[14px] border border-line bg-surface px-3.5 py-2.5 shadow-card">
          <button
            type="button"
            onClick={() => setSelected(allSelected ? [] : all)}
            className="press h-9 cursor-pointer rounded-[10px] border border-line-strong bg-surface px-3 text-[13.5px] font-medium text-ink hover:bg-chip"
          >
            {allSelected ? '取消全选' : '全选'}
          </button>
          <button
            type="button"
            disabled={!selected.length || act.isPending}
            onClick={() => act.mutate({ ids: selected, action: 'approve' })}
            className="press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border-0 bg-primary px-3.5 text-[13.5px] font-semibold text-on-primary hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-40"
          >
            <CheckIcon size={14} />
            <span className="tabular-nums">通过（{selected.length}）</span>
          </button>
          <button
            type="button"
            disabled={!selected.length || act.isPending}
            onClick={() => act.mutate({ ids: selected, action: 'hide' })}
            className="press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-line-strong bg-surface px-3.5 text-[13.5px] font-medium text-ink hover:border-bad hover:text-bad disabled:cursor-not-allowed disabled:opacity-40"
          >
            <XIcon size={14} />
            <span className="tabular-nums">屏蔽（{selected.length}）</span>
          </button>
          {act.error && <span role="alert" className="text-[13.5px] text-bad">{errorText(act.error)}</span>}
        </div>
      )}
      {items.length === 0 ? (
        <div className="rounded-[18px] border border-dashed border-line-strong bg-surface px-6 py-16 text-center text-[14px] text-muted">没有待审核的评论</div>
      ) : (
        <div className="flex flex-col gap-3">
          {items.map((c) => {
            const isSelected = selected.includes(c.id)
            return (
              <article
                key={c.id}
                className={`flex gap-3.5 rounded-[18px] border bg-surface px-5 py-4 shadow-card transition-[border-color] duration-150 ${
                  isSelected ? 'border-accent' : 'border-line'
                }`}
              >
                <input
                  type="checkbox"
                  aria-label="选择这条评论"
                  checked={isSelected}
                  onChange={(e) => setSelected(e.target.checked ? [...selected, c.id] : selected.filter((x) => x !== c.id))}
                  className="mt-1 size-[18px] flex-none cursor-pointer accent-ink"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
                    {c.userHandle ? (
                      <Link to="/u/$handle" params={{ handle: c.userHandle }} className="font-semibold text-ink no-underline hover:text-accent hover:underline">{c.userName}</Link>
                    ) : (
                      <strong className="text-ink">{c.userName}</strong>
                    )}
                    <span className="tabular-nums">（{timeAgo(c.userCreatedAt)}注册）</span>
                    <span>评论了</span>
                    <Link to="/lib/$slug" params={{ slug: c.librarySlug }} hash="comments" className="font-semibold text-ink no-underline hover:text-accent hover:underline">{c.libraryName}</Link>
                    <span className="tabular-nums">· {timeAgo(c.createdAt)}</span>
                  </div>
                  <p className="mt-1.5 mb-0 text-[15px] leading-[1.7] break-words whitespace-pre-line">{c.body}</p>
                </div>
                <div className="flex flex-none flex-col gap-1.5">
                  <button
                    type="button"
                    disabled={act.isPending}
                    onClick={() => act.mutate({ ids: [c.id], action: 'approve' })}
                    className="press inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded-[8px] border-0 bg-primary px-3 text-[13px] font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-50"
                  >
                    <CheckIcon size={13} />
                    通过
                  </button>
                  <button
                    type="button"
                    disabled={act.isPending}
                    onClick={() => act.mutate({ ids: [c.id], action: 'hide' })}
                    className="press inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded-[8px] border border-line-strong bg-surface px-3 text-[13px] font-medium text-ink hover:border-bad hover:text-bad disabled:opacity-50"
                  >
                    <XIcon size={13} />
                    屏蔽
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </main>
  )
}
