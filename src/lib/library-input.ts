// 组件库字段的校验规则。MCP 提交和审核后台共用（纯函数，前后端都能引用）。
import { z } from 'zod'

import { FRAMEWORKS, KINDS, PREVIEW_KINDS, PRICES, STYLING, USES, keysOf } from './taxonomy'
import type { Kind, PreviewKind, Use } from './taxonomy'

export const httpsUrl = z
  .string()
  .trim()
  .max(300)
  .url('不是有效的网址')
  .refine((v) => v.startsWith('https://'), '只接受 https 链接')

export const LIMITS = { name: 40, tagline: 24, tag: 10, tags: 4, uses: 2, sourceQuote: 300, sources: 12, note: 40, fitFor: 40, caveat: 80 } as const

/** 必须附来源的字段 */
export const FIELDS_NEED_SOURCE = ['price', 'frameworks', 'component_count'] as const

export const translationsInput = z
  .object({
    en: z
      .object({
        tagline: z.string().trim().max(120).optional(),
        note: z.string().trim().max(240).nullish(),
        fitFor: z.string().trim().max(200).nullish(),
        caveat: z.string().trim().max(280).nullish(),
        tags: z.array(z.string().trim().min(1).max(32)).max(LIMITS.tags).optional(),
      })
      .optional(),
  })
  .optional()
  .describe('可选英文翻译（en.tagline / en.tags / en.fitFor / en.caveat），供英文站展示')

export const libraryFields = {
  name: z.string().trim().min(1).max(LIMITS.name).describe(`组件库名称，≤ ${LIMITS.name} 字`),
  kind: z
    .enum(keysOf(KINDS))
    .optional()
    .describe('类型：拿来就用的 UI 组件集合填 library（哪怕全是动效组件）；动画引擎、背景生成器、图标集、配色、字体工具按对应类型填；默认 library'),
  url: httpsUrl.describe('官网或文档首页，https'),
  repo_url: httpsUrl.nullish().describe('代码仓库地址（GitHub 等），没有就留空'),
  frameworks: z.array(z.enum(keysOf(FRAMEWORKS))).max(5).describe('支持的框架，用 get_taxonomy 里的值；组件库至少 1 个，和框架无关的工具可以为空'),
  styling: z.array(z.enum(keysOf(STYLING))).max(4).optional().describe('样式方案'),
  primitives: z.string().trim().max(40).nullish().describe('底层原语，如 Radix、Base UI；没有就留空'),
  price: z.enum(keysOf(PRICES)).describe('定价；拿不准填 unknown'),
  license: z.string().trim().max(40).nullish().describe('许可证 SPDX 标识，如 MIT；拿不准留空'),
  uses: z.array(z.enum(keysOf(USES))).min(1).max(LIMITS.uses).optional().describe('最适合的用途，1–2 个'),
  tagline: z.string().trim().max(LIMITS.tagline).nullish().describe(`一句话说清用它做什么，≤ ${LIMITS.tagline} 字`),
  tags: z.array(z.string().trim().min(1).max(LIMITS.tag)).max(LIMITS.tags).optional().describe(`特色标签 2–4 个，每个 ≤ ${LIMITS.tag} 字`),
  component_count: z.number().int().min(1).max(10000).nullish().describe('组件数量；拿不准留空'),
  fit_for: z.string().trim().max(LIMITS.fitFor).nullish().describe(`选型短评·适合谁 / 什么场景，≤ ${LIMITS.fitFor} 字`),
  caveat: z.string().trim().max(LIMITS.caveat).nullish().describe(`选型短评·风险或不适合的情况，≤ ${LIMITS.caveat} 字；没有就留空。填了必须给 caveat_source`),
  caveat_source: httpsUrl.nullish().describe('风险备注的证据链接（GitHub issue、公告、文档等）'),
  translations: translationsInput,
}

type LibraryShape = {
  kind?: Kind | null
  frameworks?: unknown[] | null
  caveat?: string | null
  caveat_source?: string | null
  caveatSource?: string | null
}

/** 跨字段规则：组件库至少一个框架；填了风险备注必须附证据链接 */
export function checkLibraryRules(v: LibraryShape, ctx: z.RefinementCtx) {
  if ((v.kind ?? 'library') === 'library' && v.frameworks && v.frameworks.length === 0) {
    ctx.addIssue({ code: 'custom', path: ['frameworks'], message: '组件库至少选一个框架' })
  }
  if (v.caveat && !(v.caveat_source ?? v.caveatSource)) {
    ctx.addIssue({ code: 'custom', path: ['caveatSource' in v ? 'caveatSource' : 'caveat_source'], message: '填了风险备注，需要附证据链接' })
  }
}

/** 只检查跨字段规则（不检查单字段长度）：修改已上线条目时用，避免旧数据超长挡住无关的修改 */
export const libraryRulesOnly = z.custom<LibraryShape>((v) => typeof v === 'object' && v !== null).superRefine(checkLibraryRules)

