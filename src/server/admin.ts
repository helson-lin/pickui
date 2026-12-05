import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { and, count, desc, eq, gt, inArray } from 'drizzle-orm'
import { z } from 'zod'

import { db } from '#/db/index'
import { account, apiTokens, comments, favorites, libraries, mcpLogs, submissions, user } from '#/db/schema'
import type { SubmissionStatus } from '#/db/schema'
import { checkEditReview, defaultPreviewKind, reviewInput, reviewInputLoose } from '#/lib/library-input'
import type { ReviewInput } from '#/lib/library-input'
import { requireAdmin } from './session'
import {
  applyEdit,
  diffLibrary,
  editConflict,
  findDuplicates,
  publishSubmission,
  reviewFlags,
  setSubmissionStatus,
  uniqueSlug,
} from './submissions.server'
import { createToken } from './tokens.server'

const STATUSES = ['pending', 'needs_changes', 'published', 'rejected'] as const

export const getAdminCounts = createServerFn({ method: 'GET' })
  .middleware([requireAdmin])
  .handler(async () => {
    const rows = await db.select({ status: submissions.status, n: count() }).from(submissions).groupBy(submissions.status)
    const [pc] = await db.select({ n: count() }).from(comments).where(eq(comments.status, 'pending'))
    const by = Object.fromEntries(rows.map((r) => [r.status, r.n])) as Partial<Record<SubmissionStatus, number>>
    return { submissions: by, pendingComments: pc!.n }
  })

export const listSubmissionsForReview = createServerFn({ method: 'GET' })
  .middleware([requireAdmin])
  .validator(z.object({ status: z.enum(STATUSES) }))
  .handler(async ({ data }) => {
    const rows = await db
      .select({ s: submissions, tokenName: apiTokens.name })
      .from(submissions)
      .leftJoin(apiTokens, eq(apiTokens.id, submissions.tokenId))
      .where(eq(submissions.status, data.status))
      .orderBy(data.status === 'pending' ? submissions.createdAt : desc(submissions.updatedAt))
      .limit(100)

    const libIds = rows.map((r) => r.s.libraryId).filter((x): x is string => !!x)
    const libs = libIds.length ? await db.query.libraries.findMany({ where: inArray(libraries.id, libIds) }) : []
    const libById = new Map(libs.map((l) => [l.id, l]))

    return Promise.all(
      rows.map(async ({ s, tokenName }) => {
        const flags = reviewFlags(s)
        const current = s.libraryId ? (libById.get(s.libraryId) ?? null) : null
        const isEdit = s.type === 'edit'
        // 修改类提交一定会和自己对应的条目撞，不查重；改为检查提交后条目有没有又被改过
        const duplicates =
          !isEdit && (s.status === 'pending' || s.status === 'needs_changes')
            ? (await findDuplicates({ url: s.library.url, repoUrl: s.library.repoUrl ?? undefined, query: s.library.name }, s.id)).filter(
                (d) => !(d.kind === 'submission' && d.status === 'rejected'),
              )
            : []
        for (const d of duplicates) flags.push(`疑似重复：${d.name}（${d.reason}）`)
        const conflict = isEdit && (s.status === 'pending' || s.status === 'needs_changes') && editConflict(s, current)
        if (conflict) flags.push(current ? '条目在提交后被修改过，请打回让 agent 重新提交' : '要修改的条目已经不存在')
        return {
          ...s,
          tokenName,
          flags,
          duplicates,
          conflict,
          diff: isEdit && s.before ? diffLibrary(s.before, s.library) : [],
          /** 修改类：条目当前的 slug、预览和站长专属字段（审核表单沿用） */
          current: current
            ? { slug: current.slug, preview: current.preview, previewKind: current.preview.kind, note: current.note, videoUrl: current.videoUrl, issue: current.issue }
            : null,
          publishedSlug: current?.slug ?? null,
          suggestedSlug: isEdit && current ? current.slug : await uniqueSlug(s.library.name),
          suggestedPreview: defaultPreviewKind(s.library.uses, s.library.kind ?? 'library'),
        }
      }),
    )
  })

export type ReviewItem = Awaited<ReturnType<typeof listSubmissionsForReview>>[number]

export const approveSubmission = createServerFn({ method: 'POST' })
  .middleware([requireAdmin])
  .validator(z.object({ id: z.uuid(), review: reviewInputLoose }))
  .handler(async ({ data }) => {
    const s = await db.query.submissions.findFirst({ where: eq(submissions.id, data.id), columns: { type: true, libraryId: true } })
    if (!s) throw new Error('提交不存在')
    if (s.type !== 'edit') {
      const r = reviewInput.safeParse(data.review)
      if (!r.success) throw new Error(r.error.issues.map((i) => `${i.path.join('.')}：${i.message}`).join('；'))
      return publishSubmission(data.id, r.data)
    }
    // 修改类：只校验和条目当前值不同的字段
    const lib = s.libraryId ? await db.query.libraries.findFirst({ where: eq(libraries.id, s.libraryId) }) : null
    if (!lib) throw new Error('要修改的条目已经不存在')
    const r = checkEditReview(data.review, { ...lib, previewKind: lib.preview.kind })
    if (!r.success) throw new Error(r.issues.map((i) => `${i.path.join('.')}：${i.message}`).join('；'))
    return applyEdit(data.id, r.data)
  })

