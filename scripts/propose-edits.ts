// 把一份修改清单通过 MCP 的 propose_edit 提交进审核队列（不直接改库，站长在后台逐条通过）。
//
// 用法：
//   PICKUI_TOKEN=pickui_xxx pnpm propose-edits scripts/backfill-2026-10.json
//   PICKUI_MCP_URL=https://<域名>/mcp PICKUI_TOKEN=... pnpm propose-edits <文件> [--dry-run]
//
// 清单格式：{ "edits": [{ "slug": "...", "patch": { ...同 MCP propose_edit 的字段 }, "reason": "...", "sources"?: [...] }] }
// --dry-run 只做本地字段校验，不发请求。
import { readFileSync } from 'node:fs'

import { editPatchInput } from '../src/lib/library-input'

type Edit = { slug: string; patch: Record<string, unknown>; reason: string; sources?: unknown[] }

const file = process.argv[2]
const dryRun = process.argv.includes('--dry-run')
if (!file) {
  console.error('用法：pnpm propose-edits <清单.json> [--dry-run]')
  process.exit(1)
}
const { edits } = JSON.parse(readFileSync(file, 'utf8')) as { edits: Edit[] }

let bad = 0
for (const e of edits) {
  const r = editPatchInput.safeParse(e.patch)
  if (!r.success) {
    bad++
    console.error(`✗ ${e.slug}: ${r.error.issues.map((i) => `${i.path.join('.')} ${i.message}`).join('；')}`)
  }
}
if (bad) process.exit(1)
console.error(`✓ ${edits.length} 条修改通过本地校验`)
if (dryRun) process.exit(0)

const url = process.env.PICKUI_MCP_URL ?? 'http://localhost:3300/mcp'
const token = process.env.PICKUI_TOKEN
if (!token) {
  console.error('缺少 PICKUI_TOKEN（后台「Token 与日志」里生成）')
  process.exit(1)
}

let ok = 0
for (const [i, e] of edits.entries()) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: i + 1,
      method: 'tools/call',
      params: { name: 'propose_edit', arguments: { slug: e.slug, patch: e.patch, reason: e.reason, sources: e.sources ?? [] } },
    }),
  })
  const raw = (await res.text()).replace(/^data: /gm, '')
  let text = raw
  let isError = !res.ok
  try {
    const j = JSON.parse(raw)
    const r = j.result ?? j.error
    text = r?.content?.map((c: { text: string }) => c.text).join('\n') ?? JSON.stringify(r)
    isError = isError || !!r?.isError || !!j.error
  } catch {
    // 非 JSON 响应：原样打印
  }
  if (isError) {
    console.log(`✗ ${e.slug}: ${text.slice(0, 200)}`)
    continue
  }
  const msg = (() => {
    try {
      return JSON.parse(text).message as string
    } catch {
      return text.slice(0, 120)
    }
  })()
  ok++
  console.log(`✓ ${e.slug}: ${msg}`)
}
console.log(`\n${ok}/${edits.length} 条已提交，去后台「提交审核」逐条通过。`)
