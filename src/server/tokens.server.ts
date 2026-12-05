import { createHash, randomBytes } from 'node:crypto'
import { and, eq, isNull } from 'drizzle-orm'

import { db } from '#/db/index'
import { apiTokens, user } from '#/db/schema'

const hash = (t: string) => createHash('sha256').update(t).digest('hex')

export async function createToken(userId: string, name: string, role: 'owner' | 'contributor' = 'owner') {
  const token = `pickui_${randomBytes(24).toString('base64url')}`
  const [row] = await db
    .insert(apiTokens)
    .values({ name, tokenHash: hash(token), prefix: token.slice(0, 13), userId, role })
    .returning({ id: apiTokens.id })
  return { id: row!.id, token }
}

export type TokenContext = { tokenId: string; userId: string; role: 'owner' | 'contributor' }

export async function verifyToken(token: string): Promise<TokenContext | null> {
  if (!token.startsWith('pickui_') || token.length > 100) return null
  const row = await db
    .select({ id: apiTokens.id, userId: apiTokens.userId, role: apiTokens.role, userRole: user.role })
    .from(apiTokens)
    .innerJoin(user, eq(user.id, apiTokens.userId))
    .where(and(eq(apiTokens.tokenHash, hash(token)), isNull(apiTokens.revokedAt)))
    .then((r) => r[0])
  if (!row) return null
  // owner 权限只给站长本人的 Token
  const role = row.role === 'owner' && row.userRole === 'admin' ? 'owner' : 'contributor'
  void db.update(apiTokens).set({ lastUsedAt: new Date() }).where(eq(apiTokens.id, row.id)).catch(() => {})
  return { tokenId: row.id, userId: row.userId, role }
}

// 进程内限流。分两类桶：IP（兜住未认证请求和 token 校验失败）和 Token（保护已认证调用）。
// 桶会定期清理，且总量有上限：限流是保护措施，不能反过来变成内存炸弹。
const WINDOW_MS = 60_000
const MAX_BUCKETS = 5_000
const buckets = new Map<string, number[]>()
let calls = 0

function sweep(now: number) {
  for (const [key, times] of buckets) {
    const newest = times[times.length - 1]
    if (newest === undefined || now - newest >= WINDOW_MS) buckets.delete(key)
  }
  if (buckets.size > MAX_BUCKETS) buckets.clear()
}

function consume(key: string, max: number) {
  const now = Date.now()
  if (++calls % 200 === 0 || buckets.size > MAX_BUCKETS) sweep(now)
  const recent = (buckets.get(key) ?? []).filter((t) => now - t < WINDOW_MS)
  recent.push(now)
  buckets.set(key, recent)
  return recent.length > max
}

/** 每个 IP 每分钟的请求数（未认证调用、以及带无效 Token 的请求都算在内） */
export function rateLimitedByIp(ip: string) {
  return consume(`ip:${ip}`, 60)
}

/** 每个 Token 每分钟的调用次数 */
export function rateLimitedByToken(ctx: TokenContext) {
  return consume(`tok:${ctx.tokenId}`, ctx.role === 'owner' ? 60 : 20)
}
