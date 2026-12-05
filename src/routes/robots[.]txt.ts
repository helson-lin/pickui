// robots.txt：正常放行搜索和 AI 爬虫，只挡后台、登录和接口。
// AI 爬虫单独列出，是为了明确表态（不少站点会顺手屏蔽 GPTBot 之类，这里不屏蔽）。
import { createFileRoute } from '@tanstack/react-router'

import { abs } from '#/lib/seo'

const DISALLOW = ['/admin', '/login', '/api/', '/mcp']

/** 主流 AI / 搜索爬虫，显式允许：模型能不能引用这个站，取决于这里 */
const AI_AGENTS = [
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'Claude-Web',
  'anthropic-ai',
  'PerplexityBot',
  'Perplexity-User',
  'Google-Extended',
  'Applebot-Extended',
  'CCBot',
  'cohere-ai',
  'meta-externalagent',
  'Bytespider',
  'DuckAssistBot',
  'YouBot',
]

export const Route = createFileRoute('/robots.txt')({
  server: {
    handlers: {
      GET: () => {
        const lines = ['User-agent: *', 'Allow: /', ...DISALLOW.map((p) => `Disallow: ${p}`), '']
        for (const agent of AI_AGENTS) lines.push(`User-agent: ${agent}`, 'Allow: /', '')
        lines.push(`Sitemap: ${abs('/sitemap.xml')}`, '')
        return new Response(lines.join('\n'), {
          headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
        })
      },
    },
  },
})
