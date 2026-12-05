import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { createFileRoute } from '@tanstack/react-router'

import { buildMcpServer } from '#/server/mcp/server.server'
import { clientIp } from '#/server/request.server'
import { rateLimitedByIp, rateLimitedByToken, verifyToken } from '#/server/tokens.server'

const json = (status: number, body: unknown, headers?: Record<string, string>) =>
  Response.json(body, { status, headers })

async function handle(request: Request) {
  // 先按 IP 限流，再做 token 校验：否则伪造 token 的请求每次都能打到数据库
  const ip = clientIp(request)
  if (rateLimitedByIp(ip)) return json(429, { error: '调用太频繁，请稍后再试' }, { 'Retry-After': '60' })

  const auth = request.headers.get('authorization')
  const token = auth?.match(/^Bearer\s+(\S+)$/i)?.[1]
  const ctx = token ? await verifyToken(token) : null
  if (token && !ctx) {
    return json(401, { error: 'Token 无效或已吊销' }, { 'WWW-Authenticate': 'Bearer realm="pickui"' })
  }
  if (ctx && rateLimitedByToken(ctx)) return json(429, { error: '调用太频繁，请稍后再试' }, { 'Retry-After': '60' })

  const siteUrl = process.env.BETTER_AUTH_URL ?? new URL(request.url).origin
  // 无状态模式：每个请求一个独立的 server + transport
  const server = buildMcpServer(ctx, siteUrl)
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })
  await server.connect(transport)
  return transport.handleRequest(request)
}

export const Route = createFileRoute('/mcp')({
  server: {
    handlers: {
      POST: ({ request }) => handle(request),
      GET: () => json(405, { error: '请用 POST 调用 MCP（Streamable HTTP，无会话模式）' }, { Allow: 'POST' }),
      DELETE: () => json(405, { error: '无会话模式，不需要 DELETE' }, { Allow: 'POST' }),
    },
  },
})
