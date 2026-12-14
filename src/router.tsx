import { createRouter as createTanStackRouter } from '@tanstack/react-router'
import { setupRouterSsrQueryIntegration } from '@tanstack/react-router-ssr-query'

import { getContext } from './integrations/tanstack-query/root-provider'
import { localeFromPath, stripLocale, withLocale } from './lib/i18n'
import type { Locale } from './lib/i18n'
import { routeTree } from './routeTree.gen'

const BYPASS_PREFIXES = [
  '/api/',
  '/mcp',
  '/uploads/',
  '/admin',
  '/sitemap.xml',
  '/robots.txt',
  '/llms',
  '/feed.xml',
  '/index.md',
  '/indexnow.txt',
  '/.well-known/',
  '/skills/',
]

const isBypassPath = (pathname: string) =>
  BYPASS_PREFIXES.some((p) => pathname === p || pathname.startsWith(p)) || pathname.endsWith('.md')

export function getRouter() {
  const queryCtx = getContext()
  let activeLocale: Locale =
    typeof window !== 'undefined' ? localeFromPath(window.location.pathname) : 'zh'

  const router = createTanStackRouter({
    routeTree,
    context: {
      ...queryCtx,
      getLocale: () => activeLocale,
      setActiveLocale: (next: Locale) => {
        activeLocale = next
      },
    },
    rewrite: {
      input: ({ url }) => {
        if (url.pathname === '/en' || url.pathname.startsWith('/en/')) {
          activeLocale = 'en'
          url.pathname = stripLocale(url.pathname)
        } else if (!isBypassPath(url.pathname)) {
          activeLocale = 'zh'
        }
        return url
      },
      output: ({ url }) => {
        if (activeLocale === 'en' && !isBypassPath(url.pathname)) {
          url.pathname = withLocale(url.pathname, 'en')
        }
        return url
      },
    },
    scrollRestoration: true,
    defaultPreload: 'intent',
    defaultPreloadStaleTime: 0,
  })

  setupRouterSsrQueryIntegration({ router, queryClient: queryCtx.queryClient })

  return router
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
