import { sql } from 'drizzle-orm'
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core'

import type {
  Framework,
  Kind,
  PreviewKind,
  Price,
  Styling,
  Use,
} from '#/lib/taxonomy'

/** 条目的多语言翻译（目前重点存 en，缺省回退中文主字段） */
export type LibraryTranslation = {
  tagline?: string
  note?: string | null
  fitFor?: string | null
  caveat?: string | null
  tags?: string[]
}

export type LibraryTranslations = Partial<Record<'en', LibraryTranslation>>

/** 卡片预览：现在用手绘示意（kind + 配色），之后可换成真实截图 image */
export type Preview = {
  kind: PreviewKind
  theme?: Record<string, string>
  image?: string
}

export const libraries = pgTable('libraries', {
  id: uuid().primaryKey().defaultRandom(),
  slug: text().notNull().unique(),
  name: text().notNull(),
  /** 组件库，或某类工具（背景、图标、配色……） */
  kind: text().$type<Kind>().notNull().default('library'),
  url: text().notNull(),
  repoUrl: text('repo_url'),
  frameworks: text().array().$type<Framework[]>().notNull(),
  styling: text()
    .array()
    .$type<Styling[]>()
    .notNull()
    .default(sql`'{}'::text[]`),
  primitives: text(),
  price: text().$type<Price>().notNull(),
  license: text(),
  uses: text().array().$type<Use[]>().notNull(),
  tagline: text().notNull(),
  tags: text().array().notNull().default(sql`'{}'::text[]`),
  componentCount: integer('component_count'),
  preview: jsonb().$type<Preview>().notNull(),
  /** 选型短评：适合谁 / 什么场景 */
  fitFor: text('fit_for'),
  /** 选型短评：风险或不适合的情况；没有就留空 */
  caveat: text(),
  /** 风险备注的证据链接 */
  caveatSource: text('caveat_source'),
  /** 风险备注最近一次审核通过的时间，前台显示「核实于」 */
  caveatCheckedAt: timestamp('caveat_checked_at', { withTimezone: true }),
  // 以下三个字段只有站长能填
  note: text(),
  videoUrl: text('video_url'),
  issue: integer(),
  /** 多语言翻译（JSONB，如 { en: { tagline, note, fitFor, caveat, tags } }） */
  translations: jsonb('translations')
    .$type<LibraryTranslations>()
    .notNull()
    .default(sql`'{}'::jsonb`),
  status: text().$type<'published' | 'hidden'>().notNull().default('published'),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
})

export type Library = typeof libraries.$inferSelect
export type NewLibrary = typeof libraries.$inferInsert

// ---------------------------------------------------------------------------
// 账号（Better Auth 标准表 + 自定义字段）

const ts = (name: string) =>
  timestamp(name, { withTimezone: true }).notNull().defaultNow()

export const user = pgTable('user', {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text(),
  createdAt: ts('created_at'),
  updatedAt: ts('updated_at'),
  // 自定义字段
  handle: text().unique(),
  bio: text(),
  website: text(),
  role: text().$type<'user' | 'admin'>().notNull().default('user'),
  favoritesPublic: boolean('favorites_public').notNull().default(true),
})

