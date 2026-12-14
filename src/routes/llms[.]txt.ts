// llms.txt：给 AI 答案引擎的「站点说明书」（https://llmstxt.org 约定）。
// 人工维护的叙述 + 自动生成的收录清单；完整字段在 /llms-full.txt，英文版在 /en/llms.txt。
import { createFileRoute } from '@tanstack/react-router'

import { renderLlmsTxt } from '#/server/geo.server'

export const Route = createFileRoute('/llms.txt')({
  server: {
    handlers: {
      GET: async () => {
        const body = await renderLlmsTxt('zh')
        return new Response(body, {
          headers: {
            'Content-Type': 'text/markdown; charset=utf-8',
            'Cache-Control': 'public, max-age=600',
          },
        })
      },
    },
  },
})
