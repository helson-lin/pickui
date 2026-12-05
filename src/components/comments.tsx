import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useLocation, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'

import { useViewer } from '#/hooks/use-viewer'
import { errorText } from '#/lib/errors'
import { useLocale } from '#/lib/i18n'
import { COMMENT_MAX } from '#/lib/moderation'
import { timeAgo } from '#/lib/time'
import {
  commentsQuery,
  deleteComment,
  pinComment,
  postComment,
  toggleCommentLike,
} from '#/server/comments'
import type { CommentItem, CommentSort } from '#/server/comments'
import type { Viewer } from '#/server/session'
import { Avatar } from './avatar'

export function Comments({ slug }: { slug: string }) {
  const { t } = useLocale()
  const viewer = useViewer()
  const [sort, setSort] = useState<CommentSort>('hot')
  const { data, isPending } = useQuery(commentsQuery(slug, sort, viewer?.id ?? null))

  return (
    <section id="comments" className="mt-16 max-w-[820px] scroll-mt-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="m-0 text-[22px] font-semibold tracking-[-0.015em]">
          {t.commentsTitle}{' '}
          <span className="font-mono text-[16px] font-medium text-subtle tabular-nums">{data?.total ?? ''}</span>
        </h2>
        <div className="inline-flex gap-0.5 rounded-[10px] bg-chip-2 p-[3px]" role="group" aria-label={t.commentsSortAria}>
          {([
            ['hot', t.commentsSortHot],
            ['new', t.commentsSortNew],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={sort === id}
              onClick={() => setSort(id)}
              className={`h-8 cursor-pointer rounded-[8px] border-0 px-3 text-[13px] transition-colors ${
                sort === id ? 'bg-surface font-semibold text-ink shadow-[0_1px_2px_rgba(0,0,0,.12)]' : 'bg-transparent font-medium text-muted hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {viewer ? <Composer slug={slug} viewer={viewer} /> : <LoginPrompt />}

      <div className="mt-2 flex flex-col">
        {isPending && <p className="py-6 text-muted">{t.commentsLoading}</p>}
        {data && data.items.length === 0 && (
          <p className="py-8 text-center text-[14px] text-muted">{t.commentsEmpty}</p>
        )}
        {data?.items.map((c) => <CommentRow key={c.id} slug={slug} c={c} viewer={viewer} />)}
      </div>
    </section>
  )
}

function useInvalidate(slug: string) {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: ['comments', slug] })
}

function Composer({
  slug,
  viewer,
  parentId,
  onDone,
  autoFocus,
}: {
  slug: string
  viewer: Viewer
  parentId?: string
  onDone?: () => void
  autoFocus?: boolean
}) {
  const { t } = useLocale()
  const [body, setBody] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const invalidate = useInvalidate(slug)
  const post = useMutation({
    mutationFn: () => postComment({ data: { slug, body, parentId } }),
    onSuccess: async (r) => {
      setBody('')
      setNotice(r.status === 'pending' ? t.commentPendingNotice : null)
      await invalidate()
      onDone?.()
    },
  })
  const empty = body.trim().length === 0
  const id = parentId ? `reply-${parentId}` : 'c-draft'

  return (
    <form
      method="post"
      onSubmit={(e) => {
        e.preventDefault()
        if (!empty) post.mutate()
      }}
      className={`flex items-start gap-3.5 rounded-[14px] bg-surface shadow-card transition-shadow focus-within:shadow-[0_0_0_2px_var(--color-accent-line),var(--shadow-card)] ${
        parentId ? 'reply-in mt-3 px-4 py-3.5' : 'px-5 py-4'
      }`}
    >
      <Avatar name={viewer.name} image={viewer.image} seed={viewer.handle} size={parentId ? 30 : 36} />
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="sr-only">
          {parentId ? t.commentWriteReply : t.commentWrite}
        </label>
        <textarea
          id={id}
          rows={parentId ? 2 : 3}
          maxLength={COMMENT_MAX}
          value={body}
          autoFocus={autoFocus}
          onChange={(e) => setBody(e.target.value)}
          placeholder={parentId ? t.commentReplyPlaceholder : t.commentPlaceholder}
          className="w-full resize-y border-0 bg-transparent py-1.5 text-[16px] leading-relaxed text-ink outline-none placeholder:text-subtle sm:text-[15px]"
        />
        {(post.error || notice) && (
          <p role={post.error ? 'alert' : 'status'} className={`m-0 mb-2 text-[13px] ${post.error ? 'text-bad' : 'text-muted'}`}>
            {post.error ? errorText(post.error) : notice}
          </p>
        )}
        <div className="flex items-center justify-between gap-3 border-t border-line-soft pt-2.5">
          <span className="font-mono text-[12px] text-subtle tabular-nums">
            {body.length} / {COMMENT_MAX}
          </span>
          <div className="flex gap-2">
            {onDone && (
              <button
                type="button"
                onClick={onDone}
                className="h-[36px] cursor-pointer rounded-[10px] border-0 bg-transparent px-3 text-[13.5px] text-muted hover:text-ink"
              >
                {t.cancel}
              </button>
            )}
            <button
              type="submit"
              disabled={empty || post.isPending}
              className="press h-[36px] cursor-pointer rounded-[10px] border-0 bg-primary px-4 text-[13.5px] font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-default disabled:bg-chip-2 disabled:text-subtle"
            >
              {post.isPending ? t.posting : t.post}
            </button>
          </div>
        </div>
      </div>
    </form>
  )
}

function LoginPrompt() {
  const { t } = useLocale()
  const location = useLocation()
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-[18px] bg-surface p-5 shadow-card sm:p-6">
      <div>
        <p className="m-0 text-[16px] font-semibold">{t.loginToDiscussTitle}</p>
        <p className="m-0 mt-1 text-[14px] text-muted">{t.loginToDiscussDesc}</p>
      </div>
      <Link
        to="/login"
        search={{ redirect: `${location.pathname}#comments` }}
        className="press inline-flex h-10 items-center rounded-[10px] bg-primary px-4 text-[14px] font-semibold text-on-primary no-underline transition-colors hover:bg-primary-hover"
      >
        {t.loginOrSignup}
      </Link>
    </div>
  )
}

function CommentRow({
  slug,
  c,
  viewer,
  isReply = false,
}: {
  slug: string
  c: CommentItem
  viewer: Viewer | null
  isReply?: boolean
}) {
  const { locale, t } = useLocale()
  const [replying, setReplying] = useState(false)
  const invalidate = useInvalidate(slug)
  const navigate = useNavigate()
  const location = useLocation()
  const isAdmin = viewer?.role === 'admin'

  const like = useMutation({
    mutationFn: () => toggleCommentLike({ data: { commentId: c.id, on: !c.likedByMe } }),
    onSettled: invalidate,
  })
  const remove = useMutation({ mutationFn: () => deleteComment({ data: { commentId: c.id } }), onSuccess: invalidate })
  const pin = useMutation({ mutationFn: () => pinComment({ data: { commentId: c.id, pinned: !c.pinned } }), onSuccess: invalidate })

  const needLogin = () => navigate({ to: '/login', search: { redirect: `${location.pathname}#comments` } })
  const liked = like.isPending ? !c.likedByMe : c.likedByMe
  const likeCount = c.likeCount + (like.isPending ? (c.likedByMe ? -1 : 1) : 0)

  const author = c.author.handle ? (
    <Link to="/u/$handle" params={{ handle: c.author.handle }} className="font-semibold text-ink no-underline hover:underline">
      {c.author.name}
    </Link>
  ) : (
    <span className="font-semibold">{c.author.name}</span>
  )

  const actionBtn =
    'h-[34px] cursor-pointer rounded-[8px] border-0 bg-transparent px-2 text-[13px] text-muted transition-colors hover:text-ink'

  return (
    <article
      className={
        isReply
          ? 'mt-3 flex gap-3 rounded-[14px] bg-surface px-4 py-3.5 shadow-card'
          : 'flex gap-3.5 border-b border-line px-1 py-5'
      }
    >
      <Avatar name={c.author.name} image={c.author.image} seed={c.author.handle} size={isReply ? 30 : 36} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          {author}
          {c.author.isOwner && (
            <span className="rounded-[6px] bg-accent-soft px-1.5 py-0.5 text-[11px] font-semibold text-accent">
              {t.ownerBadge}
            </span>
          )}
          {c.pinned && (
            <span className="rounded-[6px] bg-chip-2 px-1.5 py-0.5 text-[11px] font-semibold text-ink-3">
              {t.pinnedBadge}
            </span>
          )}
          <span className="text-[13px] text-subtle">{timeAgo(c.createdAt, Date.now(), locale)}</span>
          {c.status === 'pending' && <span className="text-[12px] text-warn">{t.pendingBadge}</span>}
        </div>
        <p className="mt-1 mb-2 text-[15px] leading-[1.7] whitespace-pre-line break-words text-ink-2">{c.body}</p>
        <div className="-ml-2 flex flex-wrap gap-1">
          <button
            type="button"
            aria-pressed={liked}
            aria-label={t.likeAria(likeCount)}
            onClick={() => (viewer ? like.mutate() : needLogin())}
            className={`${actionBtn} inline-flex items-center gap-1.5 tabular-nums ${liked ? 'text-ink' : ''}`}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill={liked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M7 10v11H4V10h3Zm0 0 4-7c1.7 0 3 1.3 3 3v3h5.3a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 18.1 20H7" />
            </svg>
            {likeCount}
          </button>
          {!isReply && (
            <button type="button" onClick={() => (viewer ? setReplying((v) => !v) : needLogin())} className={actionBtn}>
              {t.reply}
            </button>
          )}
          {isAdmin && !isReply && (
            <button type="button" onClick={() => pin.mutate()} className={actionBtn}>
              {c.pinned ? t.unpin : t.pin}
            </button>
          )}
          {(c.mine || isAdmin) && (
            <button
              type="button"
              onClick={() => {
                if (window.confirm(isReply ? t.confirmDeleteReply : t.confirmDeleteComment)) remove.mutate()
              }}
              className={actionBtn}
            >
              {t.deleteBtn}
            </button>
          )}
        </div>
        {c.replies.map((r) => (
          <CommentRow key={r.id} slug={slug} c={r} viewer={viewer} isReply />
        ))}
        {replying && viewer && (
          <Composer slug={slug} viewer={viewer} parentId={c.id} onDone={() => setReplying(false)} autoFocus />
        )}
      </div>
    </article>
  )
}