export const session = pgTable('session', {
  id: text().primaryKey(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  token: text().notNull().unique(),
  createdAt: ts('created_at'),
  updatedAt: ts('updated_at'),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
})

export const account = pgTable('account', {
  id: text().primaryKey(),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
  refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
  scope: text(),
  password: text(),
  createdAt: ts('created_at'),
  updatedAt: ts('updated_at'),
})

export const verification = pgTable('verification', {
  id: text().primaryKey(),
  identifier: text().notNull(),
  value: text().notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: ts('created_at'),
  updatedAt: ts('updated_at'),
})

export type User = typeof user.$inferSelect

// ---------------------------------------------------------------------------
// 收藏、评论、点赞

export const favorites = pgTable(
  'favorites',
  {
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    libraryId: uuid('library_id')
      .notNull()
      .references(() => libraries.id, { onDelete: 'cascade' }),
    createdAt: ts('created_at'),
  },
  (t) => [primaryKey({ columns: [t.userId, t.libraryId] })],
)

export const comments = pgTable(
  'comments',
  {
    id: uuid().primaryKey().defaultRandom(),
    libraryId: uuid('library_id')
      .notNull()
      .references(() => libraries.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    /** 只支持一层回复：回复的 parentId 指向顶层评论 */
    parentId: uuid('parent_id'),
    body: text().notNull(),
    /** visible 公开；pending 含链接等，待审核，仅作者可见；hidden 被删除或屏蔽 */
    status: text().$type<'visible' | 'pending' | 'hidden'>().notNull().default('visible'),
    pinned: boolean().notNull().default(false),
    createdAt: ts('created_at'),
  },
  (t) => [index('comments_library_idx').on(t.libraryId, t.createdAt), index('comments_user_idx').on(t.userId)],
)

export const commentLikes = pgTable(
  'comment_likes',
  {
    commentId: uuid('comment_id')
      .notNull()
      .references(() => comments.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    createdAt: ts('created_at'),
  },
  (t) => [primaryKey({ columns: [t.commentId, t.userId] })],
)

// ---------------------------------------------------------------------------
// MCP 提交、Token、调用日志

/** agent 提交的组件库字段（PRD「数据模型」里 agent 可填的部分） */
export type SubmittedLibrary = {
  name: string
  /** 缺省视为 library（旧提交没有这个字段） */
  kind?: Kind
  url: string
  repoUrl?: string | null
  frameworks: Framework[]
  styling?: Styling[]
  primitives?: string | null
  price: Price
  license?: string | null
  uses?: Use[]
  tagline?: string | null
  tags?: string[]
  componentCount?: number | null
  fitFor?: string | null
  caveat?: string | null
  caveatSource?: string | null
  translations?: LibraryTranslations
}

export type SubmissionSource = {
  field: string
  url: string
  quote: string
  /** 服务端到来源页面里核对摘录的结果；null = 没能打开页面 */
  verified?: boolean | null
}

export type InspectResult = {
  url: string
  reachable: boolean
  status?: number
  title?: string | null
  description?: string | null
  image?: string | null
  github?: {
    repo: string
    stars: number
    license: string | null
    pushedAt: string | null
    archived: boolean
  } | null
  error?: string
}

export type SubmissionStatus = 'pending' | 'needs_changes' | 'published' | 'rejected'

export const apiTokens = pgTable('api_tokens', {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
  /** sha256(token)，原文只在创建时显示一次 */
  tokenHash: text('token_hash').notNull().unique(),
  prefix: text().notNull(),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  role: text().$type<'owner' | 'contributor'>().notNull().default('owner'),
  lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  createdAt: ts('created_at'),
})

export const submissions = pgTable(
  'submissions',
  {
    id: uuid().primaryKey().defaultRandom(),
    type: text().$type<'new' | 'edit'>().notNull().default('new'),
    status: text().$type<SubmissionStatus>().notNull().default('pending'),
    tokenId: uuid('token_id').references(() => apiTokens.id, { onDelete: 'set null' }),
    submittedBy: text('submitted_by').references(() => user.id, { onDelete: 'set null' }),
    /** 规范化后的官网地址，用于查重 */
    urlKey: text('url_key').notNull(),
    /** 新收录：提交的字段；修改（type='edit'）：修改后的完整字段 */
    library: jsonb().$type<SubmittedLibrary>().notNull(),
    /** 只有 type='edit' 才有：提交时条目的字段，审核页用来对比 */
    before: jsonb().$type<SubmittedLibrary | null>(),
    /** 只有 type='edit' 才有：提交时条目的 updatedAt，用来发现提交后条目又被改过 */
    baseUpdatedAt: timestamp('base_updated_at', { withTimezone: true }),
    sources: jsonb().$type<SubmissionSource[]>().notNull().default(sql`'[]'::jsonb`),
    inspect: jsonb().$type<InspectResult | null>(),
    noteToReviewer: text('note_to_reviewer'),
    /** 提交时附的截图路径（/uploads/submissions/*.webp），上线后作为卡片预览图 */
    screenshot: text(),
    reviewNote: text('review_note'),
    version: integer().notNull().default(1),
    libraryId: uuid('library_id').references(() => libraries.id, { onDelete: 'set null' }),
    createdAt: ts('created_at'),
    updatedAt: ts('updated_at'),
  },
  (t) => [index('submissions_status_idx').on(t.status, t.createdAt), index('submissions_url_key_idx').on(t.urlKey)],
)

export type Submission = typeof submissions.$inferSelect

export const mcpLogs = pgTable(
  'mcp_logs',
  {
    id: uuid().primaryKey().defaultRandom(),
    tokenId: uuid('token_id').references(() => apiTokens.id, { onDelete: 'set null' }),
    tool: text().notNull(),
    summary: text(),
    ok: boolean().notNull(),
    createdAt: ts('created_at'),
  },
  (t) => [index('mcp_logs_created_idx').on(t.createdAt)],
)

/** 站点级设置（键值对）。目前只有 current_episode：前台展示的「本期」 */
export const siteSettings = pgTable('site_settings', {
  key: text().primaryKey(),
  value: jsonb().notNull(),
  updatedAt: ts('updated_at'),
})
