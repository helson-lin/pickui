// Umami 是可选增强：被广告拦截器干掉、或在 SSR 下都只是静默跳过，不能影响交互。
// 事件参数里不要放邮箱、用户名这类个人信息。
type AnalyticsProps = Record<string, string | number | boolean | undefined>

declare global {
  interface Window {
    umami?: { track: (event: string, data?: AnalyticsProps) => void }
  }
}

export function track(event: string, data?: AnalyticsProps) {
  if (typeof window === 'undefined') return
  if (window.umami) return window.umami.track(event, data)
  // 页面刚打开时统计脚本可能还没加载完（比如第三方登录跳回来那一刻），稍等再发；10 秒还没有就放弃
  let tries = 0
  const timer = window.setInterval(() => {
    if (window.umami) window.umami.track(event, data)
    if (window.umami || ++tries >= 20) window.clearInterval(timer)
  }, 500)
}

/** 给站外跳转链接附加 UTM 来源参数（不覆盖链接上已有的 utm_source） */
export function withUtm(url: string, medium = 'referral'): string {
  try {
    const u = new URL(url)
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return url
    if (!u.searchParams.has('utm_source')) u.searchParams.set('utm_source', 'pickui.jarin.me')
    if (!u.searchParams.has('utm_medium')) u.searchParams.set('utm_medium', medium)
    return u.toString()
  } catch {
    return url
  }
}

/**
 * 点去组件库官网 / GitHub。Umami 里把 outbound-click 设为目标（Goal），
 * 按 name 看哪些库最受欢迎，按 from + page 看哪个入口最能促成点击。
 */
export function trackOutbound(
  lib: { slug: string; name: string },
  target: 'website' | 'github' | 'video',
  url: string,
  from: 'card' | 'detail',
) {
  track('outbound-click', {
    target,
    slug: lib.slug,
    name: lib.name,
    url: url.slice(0, 200),
    from,
    // 卡片会出现在首页、专题页等多个页面
    page: location.pathname,
    // 点击时首页选着的用途（动效、AI 界面…），没选就是 all
    use: new URLSearchParams(location.search).get('use') ?? 'all',
  })
}

/** 收藏 / 取消收藏分成两个事件，Umami 里可以直接分开数 */
export function trackFavorite(slug: string, added: boolean, from: 'card' | 'detail') {
  track(added ? 'favorite-add' : 'favorite-remove', { slug, from })
}

/**
 * 站长自己的浏览器不计入统计：Umami 每次上报前都会检查 localStorage 里的 umami.disabled。
 * 站长登录过一次之后，这个浏览器就一直不统计（退出登录也一样），避免自测混进正式数据。
 */
export function excludeThisBrowser() {
  try {
    localStorage.setItem('umami.disabled', '1')
  } catch {}
}

export type LoginMethod = 'google' | 'github' | 'email'
export type LoginMode = 'signin' | 'signup'

// Google / GitHub 登录会整页跳走，回来已是另一次页面加载。
// 跳转前把登录方式记在会话存储里，回到站内后据此补发 login-success / login-error。
const PENDING_KEY = 'pickui:pending-login'
const PENDING_TTL = 10 * 60 * 1000

export function markSocialLogin(method: LoginMethod, mode: LoginMode) {
  try {
    sessionStorage.setItem(PENDING_KEY, JSON.stringify({ method, mode, at: Date.now() }))
  } catch {}
}

/** 取出并清掉跳转前记下的登录方式；超过 10 分钟的当作放弃了 */
export function takeSocialLogin(): { method: LoginMethod; mode: LoginMode } | null {
  try {
    const raw = sessionStorage.getItem(PENDING_KEY)
    if (!raw) return null
    sessionStorage.removeItem(PENDING_KEY)
    const v = JSON.parse(raw) as { method: LoginMethod; mode: LoginMode; at: number }
    return Date.now() - v.at < PENDING_TTL ? { method: v.method, mode: v.mode } : null
  } catch {
    return null
  }
}
