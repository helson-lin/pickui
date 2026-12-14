// robots.txt：放行全部主流搜索引擎与 AI 爬虫（训练 / AI 搜索 / 用户即时抓取分组明示），只挡后台、登录和内部接口。
// 注释区同时声明全部 Agent / RSS / Markdown 发现入口（借鉴 mole.fit 的做法）。
import { createFileRoute } from '@tanstack/react-router'

import { abs } from '#/lib/seo'

const DISALLOW = ['/admin', '/login', '/en/login', '/api/']

const SEARCH_ENGINES = ['Googlebot', 'Bingbot', 'Baiduspider', 'Bytespider', 'Applebot']

/** 训练或模型语料爬虫 */
const AI_TRAINING_AGENTS = [
  'GPTBot',
  'ClaudeBot',
  'Claude-Web',
  'anthropic-ai',
  'Google-Extended',
  'Applebot-Extended',
  'CCBot',
  'cohere-ai',
  'meta-externalagent',
]

/** AI 搜索引擎索引爬虫 */
const AI_SEARCH_AGENTS = ['OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot', 'DuckAssistBot', 'YouBot']

/** 用户实时触发的助手抓取（用户在对话中让 AI 打开页面） */
const AI_USER_FETCH_AGENTS = ['ChatGPT-User', 'Claude-User', 'Perplexity-User', 'Google-Agent']

function section(title: string, agents: readonly string[]) {
  const out = [`# ${title}`]
  for (const agent of agents) {
    out.push(`User-agent: ${agent}`, 'Allow: /', ...DISALLOW.map((p) => `Disallow: ${p}`), '')
  }
  return out
}

export const Route = createFileRoute('/robots.txt')({
  server: {
    handlers: {
      GET: () => {
        const lines = [
          '# robots.txt for PickUI (pickui.jarin.me)',
          '',
          'User-agent: *',
          'Allow: /',
          ...DISALLOW.map((p) => `Disallow: ${p}`),
          '',
          `Sitemap: ${abs('/sitemap.xml')}`,
          '',
          '# For LLMs and agents',
          `# Site index (zh):     ${abs('/llms.txt')} (Markdown overview: ${abs('/index.md')}, ${abs('/llms.md')})`,
          `# Site index (en):     ${abs('/en/llms.txt')} (Markdown overview: ${abs('/en/index.md')})`,
          `# Knowledge base:      ${abs('/llms-full.txt')} and ${abs('/en/llms-full.txt')}`,
          `# Topics (Markdown):   ${abs('/topics.md')} and ${abs('/en/topics.md')} (append .md to any /topics/{slug} or /lib/{slug})`,
          `# Public MCP server:   ${abs('/mcp')} (Streamable HTTP, public read-only tools)`,
          `# AI catalog:          ${abs('/.well-known/ai-catalog.json')}`,
          `# Agent skills:        ${abs('/.well-known/agent-skills/index.json')}`,
          `# RSS feeds:           ${abs('/feed.xml')} (zh) and ${abs('/en/feed.xml')} (en)`,
          '',
          '# Feeds and .well-known JSON stay crawlable and send X-Robots-Tag: noindex',
          '# so search engines can inspect them without indexing raw XML/JSON as SERP pages.',
          '# HTML, Markdown (.md), and llms.txt stay crawlable without noarchive for grounding.',
          '',
          ...section('Search engines', SEARCH_ENGINES),
          ...section('AI crawlers — training or model data (all allowed)', AI_TRAINING_AGENTS),
          ...section('AI crawlers — AI search indexes (all allowed)', AI_SEARCH_AGENTS),
          ...section('AI crawlers — user-triggered fetches (all allowed)', AI_USER_FETCH_AGENTS),
        ]
        return new Response(lines.join('\n'), {
          headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
        })
      },
    },
  },
})
