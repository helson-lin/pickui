import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { notFound } from '@tanstack/react-router'
import { and, desc, eq } from 'drizzle-orm'
import { z } from 'zod'

import { db } from '#/db/index'
import { libraries } from '#/db/schema'

const listLibraries = createServerFn({ method: 'GET' }).handler(async () => {
  return db.query.libraries.findMany({
    where: eq(libraries.status, 'published'),
    orderBy: [desc(libraries.createdAt)],
  })
})

const getLibrary = createServerFn({ method: 'GET' })
  .validator(z.object({ slug: z.string().min(1).max(80) }))
  .handler(async ({ data }) => {
    const lib = await db.query.libraries.findFirst({
      where: and(
        eq(libraries.slug, data.slug),
        eq(libraries.status, 'published'),
      ),
    })
    if (!lib) throw notFound()
    return lib
  })

export const librariesQuery = () =>
  queryOptions({
    queryKey: ['libraries'],
    queryFn: () => listLibraries(),
    staleTime: 60_000,
  })

export const libraryQuery = (slug: string) =>
  queryOptions({
    queryKey: ['library', slug],
    queryFn: () => getLibrary({ data: { slug } }),
    staleTime: 60_000,
  })
