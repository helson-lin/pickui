// 提交与审核的核心逻辑。只在服务端调用（MCP 路由、审核后台的服务端函数）。
import { and, desc, eq, ilike, inArray, ne, or, sql } from 'drizzle-orm'

import { db } from '#/db/index'
import { libraries, submissions } from '#/db/schema'
import type { Library, Submission, SubmissionSource, SubmittedLibrary } from '#/db/schema'
import { FIELDS_NEED_SOURCE, slugify, urlKey } from '#/lib/library-input'
import type { EditPatchInput, LibraryInput, ReviewInput } from '#/lib/library-input'
import { notifyLibraryChanged } from './indexing.server'
import { inspectUrl, parseGithubRepo, verifySources } from './mcp/inspect.server'

export function toSubmitted(i: LibraryInput): SubmittedLibrary {
  return {
    name: i.name,
    kind: i.kind ?? 'library',
    url: i.url,
    repoUrl: i.repo_url ?? null,
    frameworks: i.frameworks,
    styling: i.styling ?? [],
    primitives: i.primitives ?? null,
    price: i.price,
    license: i.license ?? null,
    uses: i.uses ?? [],
    tagline: i.tagline ?? null,
    tags: i.tags ?? [],
    componentCount: i.component_count ?? null,
    fitFor: i.fit_for ?? null,
    caveat: i.caveat ?? null,
    caveatSource: i.caveat_source ?? null,
    translations: i.translations,
  }
}

/** SubmittedLibrary → MCP 输入的蛇形字段（update_submission 合并 patch 用） */
export function fromSubmitted(l: SubmittedLibrary): LibraryInput {
  return {
    name: l.name,
    kind: l.kind ?? 'library',
    url: l.url,
    repo_url: l.repoUrl ?? null,
    frameworks: l.frameworks,
    styling: l.styling,
    primitives: l.primitives ?? null,
    price: l.price,
    license: l.license ?? null,
    uses: l.uses,
    tagline: l.tagline ?? null,
    tags: l.tags,
    component_count: l.componentCount ?? null,
    fit_for: l.fitFor ?? null,
    caveat: l.caveat ?? null,
    caveat_source: l.caveatSource ?? null,
    translations: l.translations,
  }
}

/** 已上线条目 → 提交字段，用作修改的「修改前」快照 */
export function libraryToSubmitted(l: Library): SubmittedLibrary {
  return {
    name: l.name,
    kind: l.kind,
    url: l.url,
    repoUrl: l.repoUrl,
    frameworks: l.frameworks,
    styling: l.styling,
    primitives: l.primitives,
    price: l.price,
    license: l.license,
    uses: l.uses,
    tagline: l.tagline,
    tags: l.tags,
    componentCount: l.componentCount,
    fitFor: l.fitFor,
    caveat: l.caveat,
    caveatSource: l.caveatSource,
    translations: l.translations,
  }
}

const SUBMITTED_KEYS = [
  'name', 'kind', 'url', 'repoUrl', 'frameworks', 'styling', 'primitives', 'price', 'license',
  'uses', 'tagline', 'tags', 'componentCount', 'fitFor', 'caveat', 'caveatSource', 'translations',
] as const satisfies ReadonlyArray<keyof SubmittedLibrary>

const norm = (v: unknown) => JSON.stringify(v ?? null)

/** 修改前后不同的字段 */
export function diffLibrary(before: SubmittedLibrary, after: SubmittedLibrary) {
  return SUBMITTED_KEYS.filter((k) => norm(before[k]) !== norm(after[k])).map((field) => ({
    field,
    before: before[field] ?? null,
    after: after[field] ?? null,
  }))
}

export type DuplicateMatch = {
  kind: 'library' | 'submission'
  id: string
  name: string
  slug?: string
  status: string
  reason: string
}

