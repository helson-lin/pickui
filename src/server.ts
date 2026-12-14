// 自定义 TanStack Start 服务端入口：
// 1. 提供 GEO / Agent 专用端点（.well-known/*、/skills/*、/feed.xml、/en/llms*.txt、各页面 .md 镜像）
// 2. 支持 Accept: text/markdown 与 ?mode=agent 内容协商（307 跳转到对应 .md 镜像，无 HTML 噪声）
// 3. 给公开 HTML 响应注入 HTTP Link 发现头（sitemap / feed / .md / llms.txt / ai-catalog / agent-skills）与 Vary: Accept
import { createServerEntry, createStartHandler, defaultStreamHandler } from '@tanstack/react-start/server'

import type { Locale } from '#/lib/i18n'
import { localeFromPath, stripLocale } from '#/lib/i18n'
import { markdownPath } from '#/lib/seo'
import {
  renderAgentSkillsIndex,
  renderAiCatalogJson,
  renderHomeMarkdown,
  renderLibraryMarkdown,
  renderLlmsFullTxt,
  renderLlmsTxt,
  renderPickUiSkillMd,
  renderRssFeed,
  renderTopicMarkdown,
  renderTopicsIndexMarkdown,
} from '#/server/geo.server'

const startFetch = createStartHandler(defaultStreamHandler)

function textResponse(
  body: string,
  method: string,
  headers: Record<string, string>,
  status = 200,
) {
  return new Response(method === 'HEAD' ? null : body, { status, headers })
}

function prefersMarkdown(request: Request, url: URL): boolean {
  if (url.searchParams.get('mode') === 'agent') return true
  const accept = request.headers.get('accept')?.toLowerCase() ?? ''
  if (!accept.includes('text/markdown')) return false
  // 浏览器或常规爬虫带 text/html 时仍返回 HTML；只有明确优先请求 text/markdown 才协商返回 Markdown
  const mdIdx = accept.indexOf('text/markdown')
  const htmlIdx = accept.indexOf('text/html')
  return htmlIdx === -1 || mdIdx < htmlIdx
}

/** 计算公开 HTML 路径对应的 .md 镜像路径；非公开内容页返回 null */
function resolveMarkdownTwin(pathname: string): string | null {
  const locale: Locale = localeFromPath(pathname)
  const stripped = stripLocale(pathname).replace(/\/+$/, '') || '/'
  if (stripped === '/') return markdownPath('/', locale)
  if (stripped === '/topics') return markdownPath('/topics', locale)
  if (/^\/topics\/[a-z0-9-]+$/i.test(stripped)) return markdownPath(stripped, locale)
  if (/^\/lib\/[a-z0-9-]+$/i.test(stripped)) return markdownPath(stripped, locale)
  return null
}