/** 批量通过：只处理没有任何问题标记的提交，字段按提交内容原样上线 */
export const batchApprove = createServerFn({ method: 'POST' })
  .middleware([requireAdmin])
  .validator(z.object({ ids: z.array(z.uuid()).min(1).max(50) }))
  .handler(async ({ data }) => {
    // 修改类提交每条都要人工看差异，不参与批量通过
    const rows = await db.query.submissions.findMany({
      where: and(inArray(submissions.id, data.ids), eq(submissions.status, 'pending'), eq(submissions.type, 'new')),
    })
    const done: string[] = []
    const skipped: Array<{ name: string; reason: string }> = []
    for (const s of rows) {
      const flags = reviewFlags(s)
      const dups = await findDuplicates({ url: s.library.url, repoUrl: s.library.repoUrl ?? undefined, query: s.library.name }, s.id)
      if (flags.length || dups.some((d) => d.reason.includes('相同'))) {
        skipped.push({ name: s.library.name, reason: flags[0] ?? '疑似重复' })
        continue
      }
      const l = s.library
      const review: ReviewInput = {
        slug: await uniqueSlug(l.name),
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
        tags: l.tags ?? [],
        componentCount: l.componentCount ?? null,
        fitFor: l.fitFor ?? null,
        caveat: l.caveat ?? null,
        caveatSource: l.caveatSource ?? null,
        previewKind: defaultPreviewKind(l.uses, l.kind ?? 'library'),
        note: null,
        videoUrl: null,
        issue: null,
      }
      const parsed = reviewInput.safeParse(review)
      if (!parsed.success) {
        skipped.push({ name: l.name, reason: parsed.error.issues[0]?.message ?? '字段不完整' })
        continue
      }
      await publishSubmission(s.id, parsed.data)
      done.push(l.name)
    }
    return { done, skipped }
  })

export const sendBackSubmission = createServerFn({ method: 'POST' })
  .middleware([requireAdmin])
  .validator(z.object({ id: z.uuid(), status: z.enum(['needs_changes', 'rejected']), note: z.string().trim().min(2, '请写明原因').max(500) }))
  .handler(async ({ data }) => {
    await setSubmissionStatus(data.id, data.status, data.note)
    return { ok: true }
  })

// ---------------------------------------------------------------------------
// 评论审核

export const listPendingComments = createServerFn({ method: 'GET' })
  .middleware([requireAdmin])
  .handler(async () =>
    db
      .select({
        id: comments.id,
        body: comments.body,
        createdAt: comments.createdAt,
        librarySlug: libraries.slug,
        libraryName: libraries.name,
        userName: user.name,
        userHandle: user.handle,
        userCreatedAt: user.createdAt,
      })
      .from(comments)
      .innerJoin(libraries, eq(libraries.id, comments.libraryId))
      .innerJoin(user, eq(user.id, comments.userId))
      .where(eq(comments.status, 'pending'))
      .orderBy(comments.createdAt)
      .limit(200),
  )

export const moderateComments = createServerFn({ method: 'POST' })
  .middleware([requireAdmin])
  .validator(z.object({ ids: z.array(z.uuid()).min(1).max(200), action: z.enum(['approve', 'hide']) }))
  .handler(async ({ data }) => {
    await db
      .update(comments)
      .set({ status: data.action === 'approve' ? 'visible' : 'hidden' })
      .where(and(inArray(comments.id, data.ids), eq(comments.status, 'pending')))
    return { ok: true }
  })

// ---------------------------------------------------------------------------
// Token

export const listTokens = createServerFn({ method: 'GET' })
  .middleware([requireAdmin])
  .handler(async () => {
    const weekAgo = new Date(Date.now() - 7 * 86400_000)
    const tokens = await db
      .select({
        id: apiTokens.id,
        name: apiTokens.name,
        prefix: apiTokens.prefix,
        role: apiTokens.role,
        createdAt: apiTokens.createdAt,
        lastUsedAt: apiTokens.lastUsedAt,
        revokedAt: apiTokens.revokedAt,
      })
      .from(apiTokens)
      .orderBy(desc(apiTokens.createdAt))
    const usage = await db
      .select({ tokenId: mcpLogs.tokenId, n: count() })
      .from(mcpLogs)
      .where(gt(mcpLogs.createdAt, weekAgo))
      .groupBy(mcpLogs.tokenId)
    const subs = await db
      .select({ tokenId: submissions.tokenId, status: submissions.status, n: count() })
      .from(submissions)
      .groupBy(submissions.tokenId, submissions.status)
    return tokens.map((t) => {
      const mine = subs.filter((s) => s.tokenId === t.id)
      const total = mine.reduce((a, s) => a + s.n, 0)
      const published = mine.find((s) => s.status === 'published')?.n ?? 0
      const decided = mine.filter((s) => s.status === 'published' || s.status === 'rejected').reduce((a, s) => a + s.n, 0)
      return {
        ...t,
        callsLast7d: usage.find((u) => u.tokenId === t.id)?.n ?? 0,
        submissions: total,
        passRate: decided ? Math.round((published / decided) * 100) : null,
      }
    })
  })

