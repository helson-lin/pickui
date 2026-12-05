import { count, eq } from 'drizzle-orm'

import { site } from '#/config/site'
import type { Episode } from '#/config/site'
import { db } from '#/db/index'
import { libraries, siteSettings } from '#/db/schema'
import { episodeInput } from '#/lib/episode-input'

const KEY = 'current_episode'

/** 当前展示的「本期」；后台没设置过时用 site.ts 里的默认值 */
export async function getCurrentEpisode(): Promise<Episode> {
  const row = await db.query.siteSettings.findFirst({ where: eq(siteSettings.key, KEY) })
  const parsed = episodeInput.safeParse(row?.value)
  return parsed.success ? parsed.data : site.defaultEpisode
}

export async function setCurrentEpisode(input: Episode): Promise<Episode> {
  const value = episodeInput.parse(input)
  await db
    .insert(siteSettings)
    .values({ key: KEY, value })
    .onConflictDoUpdate({ target: siteSettings.key, set: { value, updatedAt: new Date() } })
  return value
}

/** 每一期已上线的条目数，按期数从新到旧 */
export async function issueCounts() {
  const rows = await db
    .select({ issue: libraries.issue, n: count() })
    .from(libraries)
    .where(eq(libraries.status, 'published'))
    .groupBy(libraries.issue)
  return rows
    .filter((r): r is { issue: number; n: number } => r.issue !== null)
    .sort((a, b) => b.issue - a.issue)
}
