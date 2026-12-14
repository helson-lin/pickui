import { HeadContent, Link, Outlet, Scripts, createRootRouteWithContext, useRouter } from '@tanstack/react-router'
import { useCallback, useEffect, useState } from 'react'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'
import type { QueryClient } from '@tanstack/react-query'

import { site } from '#/config/site'
import { FavoritesSync } from '#/hooks/use-favorites'
import { useViewer } from '#/hooks/use-viewer'
import { excludeThisBrowser, takeSocialLogin, track } from '#/lib/analytics'
import {
  LOCALE_STORAGE_KEY,
  LocaleContext,
  MESSAGES,
  htmlLang,
  withLocale,
} from '#/lib/i18n'
import type { Locale } from '#/lib/i18n'
import TanStackQueryDevtools from '#/integrations/tanstack-query/devtools'
import { myFavoritesQuery } from '#/server/favorites'
import { authStateQuery } from '#/server/session'
import appCss from '#/styles.css?url'

interface RouterContext {
  queryClient: QueryClient
  getLocale: () => Locale
  setActiveLocale: (next: Locale) => void
}

// 首屏绘制前写入主题与 theme-color，同时写 .dark/.light 以配合 @media (prefers-color-scheme: dark)
const themeScript = `(function(){try{var s=localStorage.getItem('pickui-theme');var d=s?s==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;var el=document.documentElement;el.classList.toggle('dark',d);el.classList.toggle('light',!d);var c=d?'#0d0d0f':'#f4f4f1';var m=document.querySelector('meta[name="theme-color"]');if(!m){m=document.createElement('meta');m.name='theme-color';document.head.appendChild(m)}m.setAttribute('content',c)}catch(e){}})()`

const umamiWebsiteId = 'd5543da6-e769-4870-ae9d-d89843a65183'

