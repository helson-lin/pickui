/**
 * 取客户端 IP：优先用反代写入的 X-Real-IP；
 * 没有就取 X-Forwarded-For 的**最后一段** —— 追加式代理里只有最后一段是可信的，
 * 第一段是调用方自己写的，用它做限流 key 可以被任意绕过。
 */
export function clientIp(request: Request) {
  const real = request.headers.get('x-real-ip')?.trim()
  if (real) return real
  const chain = request.headers.get('x-forwarded-for')
  if (chain) {
    const parts = chain.split(',').map((s) => s.trim()).filter(Boolean)
    const last = parts[parts.length - 1]
    if (last) return last
  }
  return 'unknown'
}
