// llms-full.txt：整个目录的完整字段，给需要「一次读完」的模型用（英文版在 /en/llms-full.txt）。
// 与 llms.txt 的分工：llms.txt 是导读，这里是数据。
import { createFileRoute } from '@tanstack/react-router'

import { renderLlmsFullTxt } from '#/server/geo.server'

export const Route = createFileRoute('/llms-full.txt')({
  server: {
    handlers: {
      GET: async () => {
        const body = await renderLlmsFullTxt('zh')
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
