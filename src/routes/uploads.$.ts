import { createFileRoute } from '@tanstack/react-router'

import { readUpload } from '#/server/uploads.server'

export const Route = createFileRoute('/uploads/$')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const data = await readUpload(params._splat ?? '')
        if (!data) return new Response('Not found', { status: 404 })
        return new Response(new Uint8Array(data), {
          headers: {
            'Content-Type': 'image/webp',
            // 文件名每次上传都不同，可以长期缓存
            'Cache-Control': 'public, max-age=31536000, immutable',
            'X-Content-Type-Options': 'nosniff',
            'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
          },
        })
      },
    },
  },
})