export const createApiToken = createServerFn({ method: 'POST' })
  .middleware([requireAdmin])
  .validator(z.object({ name: z.string().trim().min(1, '请起个名字').max(40) }))
  .handler(async ({ data, context }) => createToken(context.viewer.id, data.name, 'owner'))

export const revokeApiToken = createServerFn({ method: 'POST' })
  .middleware([requireAdmin])
  .validator(z.object({ id: z.uuid() }))
  .handler(async ({ data }) => {
    await db.update(apiTokens).set({ revokedAt: new Date() }).where(eq(apiTokens.id, data.id))
    return { ok: true }
  })

export const recentMcpLogs = createServerFn({ method: 'GET' })
  .middleware([requireAdmin])
  .handler(async () =>
    db
      .select({ id: mcpLogs.id, tool: mcpLogs.tool, ok: mcpLogs.ok, summary: mcpLogs.summary, createdAt: mcpLogs.createdAt, tokenName: apiTokens.name })
      .from(mcpLogs)
      .leftJoin(apiTokens, eq(apiTokens.id, mcpLogs.tokenId))
      .orderBy(desc(mcpLogs.createdAt))
      .limit(30),
  )

export const listAdminUsers = createServerFn({ method: 'GET' })
  .middleware([requireAdmin])
  .handler(async () => {
    const now = Date.now()
    const dayAgo = new Date(now - 24 * 60 * 60 * 1000)
    const weekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000)

    const [users, favRows, commentRows, subRows, accRows] = await Promise.all([
      db
        .select({
          id: user.id,
          name: user.name,
          email: user.email,
          emailVerified: user.emailVerified,
          image: user.image,
          handle: user.handle,
          role: user.role,
          createdAt: user.createdAt,
        })
        .from(user)
        .orderBy(desc(user.createdAt))
        .limit(200),
      db.select({ userId: favorites.userId, n: count() }).from(favorites).groupBy(favorites.userId),
      db.select({ userId: comments.userId, n: count() }).from(comments).groupBy(comments.userId),
      db.select({ userId: submissions.submittedBy, n: count() }).from(submissions).groupBy(submissions.submittedBy),
      db.select({ userId: account.userId, providerId: account.providerId }).from(account),
    ])

    const favByUser = new Map(favRows.map((r) => [r.userId, r.n]))
    const commentByUser = new Map(commentRows.map((r) => [r.userId, r.n]))
    const subByUser = new Map(subRows.filter((r) => r.userId).map((r) => [r.userId!, r.n]))
    const providersByUser = new Map<string, string[]>()
    for (const a of accRows) {
      const list = providersByUser.get(a.userId) ?? []
      if (!list.includes(a.providerId)) list.push(a.providerId)
      providersByUser.set(a.userId, list)
    }

    const items = users.map((u) => ({
      ...u,
      providers: providersByUser.get(u.id) ?? [],
      favorites: favByUser.get(u.id) ?? 0,
      comments: commentByUser.get(u.id) ?? 0,
      submissions: subByUser.get(u.id) ?? 0,
    }))

    return {
      summary: {
        total: items.length,
        last7d: items.filter((u) => new Date(u.createdAt) >= weekAgo).length,
        last24h: items.filter((u) => new Date(u.createdAt) >= dayAgo).length,
        verified: items.filter((u) => u.emailVerified).length,
      },
      users: items,
    }
  })

export const adminCountsQuery = () => queryOptions({ queryKey: ['admin', 'counts'], queryFn: () => getAdminCounts() })
export const reviewQueueQuery = (status: SubmissionStatus) =>
  queryOptions({ queryKey: ['admin', 'submissions', status], queryFn: () => listSubmissionsForReview({ data: { status } }) })
export const pendingCommentsQuery = () => queryOptions({ queryKey: ['admin', 'comments'], queryFn: () => listPendingComments() })
export const adminUsersQuery = () => queryOptions({ queryKey: ['admin', 'users'], queryFn: () => listAdminUsers() })
export const tokensQuery = () => queryOptions({ queryKey: ['admin', 'tokens'], queryFn: () => listTokens() })
export const mcpLogsQuery = () => queryOptions({ queryKey: ['admin', 'logs'], queryFn: () => recentMcpLogs() })
