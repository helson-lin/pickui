import { useSuspenseQuery } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import { useMemo, useState } from 'react'

import { Avatar } from '#/components/avatar'
import { SearchIcon } from '#/components/icons'
import { timeAgo } from '#/lib/time'
import { adminUsersQuery } from '#/server/admin'

export const Route = createFileRoute('/admin/users')({
  loader: ({ context }) => context.queryClient.ensureQueryData(adminUsersQuery()),
  component: AdminUsersPage,
})

const PROVIDER_LABELS: Record<string, string> = {
  github: 'GitHub',
  credential: '邮箱密码',
}

type Filter = 'all' | 'recent' | 'admin'

function AdminUsersPage() {
  const { data } = useSuspenseQuery(adminUsersQuery())
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000
    return data.users.filter((u) => {
      if (filter === 'admin' && u.role !== 'admin') return false
      if (filter === 'recent' && new Date(u.createdAt).getTime() < weekAgo) return false
      if (!q) return true
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.handle?.toLowerCase().includes(q) ?? false)
      )
    })
  }, [data.users, filter, query])

  const stats = [
    { label: '总注册用户', value: data.summary.total },
    { label: '近 7 天新增', value: data.summary.last7d },
    { label: '近 24 小时新增', value: data.summary.last24h },
    { label: '已验证邮箱', value: data.summary.verified },
  ]

  return (
    <main className="mx-auto max-w-[1320px] px-4 pt-6 pb-24 sm:px-6">
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-[18px] border border-line bg-surface px-4 py-3.5 shadow-card">
            <div className="text-[12.5px] text-muted">{s.label}</div>
            <div className="mt-1 text-[24px] font-bold tracking-[-0.02em] tabular-nums">{s.value}</div>
          </div>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-[220px] flex-1 sm:max-w-[340px]">
          <SearchIcon size={15} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-subtle" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索昵称、@handle 或邮箱…"
            className="h-10 w-full rounded-[10px] border border-line-strong bg-surface pr-3.5 pl-9 text-[14px] outline-none focus:border-ink"
          />
        </div>
        <div className="flex items-center gap-1.5">
          {([
            ['all', '全部'],
            ['recent', '近 7 天'],
            ['admin', '管理员'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`h-9 cursor-pointer rounded-full border-0 px-3.5 text-[13px] font-medium transition-colors ${
                filter === key ? 'bg-primary text-on-primary' : 'bg-chip text-muted hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <section className="overflow-x-auto rounded-[18px] border border-line bg-surface shadow-card">
        <table className="w-full border-collapse text-left text-[13.5px]">
          <thead className="bg-chip text-[12.5px] text-muted">
            <tr>
              {['用户', '邮箱', '登录方式', '收藏 / 评论 / 投稿', '注册时间'].map((h) => (
                <th key={h} className="px-4 py-3 font-medium whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-muted">
                  没有匹配的用户
                </td>
              </tr>
            ) : (
              filtered.map((u) => {
                const fullDate = new Date(u.createdAt).toLocaleString('zh-CN', { hour12: false })
                return (
                  <tr key={u.id} className="border-t border-line-soft transition-colors hover:bg-chip">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={u.name} image={u.image} seed={u.handle || u.id} size={34} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {u.handle ? (
                              <Link
                                to="/u/$handle"
                                params={{ handle: u.handle }}
                                className="truncate font-semibold text-ink no-underline hover:text-accent hover:underline"
                              >
                                {u.name}
                              </Link>
                            ) : (
                              <span className="truncate font-semibold text-ink">{u.name}</span>
                            )}
                            {u.role === 'admin' && (
                              <span className="rounded-full bg-accent-soft px-2 py-px text-[11px] font-semibold text-accent">
                                管理员
                              </span>
                            )}
                          </div>
                          {u.handle && <div className="text-[12px] text-subtle">@{u.handle}</div>}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="font-mono text-[13px]">{u.email}</span>
                      {u.emailVerified && (
                        <span className="ml-2 rounded-full bg-chip px-1.5 py-px text-[11px] text-ok">已验证</span>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex flex-wrap gap-1">
                        {u.providers.length === 0 ? (
                          <span className="text-subtle">—</span>
                        ) : (
                          u.providers.map((p) => (
                            <span key={p} className="rounded-full bg-chip px-2 py-0.5 text-[12px] text-muted">
                              {PROVIDER_LABELS[p] ?? p}
                            </span>
                          ))
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[13px] whitespace-nowrap tabular-nums">
                      <span title="收藏">{u.favorites}</span>
                      <span className="mx-1.5 text-subtle">/</span>
                      <span title="评论">{u.comments}</span>
                      <span className="mx-1.5 text-subtle">/</span>
                      <span title="投稿">{u.submissions}</span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-muted tabular-nums" title={fullDate}>
                      {timeAgo(u.createdAt)}
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </section>
    </main>
  )
}
