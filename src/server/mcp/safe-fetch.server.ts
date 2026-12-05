// 抓取外部网页：只允许 https，拒绝内网地址（防 SSRF），限制超时、跳转次数和大小。
import { lookup } from 'node:dns/promises'
import { BlockList, isIP } from 'node:net'

const TIMEOUT_MS = 10_000
const MAX_BYTES = 1_500_000
const MAX_REDIRECTS = 3

// 内网 / 保留地址黑名单。用 BlockList 而不是手写字符串比较，
// 因为 IPv6 有很多等价写法（::ffff:7f00:1 就是 127.0.0.1），手写判断会漏。
const blocked = new BlockList()
const BLOCKED_V4: Array<[string, number]> = [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
]
for (const [net, prefix] of BLOCKED_V4) blocked.addSubnet(net, prefix, 'ipv4')

const BLOCKED_V6: Array<[string, number]> = [
  ['fc00::', 7],
  ['fe80::', 10],
  ['ff00::', 8],
  ['2001:db8::', 32],
  ['64:ff9b::', 96], // NAT64：会把 IPv4 嵌在里面
  ['2002::', 16], // 6to4：同上
]
for (const [net, prefix] of BLOCKED_V6) blocked.addSubnet(net, prefix, 'ipv6')
blocked.addAddress('::', 'ipv6')
blocked.addAddress('::1', 'ipv6')

/**
 * ::ffff:7f00:1 这类 IPv4-mapped 地址还原成点分 IPv4。
 * 注意不能简单地 addSubnet('::ffff:0:0', 96)：BlockList 内部把 IPv4 也映射到这段，
 * 那样写会把**所有**公网 IPv4 一起拦掉。
 */
function unmapV4(ip: string) {
  const lower = ip.toLowerCase()
  const hex = lower.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/)
  if (hex) {
    const hi = parseInt(hex[1]!, 16)
    const lo = parseInt(hex[2]!, 16)
    return `${hi >> 8}.${hi & 0xff}.${lo >> 8}.${lo & 0xff}`
  }
  const dotted = lower.match(/^::ffff:(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/)
  return dotted ? dotted[1]! : null
}

function isPrivateIp(ip: string) {
  const mapped = unmapV4(ip)
  if (mapped) return blocked.check(mapped, 'ipv4')
  const family = isIP(ip)
  if (family === 4) return blocked.check(ip, 'ipv4')
  if (family === 6) return blocked.check(ip, 'ipv6')
  return true
}

export class FetchBlocked extends Error {}

async function assertPublicHttps(raw: string) {
  let u: URL
  try {
    u = new URL(raw)
  } catch {
    throw new FetchBlocked('不是有效的网址')
  }
  if (u.protocol !== 'https:') throw new FetchBlocked('只支持 https 链接')
  if (u.username || u.password) throw new FetchBlocked('链接里不能带账号密码')
  const host = u.hostname.replace(/^\[|\]$/g, '')
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) throw new FetchBlocked('不能访问内网地址')
  const addrs = isIP(host) ? [{ address: host }] : await lookup(host, { all: true }).catch(() => [])
  if (addrs.length === 0) throw new FetchBlocked('域名无法解析')
  if (addrs.some((a) => isPrivateIp(a.address))) throw new FetchBlocked('不能访问内网地址')
  return u
}

export type SafeResponse = { url: string; status: number; contentType: string; text: string }

export async function safeFetch(raw: string, init?: { headers?: Record<string, string> }): Promise<SafeResponse> {
  let url = (await assertPublicHttps(raw)).toString()
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const res = await fetch(url, {
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { 'User-Agent': 'PickUI-inspector/1.0 (+catalog review bot)', Accept: 'text/html,application/json;q=0.9,*/*;q=0.5', ...init?.headers },
    })
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      url = (await assertPublicHttps(new URL(res.headers.get('location')!, url).toString())).toString()
      continue
    }
    const reader = res.body?.getReader()
    const chunks: Uint8Array[] = []
    let size = 0
    if (reader) {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        size += value.byteLength
        if (size > MAX_BYTES) {
          await reader.cancel()
          break
        }
        chunks.push(value)
      }
    }
    const text = new TextDecoder().decode(Buffer.concat(chunks))
    return { url, status: res.status, contentType: res.headers.get('content-type') ?? '', text }
  }
  throw new FetchBlocked('跳转次数过多')
}
