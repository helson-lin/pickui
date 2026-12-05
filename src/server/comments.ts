import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { and, count, eq, gt, or, sql } from 'drizzle-orm'
import { z } from 'zod'

import { db } from '#/db/index'
import { commentLikes, comments, libraries, user } from '#/db/schema'
import { COMMENT_MAX, NEW_ACCOUNT_HOURLY_LIMIT, needsReview } from '#/lib/moderation'
import { optionalViewer, requireViewer } from './session'

export type CommentSort = 'hot' | 'new'

export type CommentAuthor = {
  name: string
  handle: string | null
  image: string | null
  isOwner: boolean
}

export type CommentItem = {
  id: string
  body: string
  createdAt: Date
  status: 'visible' | 'pending' | 'hidden'
  pinned: boolean
  likeCount: number
  likedByMe: boolean
  mine: boolean
  author: CommentAuthor
  replies: CommentItem[]
}

async function libraryIdOf(slug: string) {
  const lib = await db.query.libraries.findFirst({ where: eq(libraries.slug, slug), columns: { id: true } })
  if (!lib) throw new Error('组件库不存在')
  return lib.id
}

export const listComments = createServerFn({ method: 'GET' })
  .middleware([optionalViewer])
  .validator(z.object({ slug: z.string().min(1).max(80), sort: z.enum(['hot', 'new']) }))
  .handler(async ({ data, context }) => {
    const viewerId = context.viewer?.id
    const libraryId = await libraryIdOf(data.slug)

    // 公开的评论 + 自己待审核的评论
    const visibility = viewerId
      ? or(eq(comments.status, 'visible'), and(eq(comments.status, 'pending'), eq(comments.userId, viewerId)))
      : eq(comments.status, 'visible')

    const likeCount = sql<number>`(select count(*)::int from ${commentLikes} where ${commentLikes.commentId} = ${comments.id})`
    const likedByMe = viewerId
      ? sql<boolean>`exists(select 1 from ${commentLikes} where ${commentLikes.commentId} = ${comments.id} and ${commentLikes.userId} = ${viewerId})`
      : sql<boolean>`false`

    const rows = await db
      .select({
        id: comments.id,
        parentId: comments.parentId,
        body: comments.body,
        status: comments.status,
        pinned: comments.pinned,
        createdAt: comments.createdAt,
        userId: comments.userId,
        likeCount,
        likedByMe,
        name: user.name,
        handle: user.handle,
        image: user.image,
        role: user.role,
      })
      .from(comments)
      .innerJoin(user, eq(user.id, comments.userId))
      .where(and(eq(comments.libraryId, libraryId), visibility))
      .orderBy(comments.createdAt)

    const toItem = (r: (typeof rows)[number]): CommentItem => ({
      id: r.id,
      body: r.body,
      createdAt: r.createdAt,
      status: r.status,
      pinned: r.pinned,
      likeCount: r.likeCount,
      likedByMe: r.likedByMe,
      mine: r.userId === viewerId,
      author: { name: r.name, handle: r.handle, image: r.image, isOwner: r.role === 'admin' },
      replies: [],
    })

    const top = new Map<string, CommentItem>()
    for (const r of rows) if (!r.parentId) top.set(r.id, toItem(r))
    for (const r of rows) if (r.parentId) top.get(r.parentId)?.replies.push(toItem(r))

    const list = [...top.values()]
    list.sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
      if (data.sort === 'hot' && a.likeCount !== b.likeCount) return b.likeCount - a.likeCount
      return +new Date(b.createdAt) - +new Date(a.createdAt)
    })
    const total = rows.filter((r) => r.status === 'visible').length
    return { total, items: list }
  })

export const postComment = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(
    z.object({
      slug: z.string().min(1).max(80),
      body: z.string().trim().min(1, '评论不能为空').max(COMMENT_MAX, `评论最多 ${COMMENT_MAX} 字`),
      parentId: z.uuid().optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const { viewer } = context
    const libraryId = await libraryIdOf(data.slug)

    if (data.parentId) {
      const parent = await db.query.comments.findFirst({
        where: and(eq(comments.id, data.parentId), eq(comments.libraryId, libraryId)),
        columns: { id: true, parentId: true },
      })
      if (!parent || parent.parentId) throw new Error('只能回复顶层评论')
    }

    const dayAgo = new Date(Date.now() - 24 * 3600_000)
    const hourAgo = new Date(Date.now() - 3600_000)

    // 新账号限速
    if (new Date(viewer.createdAt) > dayAgo && viewer.role !== 'admin') {
      const [{ n }] = await db
        .select({ n: count() })
        .from(comments)
        .where(and(eq(comments.userId, viewer.id), gt(comments.createdAt, hourAgo)))
      if (n >= NEW_ACCOUNT_HOURLY_LIMIT) throw new Error('新账号每小时最多发 5 条评论，晚点再来吧')
    }

    // 24 小时内重复内容
    const dup = await db.query.comments.findFirst({
      where: and(eq(comments.userId, viewer.id), eq(comments.body, data.body), gt(comments.createdAt, dayAgo)),
      columns: { id: true },
    })
    if (dup) throw new Error('你刚发过一样的内容')

    const status = viewer.role !== 'admin' && needsReview(data.body) ? 'pending' : 'visible'
    await db.insert(comments).values({
      libraryId,
      userId: viewer.id,
      parentId: data.parentId ?? null,
      body: data.body,
      status,
    })
    return { status }
  })

export const toggleCommentLike = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(z.object({ commentId: z.uuid(), on: z.boolean() }))
  .handler(async ({ data, context }) => {
    if (data.on) {
      await db.insert(commentLikes).values({ commentId: data.commentId, userId: context.viewer.id }).onConflictDoNothing()
    } else {
      await db
        .delete(commentLikes)
        .where(and(eq(commentLikes.commentId, data.commentId), eq(commentLikes.userId, context.viewer.id)))
    }
    return { ok: true }
  })

/** 作者删除自己的评论；站长可以删除任何评论 */
export const deleteComment = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(z.object({ commentId: z.uuid() }))
  .handler(async ({ data, context }) => {
    const c = await db.query.comments.findFirst({ where: eq(comments.id, data.commentId), columns: { userId: true } })
    if (!c) return { ok: true }
    if (c.userId !== context.viewer.id && context.viewer.role !== 'admin') throw new Error('没有权限')
    await db
      .update(comments)
      .set({ status: 'hidden' })
      .where(or(eq(comments.id, data.commentId), eq(comments.parentId, data.commentId)))
    return { ok: true }
  })

/** 站长置顶 / 取消置顶 */
export const pinComment = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(z.object({ commentId: z.uuid(), pinned: z.boolean() }))
  .handler(async ({ data, context }) => {
    if (context.viewer.role !== 'admin') throw new Error('没有权限')
    await db.update(comments).set({ pinned: data.pinned }).where(eq(comments.id, data.commentId))
    return { ok: true }
  })

export const commentsQuery = (slug: string, sort: CommentSort, viewerId: string | null) =>
  queryOptions({
    queryKey: ['comments', slug, sort, viewerId],
    queryFn: () => listComments({ data: { slug, sort } }),
    staleTime: 30_000,
  })
