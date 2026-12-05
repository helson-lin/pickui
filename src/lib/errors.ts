/** 把服务端函数抛出的错误（包括 zod 校验错误）转成一句给用户看的话 */
export function errorText(e: unknown, fallback = '出错了，请稍后再试') {
  if (!(e instanceof Error) || !e.message) return fallback
  try {
    const parsed: unknown = JSON.parse(e.message)
    if (Array.isArray(parsed) && parsed[0] && typeof parsed[0].message === 'string') return parsed[0].message as string
  } catch {
    // 不是 JSON，直接用原文
  }
  return e.message
}
