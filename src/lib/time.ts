import type { Locale } from './i18n'

export function timeAgo(input: Date | string, now = Date.now(), locale: Locale = 'zh') {
  const t = new Date(input).getTime()
  const s = Math.max(0, Math.round((now - t) / 1000))
  if (locale === 'en') {
    if (s < 60) return 'Just now'
    const m = Math.round(s / 60)
    if (m < 60) return `${m}m ago`
    const h = Math.round(m / 60)
    if (h < 24) return `${h}h ago`
    const d = Math.round(h / 24)
    if (d === 1) return 'Yesterday'
    if (d < 7) return `${d}d ago`
    const date = new Date(t)
    const sameYear = date.getFullYear() === new Date(now).getFullYear()
    return date.toLocaleDateString('en-US', sameYear ? { month: 'short', day: 'numeric' } : { year: 'numeric', month: 'short', day: 'numeric' })
  }
  if (s < 60) return '刚刚'
  const m = Math.round(s / 60)
  if (m < 60) return `${m} 分钟前`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} 小时前`
  const d = Math.round(h / 24)
  if (d === 1) return '昨天'
  if (d < 7) return `${d} 天前`
  const date = new Date(t)
  const sameYear = date.getFullYear() === new Date(now).getFullYear()
  return sameYear
    ? `${date.getMonth() + 1} 月 ${date.getDate()} 日`
    : `${date.getFullYear()} 年 ${date.getMonth() + 1} 月 ${date.getDate()} 日`
}

export function joinedText(input: Date | string, locale: Locale = 'zh') {
  const d = new Date(input)
  if (locale === 'en') {
    return `Joined ${d.toLocaleDateString('en-US', { year: 'numeric', month: 'short' })}`
  }
  return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月加入`
}