/**
 * 查重：已收录的组件库 + 待审核 / 待修改的提交。
 * `submissionOwnerId` 控制提交部分的可见范围：传 null 完全不查提交（匿名调用），
 * 传用户 id 只看这个用户自己的提交，不传（内部调用）看全部。
 */
export async function findDuplicates(
  q: { query?: string; url?: string; repoUrl?: string },
  excludeSubmissionId?: string,
  opts: { submissionOwnerId?: string | null } = {},
) {
  const key = q.url ? urlKey(q.url) : null
  const repo = parseGithubRepo(q.repoUrl)
  const name = q.query?.trim()
  const out: DuplicateMatch[] = []

  const libs = await db.query.libraries.findMany({
    where: or(
      ...(name ? [ilike(libraries.name, `%${name.replace(/[%_]/g, '')}%`)] : []),
      ...(repo ? [ilike(libraries.repoUrl, `%github.com/${repo}%`)] : []),
      ...(key ? [ilike(libraries.url, `%${key.split('/')[0]}%`)] : []),
    ),
    columns: { id: true, slug: true, name: true, url: true, repoUrl: true, status: true },
    limit: 20,
  })
  for (const l of libs) {
    const reasons = []
    if (key && urlKey(l.url) === key) reasons.push('官网地址相同')
    else if (key && urlKey(l.url).split('/')[0] === key.split('/')[0]) reasons.push('同一域名')
    if (repo && parseGithubRepo(l.repoUrl) === repo) reasons.push('仓库相同')
    if (name && l.name.toLowerCase() === name.toLowerCase()) reasons.push('名称相同')
    else if (name && l.name.toLowerCase().includes(name.toLowerCase())) reasons.push('名称相近')
    if (reasons.length) out.push({ kind: 'library', id: l.id, slug: l.slug, name: l.name, status: l.status === 'published' ? 'published' : 'hidden', reason: reasons.join('、') })
  }

  // 匿名调用不查提交队列：否则任何人都能枚举待审 / 已拒绝的条目
  if (opts.submissionOwnerId === null) return out

  const subs = await db.query.submissions.findMany({
    where: and(
      inArray(submissions.status, ['pending', 'needs_changes', 'rejected']),
      excludeSubmissionId ? ne(submissions.id, excludeSubmissionId) : undefined,
      opts.submissionOwnerId ? eq(submissions.submittedBy, opts.submissionOwnerId) : undefined,
      or(...(key ? [eq(submissions.urlKey, key)] : []), ...(name ? [sql`lower(${submissions.library}->>'name') = ${name.toLowerCase()}`] : [])),
    ),
    columns: { id: true, status: true, library: true, urlKey: true },
    orderBy: desc(submissions.createdAt),
    limit: 20,
  })
  for (const s of subs) {
    const reasons = []
    if (key && s.urlKey === key) reasons.push('官网地址相同')
    if (name && s.library.name.toLowerCase() === name.toLowerCase()) reasons.push('名称相同')
    if (reasons.length) out.push({ kind: 'submission', id: s.id, name: s.library.name, status: s.status, reason: reasons.join('、') })
  }
  return out
}

export function missingSources(
  lib: SubmittedLibrary,
  sources: SubmissionSource[],
  /** 只检查这些字段（修改时只要求改了的字段给来源）；不传就检查全部 */
  only?: ReadonlyArray<string>,
) {
  const has = (f: string) => sources.some((s) => s.field === f)
  return FIELDS_NEED_SOURCE.filter((f) => {
    if (only && !only.includes(f)) return false
    if (f === 'frameworks') return lib.frameworks.length > 0 && !has(f)
    if (f === 'component_count') return lib.componentCount != null && !has(f)
    if (f === 'price') return lib.price !== 'unknown' && !has(f)
    return !has(f)
  })
}

/** 修改提交里，库字段名 → 需要来源的输入字段名 */
const SOURCE_FIELD_OF: Partial<Record<keyof SubmittedLibrary, string>> = {
  price: 'price',
  frameworks: 'frameworks',
  componentCount: 'component_count',
}

