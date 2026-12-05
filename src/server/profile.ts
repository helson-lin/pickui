import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { notFound } from '@tanstack/react-router'
import { and, count, desc, eq } from 'drizzle-orm'
import { z } from 'zod'

import { db } from '#/db/index'
import { account, comments, favorites, libraries, user } from '#/db/schema'
import { likesReceivedBy, publicCommentsOf } from './user-stats.server'
import { optionalViewer, requireViewer } from './session'

export const getProfile = createServerFn({ method: 'GET' })
  .middleware([optionalViewer])
  .validator(z.object({ handle: z.string().min(1).max(40) }))
  .handler(async ({ data, context }) => {
    const u = await db.query.user.findFirst({ where: eq(user.handle, data.handle) })
    if (!u) throw notFound()
    const isMe = context.viewer?.id === u.id

    const providers = await db
      .select({ providerId: account.providerId })
      .from(account)
      .where(eq(account.userId, u.id))

    const showFavorites = isMe || u.favoritesPublic
    const favs = showFavorites
      ? await db
          .select({
            slug: libraries.slug,
            name: libraries.name,
            kind: libraries.kind,
            tagline: libraries.tagline,
            translations: libraries.translations,
            price: libraries.price,
            frameworks: libraries.frameworks,
            preview: libraries.preview,
          })
          .from(favorites)
          .innerJoin(libraries, eq(libraries.id, favorites.libraryId))
          .where(eq(favorites.userId, u.id))
          .orderBy(desc(favorites.createdAt))
      : []

    const [[favCount], [commentCount], likes, recentComments] = await Promise.all([
      db.select({ n: count() }).from(favorites).where(eq(favorites.userId, u.id)),
      db.select({ n: count() }).from(comments).where(and(eq(comments.userId, u.id), eq(comments.status, 'visible'))),
      likesReceivedBy(u.id),
      publicCommentsOf(u.id),
    ])

    return {
      isMe,
      user: {
        name: u.name,
        handle: u.handle,
        image: u.image,
        bio: u.bio,
        website: u.website,
        isOwner: u.role === 'admin',
        createdAt: u.createdAt,
        favoritesPublic: u.favoritesPublic,
      },
      loginMethods: [...new Set(providers.map((p) => p.providerId))],
      stats: { favorites: favCount.n, comments: commentCount.n, likes },
      favorites: favs,
      favoritesHidden: !showFavorites,
      comments: recentComments,
    }
  })

export const profileQuery = (handle: string) =>
  queryOptions({
    queryKey: ['profile', handle],
    queryFn: () => getProfile({ data: { handle } }),
    staleTime: 30_000,
  })

const website = z
  .string()
  .trim()
  .max(200)
  .transform((v) => (v && !/^https?:\/\//i.test(v) ? `https://${v}` : v))
  .pipe(z.union([z.literal(''), z.url({ protocol: /^https$/, message: '请填写 https 开头的网址' })]))

export const updateProfile = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(
    z.object({
      name: z.string().trim().min(1, '昵称不能为空').max(20, '昵称最多 20 字'),
      bio: z.string().trim().max(160, '简介最多 160 字'),
      website,
      favoritesPublic: z.boolean(),
    }),
  )
  .handler(async ({ data, context }) => {
    await db
      .update(user)
      .set({
        name: data.name,
        bio: data.bio || null,
        website: data.website || null,
        favoritesPublic: data.favoritesPublic,
        updatedAt: new Date(),
      })
      .where(eq(user.id, context.viewer.id))
    return { ok: true }
  })
