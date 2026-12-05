// 只在服务端函数的 handler 里调用；不要在客户端代码里直接导入
import { and, count, desc, eq, inArray, sql } from 'drizzle-orm'

import { db } from '#/db/index'
import { commentLikes, comments, libraries } from '#/db/schema'

// 供用户主页用：某个用户公开的评论
export async function publicCommentsOf(userId: string, limit = 20) {
  return db
    .select({
      id: comments.id,
      body: comments.body,
      createdAt: comments.createdAt,
      librarySlug: libraries.slug,
      libraryName: libraries.name,
      likeCount: sql<number>`(select count(*)::int from ${commentLikes} where ${commentLikes.commentId} = ${comments.id})`,
    })
    .from(comments)
    .innerJoin(libraries, eq(libraries.id, comments.libraryId))
    .where(and(eq(comments.userId, userId), eq(comments.status, 'visible')))
    .orderBy(desc(comments.createdAt))
    .limit(limit)
}

export async function likesReceivedBy(userId: string) {
  const mine = db.select({ id: comments.id }).from(comments).where(eq(comments.userId, userId))
  const [{ n }] = await db.select({ n: count() }).from(commentLikes).where(inArray(commentLikes.commentId, mine))
  return n
}