/** 审核时需要注意的问题；没有问题的提交可以批量通过 */
export function reviewFlags(s: Pick<Submission, 'library' | 'sources' | 'inspect'> & Partial<Pick<Submission, 'type' | 'before'>>) {
  const flags: string[] = []
  const isEdit = s.type === 'edit' && s.before
  const changed = isEdit ? diffLibrary(s.before!, s.library).map((d) => d.field) : null
  if (changed && changed.length === 0) flags.push('没有实际修改')
  const only = changed ? changed.map((f) => SOURCE_FIELD_OF[f]).filter((x): x is string => !!x) : undefined
  for (const f of missingSources(s.library, s.sources, only)) flags.push(`${f} 缺少来源`)
  for (const src of s.sources) {
    if (src.verified === false) flags.push(`${src.field} 的摘录在来源页面里没找到`)
    if (src.verified == null) flags.push(`${src.field} 的来源页面打不开`)
  }
  if (s.inspect && !s.inspect.reachable) flags.push(`官网打不开：${s.inspect.error ?? s.inspect.status ?? ''}`)
  const gh = s.inspect?.github
  if (gh?.license && s.library.license && gh.license.toLowerCase() !== s.library.license.toLowerCase()) {
    flags.push(`许可证不一致：提交为 ${s.library.license}，GitHub 为 ${gh.license}`)
  }
  if (gh?.archived) flags.push('GitHub 仓库已归档')
  if (!s.library.tagline) flags.push('缺少一句话定位')
  if (!s.library.uses?.length) flags.push('缺少用途')
  if (!s.library.fitFor) flags.push('缺少适合人群（fit_for）')
  return flags
}

export async function createSubmission(input: {
  library: SubmittedLibrary
  sources: SubmissionSource[]
  screenshot?: string | null
  noteToReviewer?: string | null
  tokenId: string | null
  userId: string | null
}) {
  const key = urlKey(input.library.url)
  const dups = (await findDuplicates({ url: input.library.url, repoUrl: input.library.repoUrl ?? undefined, query: input.library.name })).filter(
    (d) => (d.kind === 'library' && d.reason.includes('相同')) || (d.kind === 'submission' && d.status !== 'rejected' && d.reason.includes('相同')),
  )
  if (dups.length) return { duplicate: dups[0]!, submission: null }

  const [inspect, sources] = await Promise.all([inspectUrl(input.library.url, input.library.repoUrl), verifySources(input.sources)])
  const library = { ...input.library, license: input.library.license ?? inspect.github?.license ?? null }
  const [row] = await db
    .insert(submissions)
    .values({
      urlKey: key,
      library,
      sources,
      inspect,
      screenshot: input.screenshot ?? null,
      noteToReviewer: input.noteToReviewer ?? null,
      tokenId: input.tokenId,
      submittedBy: input.userId,
    })
    .returning()
  return { duplicate: null, submission: row! }
}

export async function reviseSubmission(
  id: string,
  patch: Partial<SubmittedLibrary>,
  sources: SubmissionSource[] | undefined,
  note: string | null | undefined,
  screenshot: string | null = null,
) {
  const cur = await db.query.submissions.findFirst({ where: eq(submissions.id, id) })
  if (!cur) throw new Error('提交不存在')
  if (cur.status !== 'needs_changes' && cur.status !== 'pending') throw new Error(`当前状态为 ${cur.status}，不能修改`)
  const library = { ...cur.library, ...patch }
  const merged = sources ? await verifySources(sources) : cur.sources
  const inspect = patch.url || patch.repoUrl ? await inspectUrl(library.url, library.repoUrl) : cur.inspect
  const [row] = await db
    .update(submissions)
    .set({
      library,
      sources: merged,
      inspect,
      urlKey: urlKey(library.url),
      screenshot: screenshot ?? cur.screenshot,
      noteToReviewer: note ?? cur.noteToReviewer,
      status: 'pending',
      version: cur.version + 1,
      updatedAt: new Date(),
    })
    .where(eq(submissions.id, id))
    .returning()
  return row!
}

