// 用法：pnpm user:admin you@example.com   把已注册的账号设为站长（博主）
import { eq } from 'drizzle-orm'

import { db } from './index'
import { user } from './schema'

const email = process.argv[2]?.trim().toLowerCase()
if (!email) {
  console.error('用法：pnpm user:admin <邮箱>')
  process.exit(1)
}
const rows = await db.update(user).set({ role: 'admin' }).where(eq(user.email, email)).returning({ handle: user.handle })
console.log(rows.length ? `已设为站长：@${rows[0]!.handle}` : `没找到邮箱为 ${email} 的账号，请先注册`)
await db.$client.end()
