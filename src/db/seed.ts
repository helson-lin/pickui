import { existsSync } from 'node:fs'

import { sql } from 'drizzle-orm'

import { db } from './index'
import { libraries } from './schema'
import { seedLibraries } from './seed-data'

// 按 slug 写入或更新；用 createdAt 倒序保证首页顺序和设计稿一致
const base = Date.now()

for (const [i, raw] of seedLibraries.entries()) {
  const createdAt = new Date(base - i * 60_000)
  // 有截图（pnpm previews 生成的）就用截图做预览
  const shot = `/previews/${raw.slug}.webp`
  const lib = existsSync(`public${shot}`) ? { ...raw, preview: { ...raw.preview, image: shot } } : raw
  await db
    .insert(libraries)
    .values({ ...lib, createdAt })
    .onConflictDoUpdate({
      target: libraries.slug,
      set: { ...lib, updatedAt: sql`now()` },
    })
}

console.log(`已写入 ${seedLibraries.length} 个组件库`)
await db.$client.end()