export async function uniqueSlug(base: string) {
  const root = slugify(base)
  for (let i = 0; i < 20; i++) {
    const s = i === 0 ? root : `${root}-${i + 1}`
    const hit = await db.query.libraries.findFirst({ where: eq(libraries.slug, s), columns: { id: true } })
    if (!hit) return s
  }
  return `${root}-${crypto.randomUUID().slice(0, 6)}`
}

/** 通过并上线：按站长确认后的字段写入组件库 */
export async function publishSubmission(id: string, r: ReviewInput) {
  const published = await db.transaction(async (tx) => {
    const cur = await tx.query.submissions.findFirst({ where: eq(submissions.id, id) })
    if (!cur) throw new Error('提交不存在')
    if (cur.status === 'published') throw new Error('已经上线了')
    if (cur.type === 'edit') throw new Error('这是修改提交，请用「通过并更新」')
    const slugTaken = await tx.query.libraries.findFirst({ where: eq(libraries.slug, r.slug), columns: { id: true } })
    if (slugTaken) throw new Error(`slug「${r.slug}」已被占用`)
    const [lib] = await tx
      .insert(libraries)
      .values({
        slug: r.slug,
        name: r.name,
        kind: r.kind,
        url: r.url,
        repoUrl: r.repoUrl,
        frameworks: r.frameworks,
        styling: r.styling,
        primitives: r.primitives,
        price: r.price,
        license: r.license,
        uses: r.uses,
        tagline: r.tagline,
        tags: r.tags,
        componentCount: r.componentCount,
        fitFor: r.fitFor,
        caveat: r.caveat,
        caveatSource: r.caveat ? r.caveatSource : null,
        caveatCheckedAt: r.caveat ? new Date() : null,
        // 提交里带了截图就用它做卡片图；否则退回手绘示意
        preview: cur.screenshot ? { kind: r.previewKind, image: cur.screenshot } : { kind: r.previewKind },
        note: r.note,
        videoUrl: r.videoUrl,
        issue: r.issue,
        translations: r.translations ?? cur.library.translations ?? {},
      })
      .returning({ id: libraries.id, slug: libraries.slug })
    await tx
      .update(submissions)
      .set({ status: 'published', libraryId: lib!.id, reviewNote: null, updatedAt: new Date() })
      .where(eq(submissions.id, id))
    return lib!
  })
  notifyLibraryChanged(published.slug)
  return published
}

export async function setSubmissionStatus(id: string, status: 'needs_changes' | 'rejected', reviewNote: string) {
  await db.update(submissions).set({ status, reviewNote, updatedAt: new Date() }).where(eq(submissions.id, id))
}

// ---------------------------------------------------------------------------
// 修改已上线条目：生成 type='edit' 的提交，审核通过才写入 libraries

export class EditError extends Error {}

