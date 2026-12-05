import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { and, eq, inArray } from 'drizzle-orm'
import { z } from 'zod'

import { db } from '#/db/index'
import { favorites, libraries } from '#/db/schema'
import { requireViewer } from './session'

const slugSchema = z.string().min(1).max(80)

export const listMyFavorites = createServerFn({ method: 'GET' })
  .middleware([requireViewer])
  .handler(async ({ context }) => {
    const rows = await db
      .select({ slug: libraries.slug })
      .from(favorites)
      .innerJoin(libraries, eq(libraries.id, favorites.libraryId))
      .where(eq(favorites.userId, context.viewer.id))
    return rows.map((r) => r.slug)
  })

export const setFavorite = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(z.object({ slug: slugSchema, on: z.boolean() }))
  .handler(async ({ data, context }) => {
    const lib = await db.query.libraries.findFirst({ where: eq(libraries.slug, data.slug), columns: { id: true } })
    if (!lib) throw new Error('组件库不存在')
    if (data.on) {
      await db.insert(favorites).values({ userId: context.viewer.id, libraryId: lib.id }).onConflictDoNothing()
    } else {
      await db.delete(favorites).where(and(eq(favorites.userId, context.viewer.id), eq(favorites.libraryId, lib.id)))
    }
    return { ok: true }
  })

/** 登录后把浏览器本地的收藏并进账号 */
export const mergeFavorites = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(z.object({ slugs: z.array(slugSchema).max(500) }))
  .handler(async ({ data, context }) => {
    if (data.slugs.length === 0) return { merged: 0 }
    const libs = await db.select({ id: libraries.id }).from(libraries).where(inArray(libraries.slug, data.slugs))
    if (libs.length === 0) return { merged: 0 }
    await db
      .insert(favorites)
      .values(libs.map((l) => ({ userId: context.viewer.id, libraryId: l.id })))
      .onConflictDoNothing()
    return { merged: libs.length }
  })

export const myFavoritesQuery = (userId: string) =>
  queryOptions({
    queryKey: ['favorites', userId],
    queryFn: () => listMyFavorites(),
    staleTime: 60_000,
  })
