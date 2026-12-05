import { useSuspenseQuery } from '@tanstack/react-query'
import { Link, Outlet, createFileRoute, notFound, redirect, useRouterState } from '@tanstack/react-router'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

import { ChevronLeftIcon, MoonIcon, SunIcon } from '#/components/icons'
import { site } from '#/config/site'
import { adminCountsQuery } from '#/server/admin'
import { currentEpisodeQuery } from '#/server/episode'
import { authStateQuery } from '#/server/session'

export const Route = createFileRoute('/admin')({
  beforeLoad: async ({ context, location }) => {
    const { viewer } = await context.queryClient.ensureQueryData(authStateQuery())
    if (!viewer) throw redirect({ to: '/login', search: { redirect: location.href } })
    if (viewer.role !== 'admin') throw notFound()
  },
  loader: ({ context }) =>
    Promise.all([context.queryClient.ensureQueryData(adminCountsQuery()), context.queryClient.ensureQueryData(currentEpisodeQuery())]),
  head: () => ({ meta: [{ title: `审核后台 · ${site.fullName}` }, { name: 'robots', content: 'noindex' }] }),
  component: AdminLayout,
})

function AdminLayout() {
  const { data: counts } = useSuspenseQuery(adminCountsQuery())
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const [dark, setDark] = useState(false)
  const navRef = useRef<HTMLElement>(null)
  const [slider, setSlider] = useState({ left: 0, width: 0, ready: false, animate: false })

  useEffect(() => {
    setDark(document.documentElement.classList.contains('dark'))
  }, [])

  const toggleTheme = () => {
    const next = !document.documentElement.classList.contains('dark')
    document.documentElement.classList.toggle('dark', next)
    document.documentElement.classList.toggle('light', !next)
    try {
      localStorage.setItem('pickui-theme', next ? 'dark' : 'light')
    } catch {
      // ignore
    }
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', next ? '#0d0d0f' : '#f4f4f1')
    setDark(next)
  }

  const waiting = counts.submissions.pending ?? 0
  const tabs = [
    { to: '/admin', label: '提交审核', n: waiting, exact: true },
    { to: '/admin/comments', label: '评论审核', n: counts.pendingComments, exact: false },
    { to: '/admin/users', label: '用户', n: 0, exact: false },
    { to: '/admin/episode', label: '期数', n: 0, exact: false },
    { to: '/admin/tokens', label: 'Token 与日志', n: 0, exact: false },
  ] as const

  const activeTab =
    tabs.find((t) => (t.exact ? pathname === t.to || pathname === `${t.to}/` : pathname.startsWith(t.to)))?.to ??
    '/admin'

  const measure = useCallback(
    (animate: boolean) => {
      const nav = navRef.current
      if (!nav) return
      const el = nav.querySelector<HTMLAnchorElement>(`a[data-tab="${activeTab}"]`)
      if (!el) return
      setSlider({ left: el.offsetLeft, width: el.offsetWidth, ready: true, animate })
    },
    [activeTab],
  )

  useLayoutEffect(() => {
    measure(slider.ready)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measure, waiting, counts.pendingComments])

  useEffect(() => {
    const onResize = () => measure(false)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [measure])

  return (
    <div className="min-h-screen bg-ground">
      <header className="sticky-glass sticky top-0 z-20 border-b border-line-soft">
        <div className="mx-auto flex h-14 max-w-[1320px] items-center gap-3 px-4 sm:gap-5 sm:px-6">
          <Link
            to="/"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[10px] px-2 text-[13.5px] whitespace-nowrap text-muted no-underline transition-colors hover:bg-chip hover:text-ink"
          >
            <ChevronLeftIcon size={15} />
            <span className="hidden sm:inline">返回网站</span>
          </Link>
          <span aria-hidden="true" className="hidden h-4 w-px shrink-0 bg-line sm:inline-block" />
          <strong className="hidden shrink-0 text-[15px] font-semibold tracking-[-0.01em] whitespace-nowrap md:inline">
            审核后台
          </strong>
          <nav
            ref={navRef}
            className="no-scrollbar relative flex min-w-0 items-center gap-1 overflow-x-auto py-1"
            aria-label="后台导航"
          >
            {slider.ready && (
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute top-1 bottom-1 left-0 rounded-full bg-primary ${
                  slider.animate ? 'transition-[transform,width] duration-200 ease-[var(--ease-out)]' : ''
                }`}
                style={{ transform: `translateX(${slider.left}px)`, width: `${slider.width}px` }}
              />
            )}
            {tabs.map((t) => {
              const active = activeTab === t.to
              return (
                <Link
                  key={t.to}
                  to={t.to}
                  data-tab={t.to}
                  activeOptions={{ exact: t.exact, includeSearch: false }}
                  className={`relative z-10 inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13.5px] font-medium whitespace-nowrap no-underline transition-colors duration-150 ${
                    active
                      ? `${slider.ready ? '' : 'bg-primary '}text-on-primary`
                      : 'text-muted hover:bg-chip hover:text-ink'
                  }`}
                >
                  {t.label}
                  {t.n > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-px font-mono text-[11px] font-semibold tabular-nums ${
                        active ? 'bg-accent text-white' : 'bg-accent-soft text-accent'
                      }`}
                    >
                      {t.n}
                    </span>
                  )}
                </Link>
              )
            })}
          </nav>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={dark ? '切换到浅色模式' : '切换到深色模式'}
            className="press ml-auto grid size-9 shrink-0 cursor-pointer place-items-center rounded-full border border-line bg-surface text-ink transition-colors hover:bg-chip"
          >
            <MoonIcon size={16} className="dark:hidden" />
            <SunIcon size={16} className="hidden dark:block" />
          </button>
        </div>
      </header>
      <Outlet />
    </div>
  )
}