async function handleGeoRequest(request: Request, url: URL): Promise<Response | null> {
  const method = request.method
  if (method !== 'GET' && method !== 'HEAD') return null

  const path = url.pathname

  if (path === '/.well-known/ai-catalog.json') {
    return textResponse(JSON.stringify(renderAiCatalogJson(), null, 2) + '\n', method, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
      'X-Robots-Tag': 'noindex',
      'Access-Control-Allow-Origin': '*',
    })
  }

  if (path === '/.well-known/agent-skills/index.json') {
    return textResponse(JSON.stringify(renderAgentSkillsIndex(), null, 2) + '\n', method, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
      'X-Robots-Tag': 'noindex',
      'Access-Control-Allow-Origin': '*',
    })
  }

  if (path === '/skills/pickui/SKILL.md') {
    return textResponse(renderPickUiSkillMd(), method, {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
      'Access-Control-Allow-Origin': '*',
    })
  }

  if (path === '/feed.xml' || path === '/en/feed.xml') {
    const locale: Locale = path.startsWith('/en/') ? 'en' : 'zh'
    const xml = await renderRssFeed(locale)
    return textResponse(xml, method, {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=1800',
      'X-Robots-Tag': 'noindex',
      'Access-Control-Allow-Origin': '*',
    })
  }

  if (path === '/en/llms.txt') {
    const body = await renderLlmsTxt('en')
    return textResponse(body, method, {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, max-age=600',
      'Access-Control-Allow-Origin': '*',
    })
  }

  if (path === '/en/llms-full.txt') {
    const body = await renderLlmsFullTxt('en')
    return textResponse(body, method, {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, max-age=600',
      'Access-Control-Allow-Origin': '*',
    })
  }

  // 首页纯 Markdown 镜像
  if (path === '/index.md' || path === '/llms.md' || path === '/en/index.md' || path === '/en/llms.md') {
    const locale: Locale = path.startsWith('/en/') ? 'en' : 'zh'
    const body = await renderHomeMarkdown(locale)
    return textResponse(body, method, {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, max-age=600',
      'Access-Control-Allow-Origin': '*',
    })
  }

  // 专题目录纯 Markdown 镜像
  if (path === '/topics.md' || path === '/en/topics.md') {
    const locale: Locale = path.startsWith('/en/') ? 'en' : 'zh'
    const body = await renderTopicsIndexMarkdown(locale)
    return textResponse(body, method, {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, max-age=600',
      'Access-Control-Allow-Origin': '*',
    })
  }

  // 专题详情页纯 Markdown 镜像：/topics/{slug}.md 与 /en/topics/{slug}.md
  const topicMdMatch = /^(\/en)?\/topics\/([a-z0-9-]+)\.md$/i.exec(path)
  if (topicMdMatch) {
    const locale: Locale = topicMdMatch[1] ? 'en' : 'zh'
    const body = await renderTopicMarkdown(topicMdMatch[2], locale)
    if (!body) return textResponse('Not found\n', method, { 'Content-Type': 'text/plain; charset=utf-8' }, 404)
    return textResponse(body, method, {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, max-age=600',
      'Access-Control-Allow-Origin': '*',
    })
  }

  // 组件库详情页纯 Markdown 镜像：/lib/{slug}.md 与 /en/lib/{slug}.md
  const libMdMatch = /^(\/en)?\/lib\/([a-z0-9-]+)\.md$/i.exec(path)
  if (libMdMatch) {
    const locale: Locale = libMdMatch[1] ? 'en' : 'zh'
    const body = await renderLibraryMarkdown(libMdMatch[2], locale)
    if (!body) return textResponse('Not found\n', method, { 'Content-Type': 'text/plain; charset=utf-8' }, 404)
    return textResponse(body, method, {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, max-age=600',
      'Access-Control-Allow-Origin': '*',
    })
  }

  // Accept: text/markdown 或 ?mode=agent 内容协商：307 跳转到对应 .md 镜像
  if (prefersMarkdown(request, url)) {
    const twin = resolveMarkdownTwin(path)
    if (twin) {
      return new Response(null, {
        status: 307,
        headers: {
          Location: twin,
          Vary: 'Accept',
          'Cache-Control': 'public, max-age=0, must-revalidate',
        },
      })
    }
  }

  return null
}

function attachDiscoveryHeaders(response: Response, pathname: string): Response {
  const contentType = response.headers.get('content-type') ?? ''
  if (!contentType.includes('text/html')) return response
  if (pathname.startsWith('/admin') || pathname.startsWith('/login') || pathname.startsWith('/en/login')) {
    return response
  }

  const locale = localeFromPath(pathname)
  const en = locale === 'en'
  const twin = resolveMarkdownTwin(pathname)
  const links = [
    '</sitemap.xml>; rel="sitemap"',
    `<${en ? '/en/feed.xml' : '/feed.xml'}>; rel="alternate"; type="application/rss+xml"`,
    ...(twin ? [`<${twin}>; rel="alternate"; type="text/markdown"`] : []),
    `<${en ? '/en/llms.txt' : '/llms.txt'}>; rel="alternate"; type="text/markdown"`,
    '</.well-known/ai-catalog.json>; rel="ai-catalog"; type="application/json"',
    '</.well-known/agent-skills/index.json>; rel="describedby"; type="application/json"',
  ]

  const headers = new Headers(response.headers)
  const existingLink = headers.get('link')
  headers.set('link', existingLink ? `${existingLink}, ${links.join(', ')}` : links.join(', '))

  const vary = headers.get('vary')
  if (!vary) {
    headers.set('vary', 'Accept')
  } else if (!/\baccept\b/i.test(vary)) {
    headers.set('vary', `${vary}, Accept`)
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

export default createServerEntry({
  async fetch(request, opts) {
    const url = new URL(request.url)
    const geoRes = await handleGeoRequest(request, url)
    if (geoRes) return geoRes

    const response = await startFetch(request, opts)
    return attachDiscoveryHeaders(response, url.pathname)
  },
})
