// 截图上传的 HTTP 入口。给只有 HTTP 没有 MCP 客户端的 agent 用：
//   curl -X POST https://<host>/api/mcp/upload \
//        -H "Authorization: Bearer <token>" \
//        -H "Content-Type: image/png" --data-binary @shot.png
// 返回 { "path": "/uploads/submissions/…webp" }，把 path 传给 submit_library 的 screenshot 字段。
import { createFileRoute } from '@tanstack/react-router'

import { SCREENSHOT_ACCEPT, SCREENSHOT_MAX_BYTES } from '#/lib/screenshot'
import { clientIp } from '#/server/request.server'
import { ScreenshotError, fromBase64, toCardWebp } from '#/server/screenshot.server'
import { rateLimitedByIp, rateLimitedByToken, verifyToken } from '#/server/tokens.server'
import { saveScreenshot } from '#/server/uploads.server'

const json = (status: number, body: unknown, headers?: Record<string, string>) =>
  Response.json(body, { status, headers })

async function readBody(request: Request, contentType: string) {
  if (contentType.startsWith('multipart/form-data')) {
    const form = await request.formData().catch(() => null)
    const file = form?.get('file')
    if (!(file instanceof File)) return { error: '缺少 file 字段' }
    if (file.size > SCREENSHOT_MAX_BYTES) return { error: '图片不能超过 8 MB' }
    return { raw: Buffer.from(await file.arrayBuffer()) }
  }
  if (contentType.startsWith('image/') || contentType.startsWith('application/octet-stream')) {
    const raw = Buffer.from(await request.arrayBuffer())
    if (raw.byteLength > SCREENSHOT_MAX_BYTES) return { error: '图片不能超过 8 MB' }
    return { raw }
  }
  if (contentType.includes('application/json')) {
    const body = (await request.json().catch(() => null)) as { image_base64?: string } | null
    if (!body?.image_base64) return { error: '缺少 image_base64' }
    return { raw: fromBase64(body.image_base64) }
  }
  return { error: `请用 ${SCREENSHOT_ACCEPT} 的二进制、multipart/form-data（file 字段）或 JSON（image_base64）上传` }
}

export const Route = createFileRoute('/api/mcp/upload')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const ip = clientIp(request)
        if (rateLimitedByIp(ip)) return json(429, { error: '调用太频繁，请稍后再试' }, { 'Retry-After': '60' })

        const token = request.headers.get('authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1]
        const ctx = token ? await verifyToken(token) : null
        if (!ctx) return json(401, { error: '需要 Token：Authorization: Bearer <token>' }, { 'WWW-Authenticate': 'Bearer realm="pickui"' })
        if (rateLimitedByToken(ctx)) return json(429, { error: '调用太频繁，请稍后再试' }, { 'Retry-After': '60' })

        // 先按 Content-Length 拦掉超大请求，避免把整个 body 读进内存
        if (Number(request.headers.get('content-length') ?? 0) > SCREENSHOT_MAX_BYTES * 2) {
          return json(413, { error: '图片不能超过 8 MB' })
        }

        const contentType = (request.headers.get('content-type') ?? '').toLowerCase()
        const body = await readBody(request, contentType)
        if ('error' in body) return json(400, { error: body.error })

        try {
          const webp = await toCardWebp(body.raw)
          const path = await saveScreenshot(ctx.userId, webp)
          return json(200, { path, bytes: webp.byteLength, width: 1200, height: 714 })
        } catch (e) {
          if (e instanceof ScreenshotError) return json(400, { error: e.message })
          console.error('[upload] 截图处理失败', e)
          return json(500, { error: '处理失败，请稍后再试' })
        }
      },
    },
  },
})
