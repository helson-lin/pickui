// SEO / GEO 体检：找出哪些条目的字段会拖累搜索效果，并告诉 agent 用哪个工具去补。
// 规则刻意保持简单可解释：每条问题都对应一个能直接修的字段。
import type { Library } from '#/db/schema'
import { LIMITS } from '#/lib/library-input'
import { librarySeo } from '#/lib/seo'
import { TOPICS, TOPIC_MIN_ITEMS, topicItems } from '#/lib/topics'

type Fix = 'propose_edit' | 'upload_screenshot + propose_edit' | 'update_owner_fields'
export type AuditIssue = { field: string; severity: 'high' | 'medium' | 'low'; problem: string; fix: Fix }

/** 搜索结果里中文标题大约显示 30–40 个字，超出会被截断 */
const TITLE_MAX = 40
const DESC_MIN = 40
const TAGLINE_MIN = 8

const libSeo = (l: Library) => librarySeo({ ...l, image: l.preview.image ?? null })

export function auditLibrary(l: Library): AuditIssue[] {
  const issues: AuditIssue[] = []
  const seo = libSeo(l)
  if (l.tagline.length < TAGLINE_MIN)
    issues.push({ field: 'tagline', severity: 'high', problem: `一句话定位只有 ${l.tagline.length} 字，它就是搜索结果里的标题和摘要；写清「用它做什么 + 特点」，≤ ${LIMITS.tagline} 字`, fix: 'propose_edit' })
  if (!l.fitFor)
    issues.push({ field: 'fit_for', severity: 'high', problem: '缺少「适合谁 / 什么场景」，description 和专题页速览会少一句关键信息', fix: 'propose_edit' })
  if (!l.preview.image)
    issues.push({ field: 'screenshot', severity: 'high', problem: '没有真实截图：分享卡片和搜索结果只能用站点默认图', fix: 'upload_screenshot + propose_edit' })
  if (!l.note)
    issues.push({ field: 'note', severity: 'medium', problem: '没有博主点评：结构化数据里缺少 Review，AI 答案引擎更愿意引用有明确评价的页面', fix: 'update_owner_fields' })
  if (!l.license)
    issues.push({ field: 'license', severity: 'medium', problem: '许可证为空，「能不能商用」是选型时最常被问的问题', fix: 'propose_edit' })
  if (l.tags.length < 2)
    issues.push({ field: 'tags', severity: 'low', problem: `只有 ${l.tags.length} 个特色标签，建议 2–${LIMITS.tags} 个`, fix: 'propose_edit' })
  if (l.kind === 'library' && !l.componentCount)
    issues.push({ field: 'component_count', severity: 'low', problem: '缺少组件数（需要在 sources 里给出来源）', fix: 'propose_edit' })
  if (l.uses.length === 0)
    issues.push({ field: 'uses', severity: 'medium', problem: '没有用途，进不了任何用途专题页', fix: 'propose_edit' })
  if (seo.title.length > TITLE_MAX)
    issues.push({ field: 'tagline', severity: 'low', problem: `页面标题 ${seo.title.length} 字，搜索结果里会被截断；缩短 tagline 可以改善`, fix: 'propose_edit' })
  if (seo.description.length < DESC_MIN)
    issues.push({ field: 'fit_for', severity: 'low', problem: `页面描述只有 ${seo.description.length} 字，补充 fit_for 能让它更完整`, fix: 'propose_edit' })
  if (!l.translations?.en?.tagline)
    issues.push({ field: 'translations.en', severity: 'medium', problem: '缺少英文翻译（translations.en.tagline）：/en 详情页与 /en/llms.txt 会回退到中文，影响海外搜索与英文 AI 引用', fix: 'propose_edit' })
  return issues
}

const RANK = { high: 3, medium: 2, low: 1 } as const

export function auditAll(libs: Library[], siteUrl: string) {
  const items = libs
    .map((l) => ({ slug: l.slug, name: l.name, page: `${siteUrl}/lib/${l.slug}`, issues: auditLibrary(l) }))
    .filter((x) => x.issues.length)
    .sort((a, b) => b.issues.reduce((s, i) => s + RANK[i.severity], 0) - a.issues.reduce((s, i) => s + RANK[i.severity], 0))
  const topics = TOPICS.map((t) => {
    const n = topicItems(t, libs).length
    return { slug: t.slug, name: t.name, page: `${siteUrl}/topics/${t.slug}`, items: n, indexed: n >= TOPIC_MIN_ITEMS }
  })
  const fieldCounts: Record<string, number> = {}
  for (const x of items) for (const i of x.issues) fieldCounts[i.field] = (fieldCounts[i.field] ?? 0) + 1
  return {
    summary: {
      published: libs.length,
      with_issues: items.length,
      by_field: fieldCounts,
      thin_topics: topics.filter((t) => !t.indexed).map((t) => t.name),
    },
    libraries: items,
    topics,
  }
}

export function auditOne(l: Library, libs: Library[], siteUrl: string) {
  const seo = libSeo(l)
  return {
    slug: l.slug,
    name: l.name,
    page: `${siteUrl}/lib/${l.slug}`,
    seo: { title: seo.title, title_length: seo.title.length, description: seo.description, description_length: seo.description.length },
    topics: TOPICS.filter((t) => t.match(l)).map((t) => ({ name: t.name, page: `${siteUrl}/topics/${t.slug}`, indexed: topicItems(t, libs).length >= TOPIC_MIN_ITEMS })),
    issues: auditLibrary(l),
  }
}