export const libraryObject = z.object(libraryFields)
export const libraryInput = libraryObject.superRefine(checkLibraryRules)
export type LibraryInput = z.infer<typeof libraryInput>

/** 修改已上线条目：只传要改的字段；官网地址不能改（查重依赖它） */
export const editPatchInput = libraryObject.omit({ url: true }).partial()
export type EditPatchInput = z.infer<typeof editPatchInput>

export const sourceInput = z.object({
  field: z.string().trim().min(1).max(40).describe('这条来源支撑的字段名，如 price'),
  url: httpsUrl.describe('来源页面'),
  quote: z.string().trim().min(3).max(LIMITS.sourceQuote).describe('页面上的原文摘录，用于核对'),
})

/** 审核后台：站长可以改所有字段，外加只有站长能填的字段 */
const reviewObject = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'slug 只能用小写字母、数字和连字符'),
  name: libraryFields.name,
  kind: z.enum(keysOf(KINDS)),
  url: httpsUrl,
  repoUrl: httpsUrl.nullable(),
  frameworks: z.array(z.enum(keysOf(FRAMEWORKS))).max(5),
  styling: z.array(z.enum(keysOf(STYLING))).max(4),
  primitives: z.string().trim().max(40).nullable(),
  price: libraryFields.price,
  license: z.string().trim().max(40).nullable(),
  uses: z.array(z.enum(keysOf(USES))).min(1, '至少选一个用途').max(LIMITS.uses),
  tagline: z.string().trim().min(1, '请填写一句话定位').max(LIMITS.tagline),
  tags: z.array(z.string().trim().min(1).max(LIMITS.tag)).max(LIMITS.tags),
  componentCount: z.number().int().min(1).max(10000).nullable(),
  fitFor: z.string().trim().max(LIMITS.fitFor).nullable(),
  caveat: z.string().trim().max(LIMITS.caveat).nullable(),
  caveatSource: httpsUrl.nullable(),
  previewKind: z.enum(PREVIEW_KINDS),
  note: z.string().trim().max(LIMITS.note).nullable(),
  videoUrl: z.string().trim().max(300).nullable(),
  issue: z.number().int().min(1).max(100000).nullable(),
  translations: translationsInput,
})
export const reviewInput = reviewObject.superRefine(checkLibraryRules)
export type ReviewInput = z.infer<typeof reviewInput>

/** 修改类提交的宽松版：长度上限放宽到足以容纳存量数据，真正的上限由 checkEditReview 只对改动字段检查 */
export const reviewInputLoose = reviewObject
  .extend({
    name: z.string().trim().min(1).max(200),
    tagline: z.string().trim().min(1, '请填写一句话定位').max(200),
    tags: z.array(z.string().trim().min(1).max(100)).max(20),
    note: z.string().trim().max(1000).nullable(),
  })
  .superRefine(checkLibraryRules)

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

/**
 * 审核修改类提交：字段规则只用在「和条目当前值不同」的字段上。
 * 存量数据可能超出现在的长度限制，没改的字段不该挡住无关修改。
 */
export function checkEditReview(review: unknown, current: Record<string, unknown>) {
  const loose = reviewInputLoose.safeParse(review)
  if (!loose.success) return { success: false as const, issues: loose.error.issues }
  const issues: z.core.$ZodIssue[] = []
  for (const [key, schema] of Object.entries(reviewObject.shape)) {
    const v = (loose.data as Record<string, unknown>)[key]
    if (key in current && same(v, current[key])) continue
    const r = (schema as z.ZodType).safeParse(v)
    if (!r.success) for (const i of r.error.issues) issues.push({ ...i, path: [key, ...i.path] })
  }
  return issues.length ? { success: false as const, issues } : { success: true as const, data: loose.data as ReviewInput }
}

export function slugify(name: string) {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 50) || 'lib'
  )
}

/** 按类型和用途给一个默认预览样式；站长可在审核时改 */
export function defaultPreviewKind(uses: Use[] = [], kind: Kind = 'library'): PreviewKind {
  if (kind === 'background') return 'glow'
  if (kind !== 'library') return 'theme'
  if (uses.includes('ai')) return 'chat'
  if (uses.includes('motion')) return 'micro'
  if (uses.includes('landing')) return 'hero'
  if (uses.includes('admin')) return 'admin'
  return 'form'
}

/** 规范化官网地址用于查重：小写域名、去掉 www、查询参数、结尾斜杠 */
export function urlKey(url: string) {
  try {
    const u = new URL(url)
    const host = u.hostname.toLowerCase().replace(/^www\./, '')
    const path = u.pathname.replace(/\/+$/, '').toLowerCase()
    return host + path
  } catch {
    return url.toLowerCase()
  }
}
