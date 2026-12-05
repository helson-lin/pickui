// IndexNow 的验证文件：内容就是 key。没配置 INDEXNOW_KEY 时返回 404。
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/indexnow.txt')({
  server: {
    handlers: {
      GET: () => {
        const key = process.env.INDEXNOW_KEY
        if (!key) return new Response('Not found', { status: 404 })
        return new Response(key, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=86400' } })
      },
    },
  },
})
