import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'

import { CheckIcon, CopyIcon } from '#/components/icons'
import { errorText } from '#/lib/errors'
import { timeAgo } from '#/lib/time'
import { createApiToken, mcpLogsQuery, revokeApiToken, tokensQuery } from '#/server/admin'

export const Route = createFileRoute('/admin/tokens')({
  loader: ({ context }) =>
    Promise.all([context.queryClient.ensureQueryData(tokensQuery()), context.queryClient.ensureQueryData(mcpLogsQuery())]),
  component: TokensPage,
})

function useOrigin() {
  const [origin, setOrigin] = useState('https://你的域名')
  useEffect(() => setOrigin(window.location.origin), [])
  return origin
}

function TokensPage() {
  const { data: tokens } = useSuspenseQuery(tokensQuery())
  const { data: logs } = useSuspenseQuery(mcpLogsQuery())
  const qc = useQueryClient()
  const origin = useOrigin()
  const [name, setName] = useState('我的 agent')
  const [created, setCreated] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)

  const create = useMutation({
    mutationFn: () => createApiToken({ data: { name } }),
    onSuccess: async (r) => {
      setCreated(r.token)
      await qc.invalidateQueries({ queryKey: ['admin', 'tokens'] })
    },
  })
  const revoke = useMutation({
    mutationFn: (id: string) => revokeApiToken({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'tokens'] }),
  })

  const mcpUrl = `${origin}/mcp`
  const token = created ?? '<你的 Token>'
  const cli = `claude mcp add --transport http pickui ${mcpUrl} --header "Authorization: Bearer ${token}"`
  const json = JSON.stringify({ mcpServers: { pickui: { type: 'http', url: mcpUrl, headers: { Authorization: `Bearer ${token}` } } } }, null, 2)
  const copy = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(label)
      setTimeout(() => setCopied(null), 1500)
    } catch {
      setCopied(null)
    }
  }

  return (
    <main className="mx-auto grid max-w-[1320px] gap-6 px-4 pt-6 pb-24 sm:px-6 lg:grid-cols-[minmax(0,1fr)_420px]">
      <div className="flex min-w-0 flex-col gap-6">
        <section className="rounded-[18px] border border-line bg-surface p-6 shadow-card">
          <h2 className="m-0 text-[18px] font-bold tracking-[-0.015em]">让 agent 接入</h2>
          <p className="mt-1.5 mb-4 text-[13.5px] text-muted">生成一个 Token，填进 agent 的 MCP 配置。Token 只显示一次，丢了就吊销重建。</p>
          <form
            method="post"
            onSubmit={(e) => {
              e.preventDefault()
              create.mutate()
            }}
            className="flex flex-wrap gap-2.5"
          >
            <label className="sr-only" htmlFor="t-name">Token 名称</label>
            <input
              id="t-name"
              value={name}
              maxLength={40}
              onChange={(e) => setName(e.target.value)}
              className="h-10 min-w-0 flex-1 rounded-[10px] border border-control bg-surface px-3.5 text-[15px] outline-none focus:border-ink"
            />
            <button
              type="submit"
              disabled={create.isPending || !name.trim()}
              className="press h-10 cursor-pointer rounded-[10px] border-0 bg-primary px-5 text-[13.5px] font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-50"
            >
              {create.isPending ? '生成中…' : '生成 Token'}
            </button>
          </form>
          {create.error && <p role="alert" className="mt-2 text-[13.5px] text-bad">{errorText(create.error)}</p>}
          {created && (
            <div className="mt-4 rounded-[12px] border border-warn-line bg-warn-soft p-3.5">
              <p className="m-0 mb-2 text-[13px] font-semibold text-warn">新 Token（只显示这一次，请马上保存）</p>
              <div className="flex items-center gap-2">
                <code className="min-w-0 flex-1 rounded-[8px] border border-line bg-surface px-3 py-2 font-mono text-[13px] break-all">{created}</code>
                <button
                  type="button"
                  onClick={() => copy('token', created)}
                  className="press inline-flex h-9 flex-none cursor-pointer items-center gap-1.5 rounded-[8px] border border-line-strong bg-surface px-3 text-[13px] font-medium hover:bg-chip"
                >
                  {copied === 'token' ? <CheckIcon size={14} className="text-ok" /> : <CopyIcon size={14} />}
                  {copied === 'token' ? '已复制' : '复制'}
                </button>
              </div>
            </div>
          )}
          <div className="mt-5 flex flex-col gap-4">
            <Snippet title="Claude Code：在终端运行" code={cli} copied={copied === 'cli'} onCopy={() => copy('cli', cli)} />
            <Snippet title="其他 MCP 客户端（Claude Desktop、Cursor 等）的配置" code={json} copied={copied === 'json'} onCopy={() => copy('json', json)} />
            <p className="m-0 text-[13px] text-muted">
              接入后可以直接对 agent 说：「帮我找 3 个最近新出的 React 动效组件库，查重后提交收录」。
            </p>
          </div>
        </section>

        <section className="overflow-x-auto rounded-[18px] border border-line bg-surface shadow-card">
          <table className="w-full border-collapse text-left text-[13.5px]">
            <thead className="bg-chip text-[12.5px] text-muted">
              <tr>
                {['名称', 'Token', '创建', '最近使用', '7 天调用', '提交 / 通过率', ''].map((h) => (
                  <th key={h} className="px-4 py-3 font-medium whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tokens.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-muted">还没有 Token</td></tr>
              )}
              {tokens.map((t) => (
                <tr key={t.id} className={`border-t border-line-soft transition-colors hover:bg-chip ${t.revokedAt ? 'text-subtle' : ''}`}>
                  <td className="px-4 py-3 font-medium">{t.name}</td>
                  <td className="px-4 py-3 font-mono text-[13px]">{t.prefix}…</td>
                  <td className="px-4 py-3 whitespace-nowrap tabular-nums">{timeAgo(t.createdAt)}</td>
                  <td className="px-4 py-3 whitespace-nowrap tabular-nums">{t.lastUsedAt ? timeAgo(t.lastUsedAt) : '从未'}</td>
                  <td className="px-4 py-3 font-mono tabular-nums">{t.callsLast7d}</td>
                  <td className="px-4 py-3 whitespace-nowrap tabular-nums">{t.submissions} / {t.passRate == null ? '—' : `${t.passRate}%`}</td>
                  <td className="px-4 py-3 text-right">
                    {t.revokedAt ? (
                      <span className="rounded-full bg-chip px-2.5 py-0.5 text-[12px] text-subtle">已吊销</span>
                    ) : (
                      <button
                        type="button"
                        disabled={revoke.isPending}
                        onClick={() => window.confirm(`吊销「${t.name}」？使用它的 agent 会立刻无法调用。`) && revoke.mutate(t.id)}
                        className="press h-8 cursor-pointer rounded-[8px] border border-line-strong bg-surface px-3 text-[12.5px] font-medium hover:border-bad hover:text-bad disabled:opacity-50"
                      >
                        吊销
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      <section className="h-fit rounded-[18px] border border-line bg-surface p-5 shadow-card lg:sticky lg:top-[72px]">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="m-0 text-[16px] font-bold">最近的 MCP 调用</h2>
          {logs.length > 0 && <span className="text-[12px] text-subtle tabular-nums">近 {logs.length} 条</span>}
        </div>
        {logs.length === 0 ? (
          <p className="m-0 text-[14px] text-muted">还没有调用记录</p>
        ) : (
          <ul className="m-0 flex list-none flex-col p-0 text-[13px]">
            {logs.map((l) => (
              <li key={l.id} className="flex gap-2 border-t border-line-soft py-2.5 first:border-t-0">
                <span className={`mt-0.5 font-semibold ${l.ok ? 'text-ok' : 'text-bad'}`}>{l.ok ? '✓' : '✗'}</span>
                <span className="min-w-0 flex-1">
                  <span className="font-mono text-[12.5px]">{l.tool}</span>
                  {l.summary && <span className="text-muted"> · {l.summary}</span>}
                  <span className="mt-0.5 block text-[12px] text-subtle tabular-nums">{l.tokenName ?? '匿名'} · {timeAgo(l.createdAt)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}

function Snippet({ title, code, copied, onCopy }: { title: string; code: string; copied: boolean; onCopy: () => void }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <p className="m-0 text-[13px] font-semibold">{title}</p>
        <button
          type="button"
          onClick={onCopy}
          className="press inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[8px] border border-line-strong bg-surface px-2.5 text-[12px] font-medium hover:bg-chip"
        >
          {copied ? <CheckIcon size={13} className="text-ok" /> : <CopyIcon size={13} />}
          {copied ? '已复制' : '复制'}
        </button>
      </div>
      <pre className="m-0 overflow-x-auto rounded-[12px] bg-inverse p-3.5 font-mono text-[12.5px] leading-relaxed text-[#E4E4E7]">{code}</pre>
    </div>
  )
}