/** agent 提交对已上线条目的修改。返回新建的提交，或已有的待审修改 */
export async function createEditSubmission(input: {
  slug: string
  patch: EditPatchInput
  sources: SubmissionSource[]
  reason: string
  screenshot?: string | null
  tokenId: string | null
  userId: string | null
}) {
  const lib = await db.query.libraries.findFirst({ where: eq(libraries.slug, input.slug) })
  if (!lib) throw new EditError(`没找到 slug 为「${input.slug}」的条目`)

  const pending = await db.query.submissions.findFirst({
    where: and(eq(submissions.type, 'edit'), eq(submissions.libraryId, lib.id), inArray(submissions.status, ['pending', 'needs_changes'])),
  })
  if (pending) return { existing: pending, submission: null }

  const before = libraryToSubmitted(lib)
  const merged = { ...fromSubmitted(before), ...input.patch }
  const after = toSubmitted(merged as LibraryInput)
  // 风险备注清空时，证据链接一并清掉
  if (!after.caveat) after.caveatSource = null
  const changes = diffLibrary(before, after)
  if (!changes.length) throw new EditError('没有修改：patch 里的值和当前条目完全一样')

  const only = changes.map((d) => SOURCE_FIELD_OF[d.field]).filter((x): x is string => !!x)
  const missing = missingSources(after, input.sources, only)
  if (missing.length) throw new EditError(`以下改动需要在 sources 里给出来源（页面地址 + 原文摘录）：${missing.join('、')}`)

  const [inspect, sources] = await Promise.all([inspectUrl(after.url, after.repoUrl), verifySources(input.sources)])
  const [row] = await db
    .insert(submissions)
    .values({
      type: 'edit',
      urlKey: urlKey(after.url),
      library: after,
      before,
      baseUpdatedAt: lib.updatedAt,
      libraryId: lib.id,
      sources,
      inspect,
      screenshot: input.screenshot ?? null,
      noteToReviewer: input.reason,
      tokenId: input.tokenId,
      submittedBy: input.userId,
    })
    .returning()
  return { existing: null, submission: row! }
}

/** 条目在修改提交之后又被改过：不能直接通过 */
export function editConflict(s: Pick<Submission, 'type' | 'baseUpdatedAt'>, current: { updatedAt: Date } | null | undefined) {
  if (s.type !== 'edit') return false
  if (!current) return true
  return !!s.baseUpdatedAt && current.updatedAt.getTime() > s.baseUpdatedAt.getTime()
}

/** 通过并更新：把站长确认后的字段写回条目。slug 不变 */
export async function applyEdit(id: string, r: ReviewInput) {
  const updated = await db.transaction(async (tx) => {
    const cur = await tx.query.submissions.findFirst({ where: eq(submissions.id, id) })
    if (!cur) throw new Error('提交不存在')
    if (cur.type !== 'edit' || !cur.libraryId) throw new Error('这不是修改提交')
    if (cur.status !== 'pending') throw new Error(`当前状态为 ${cur.status}，不能通过`)
    const lib = await tx.query.libraries.findFirst({ where: eq(libraries.id, cur.libraryId) })
    if (!lib) throw new Error('要修改的条目已经不存在')
    if (editConflict(cur, lib)) throw new Error('条目在提交后被修改过，请打回让 agent 重新提交')

    const caveatChanged = (r.caveat ?? null) !== (lib.caveat ?? null) || (r.caveatSource ?? null) !== (lib.caveatSource ?? null)
    await tx
      .update(libraries)
      .set({
        name: r.name,
        kind: r.kind,
        url: r.url,
        repoUrl: r.repoUrl,
        frameworks: r.frameworks,
        styling: r.styling,
        primitives: r.primitives,
        price: r.price,
        license: r.license,
        uses: r.uses,
        tagline: r.tagline,
        tags: r.tags,
        componentCount: r.componentCount,
        fitFor: r.fitFor,
        caveat: r.caveat,
        caveatSource: r.caveat ? r.caveatSource : null,
        caveatCheckedAt: !r.caveat ? null : caveatChanged ? new Date() : lib.caveatCheckedAt,
        preview: cur.screenshot ? { kind: r.previewKind, image: cur.screenshot } : { ...lib.preview, kind: r.previewKind },
        note: r.note,
        videoUrl: r.videoUrl,
        issue: r.issue,
        translations: r.translations ?? cur.library.translations ?? lib.translations,
        updatedAt: new Date(),
      })
      .where(eq(libraries.id, lib.id))
    await tx.update(submissions).set({ status: 'published', reviewNote: null, updatedAt: new Date() }).where(eq(submissions.id, id))
    return { id: lib.id, slug: lib.slug }
  })
  notifyLibraryChanged(updated.slug)
  return updated
}