export const Route = createRootRouteWithContext<RouterContext>()({
  loader: async ({ context }) => {
    const { viewer } = await context.queryClient.ensureQueryData(authStateQuery())
    if (viewer) await context.queryClient.ensureQueryData(myFavoritesQuery(viewer.id))
    return { locale: context.getLocale() }
  },
  head: ({ loaderData }) => {
    const locale = loaderData?.locale ?? 'zh'
    return {
      // 只放全站通用的部分；title / description / OG / canonical 由各页面自己给（见 src/lib/seo.ts）
      meta: [
        { charSet: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'color-scheme', content: 'light dark' },
        // 兜底标题：404 / 报错页没有自己的 head，靠这条；正常页面会覆盖掉
        { title: locale === 'en' ? `${site.nameEn} · Curated UI Component Libraries` : `${site.fullName} · ${site.tagline}` },
      ],
      links: [
        { rel: 'stylesheet', href: appCss },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Roboto+Serif:ital,opsz,wght@0,8..144,400..600;1,8..144,400..500&display=swap',
        },
        { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
        { rel: 'icon', href: '/favicon-64.png', type: 'image/png', sizes: '64x64' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
        // 给 AI 爬虫、Agent 与 RSS 阅读器的全站发现入口
        { rel: 'alternate', type: 'text/markdown', href: locale === 'en' ? '/en/llms.txt' : '/llms.txt', title: 'llms.txt' },
        { rel: 'ai-catalog', href: '/.well-known/ai-catalog.json' },
        { rel: 'alternate', type: 'application/rss+xml', title: site.fullName, href: '/feed.xml' },
        { rel: 'alternate', type: 'application/rss+xml', title: `${site.nameEn} (English)`, href: '/en/feed.xml' },
      ],
      // 第三方脚本不放这里：HeadContent 在客户端导航时会把 head script 重新插入并执行，造成重复上报
      scripts: [{ children: themeScript }],
    }
  },
  shellComponent: RootDocument,
  component: RootLayout,
  errorComponent: ({ error, reset }) => {
    const en = typeof document !== 'undefined' && document.documentElement.lang === 'en'
    return (
      <main className="mx-auto max-w-[640px] px-6 py-24 text-center">
        <h1 className="m-0 text-[28px] font-bold">{en ? 'Something went wrong' : '页面出错了'}</h1>
        <p className="mt-2 text-muted">
          {import.meta.env.DEV && error instanceof Error ? error.message : en ? 'Please refresh or try again later.' : '请刷新重试，或者稍后再来。'}
        </p>
        <button type="button" onClick={reset} className="mt-6 inline-flex h-11 cursor-pointer items-center rounded-[10px] border-0 bg-primary px-5 font-semibold text-on-primary">
          {en ? 'Retry' : '重试'}
        </button>
      </main>
    )
  },
  notFoundComponent: () => {
    const en = typeof document !== 'undefined' && document.documentElement.lang === 'en'
    return (
      <main className="mx-auto max-w-[640px] px-6 py-24 text-center">
        <h1 className="m-0 text-[28px] font-bold">{en ? 'Page not found' : '页面不存在'}</h1>
        <Link to="/" className="mt-6 inline-flex h-11 items-center rounded-[10px] bg-primary px-5 font-semibold text-on-primary no-underline">
          {en ? 'Back to home' : '回到首页'}
        </Link>
      </main>
    )
  },
})

function RootLayout() {
  const router = useRouter()
  const initialLocale = Route.useLoaderData()?.locale ?? router.options.context.getLocale()
  const [locale, setLocaleState] = useState<Locale>(initialLocale)

  const setLocale = useCallback(
    (next: Locale) => {
      if (next === locale) return
      router.options.context.setActiveLocale(next)
      setLocaleState(next)
      document.documentElement.lang = htmlLang(next)
      try {
        localStorage.setItem(LOCALE_STORAGE_KEY, next)
      } catch {
        // ignore in private mode
      }
      const nextPath = withLocale(window.location.pathname, next)
      const nextUrl = `${nextPath}${window.location.search}${window.location.hash}`
      window.history.replaceState(window.history.state, '', nextUrl)
      track('locale-change', { locale: next })
    },
    [locale, router],
  )

  useEffect(() => {
    document.documentElement.lang = htmlLang(locale)
  }, [locale])

  useEffect(() => {
    if (document.querySelector(`script[data-website-id="${umamiWebsiteId}"]`)) return
    const script = document.createElement('script')
    script.src = 'https://ana.jarin.me/script.js'
    script.defer = true
    script.dataset.websiteId = umamiWebsiteId
    // 开启 Umami 自带的性能采集（TTFB / FCP / LCP / CLS / INP），在 Umami 后台的性能报表里看
    script.dataset.performance = 'true'
    // 只统计正式域名：本地开发、预览环境不往 Umami 写数据
    script.dataset.domains = new URL(site.url).hostname
    document.head.appendChild(script)
  }, [])

  return (
    <LocaleContext.Provider value={{ locale, setLocale, t: MESSAGES[locale] }}>
      <FavoritesSync />
      <SocialLoginReturn />
      <Outlet />
    </LocaleContext.Provider>
  )
}

/** Google / GitHub 登录成功跳回站内时补发 login-success（跳转前的记录见 markSocialLogin）；站长登录后排除本浏览器的统计 */
function SocialLoginReturn() {
  const viewer = useViewer()
  useEffect(() => {
    if (!viewer) return
    if (viewer.role === 'admin') excludeThisBrowser()
    const pending = takeSocialLogin()
    if (pending) track('login-success', pending)
  }, [viewer])
  return null
}

function RootDocument({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const lang = htmlLang(router.options.context.getLocale())
  return (
    <html lang={lang} suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body className="min-h-screen bg-ground">
        {children}
        {import.meta.env.DEV && (
          <TanStackDevtools
            config={{ position: 'bottom-right' }}
            plugins={[{ name: 'Tanstack Router', render: <TanStackRouterDevtoolsPanel /> }, TanStackQueryDevtools]}
          />
        )}
        <Scripts />
      </body>
    </html>
  )
}
