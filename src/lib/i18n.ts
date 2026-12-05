import { createContext, useContext } from 'react'

import type { Library } from '#/db/schema'
import { FRAMEWORKS, KINDS, PRICES, STYLING } from './taxonomy'
import type { Framework, Kind, Price, Styling, Use } from './taxonomy'

export type Locale = 'zh' | 'en'

export const LOCALE_STORAGE_KEY = 'pickui-locale'

export function localeFromPath(pathname: string): Locale {
  return pathname === '/en' || pathname.startsWith('/en/') ? 'en' : 'zh'
}

export function stripLocale(pathname: string): string {
  if (pathname === '/en') return '/'
  if (pathname.startsWith('/en/')) return pathname.slice(3)
  return pathname || '/'
}

export function withLocale(pathname: string, locale: Locale): string {
  const clean = stripLocale(pathname)
  if (locale === 'zh') return clean
  return clean === '/' ? '/en' : `/en${clean}`
}

export const htmlLang = (locale: Locale) => (locale === 'en' ? 'en' : 'zh-CN')
export const ogLocale = (locale: Locale) => (locale === 'en' ? 'en_US' : 'zh_CN')

export const episodeLabel = (issue: number, locale: Locale = 'zh') =>
  locale === 'en' ? `Issue #${issue}` : `第 ${issue} 期`

export const USE_LABELS: Record<Locale, Record<Use, string>> = {
  zh: {
    ai: 'AI 界面',
    motion: '动效微交互',
    landing: '落地页',
    admin: '中后台',
    base: '基础组件',
  },
  en: {
    ai: 'AI UI',
    motion: 'Motion',
    landing: 'Landing',
    admin: 'Admin',
    base: 'Core UI',
  },
}

export const PRICE_LABELS: Record<Locale, Record<Price, string>> = {
  zh: PRICES,
  en: {
    free: 'Free',
    freemium: 'Freemium',
    paid: 'Paid',
    unknown: 'Pricing TBD',
  },
}

export const KIND_LABELS: Record<Locale, Record<Kind, string>> = {
  zh: KINDS,
  en: {
    library: 'UI Library',
    background: 'Backgrounds',
    icons: 'Icons',
    animation: 'Animation',
    color: 'Colors',
    font: 'Fonts',
    other: 'Other Tools',
  },
}

export const STYLING_LABELS: Record<Locale, Record<Styling, string>> = {
  zh: STYLING,
  en: {
    tailwind: 'Tailwind',
    'css-in-js': 'CSS-in-JS',
    'css-modules': 'CSS Modules',
    scss: 'SCSS',
    material: 'Material',
    other: 'Other',
  },
}

export const FRAMEWORK_LABELS: Record<Framework, string> = FRAMEWORKS

export type LibraryTranslation = {
  tagline?: string
  note?: string | null
  fitFor?: string | null
  caveat?: string | null
  tags?: string[]
}

/** 读取数据库条目的多语言字段（未来接入 translations JSONB 列时自动生效，缺省回退原文） */
export function localizeLibrary(lib: Library, locale: Locale) {
  const tr = (lib as Library & { translations?: Partial<Record<Locale, LibraryTranslation>> }).translations?.[locale]
  return {
    tagline: tr?.tagline ?? lib.tagline,
    note: tr?.note !== undefined ? tr.note : lib.note,
    fitFor: tr?.fitFor !== undefined ? tr.fitFor : lib.fitFor,
    caveat: tr?.caveat !== undefined ? tr.caveat : lib.caveat,
    tags: tr?.tags ?? lib.tags,
  }
}

export const MESSAGES = {
  zh: {
    skipToContent: '跳到主要内容',
    brandPrimary: '挑组件',
    brandSecondary: 'PickUI',
    navTopics: '专题',
    navAdmin: '后台',
    navLogin: '登录',
    myProfile: '我的主页',
    switchToLight: '切换到浅色模式',
    switchToDark: '切换到深色模式',

    heroTitlePrefix: '好看的组件库，我帮你',
    heroTitleAccent: '挑',
    heroTitleSuffix: '好了。',
    heroIntro: '每期精选真正好看、能直接用的 UI 组件库，附真实截图与选型点评。',
    issueFilter: (n: number) => `只看本期 ${n} 个`,
    issueFiltering: '已筛选本期',

    allUses: '全部',
    searchPlaceholder: '搜索名称、框架或特色…',
    searchAria: '搜索组件库',
    clearSearch: '清空搜索',
    filterBtn: '筛选',
    myFavorites: '我的收藏',
    kindLabel: '类型',
    allKinds: '全部',
    toolsLabel: '工具',
    frameworkLabel: '框架',
    priceLabel: '价格',
    sortLabel: '排序方式',
    sortLatest: '最新收录',
    sortIssue: '按期数优先',
    sortComponents: '组件数最多',
    reset: '重置',
    showResults: (n: number) => `查看 ${n} 个`,
    totalCount: (n: number) => `共 ${n} 个组件库`,
    clearAll: '清除全部',
    removeFilter: (label: string) => `去掉条件：${label}`,
    onlyLatestChip: (ep: string) => `只看${ep}`,

    video: '视频',
    website: '官网',
    favoriteAdd: (name: string) => `收藏 ${name}`,
    favoriteRemove: (name: string) => `取消收藏 ${name}`,
    favoriteToast: (name: string) => `已收藏「${name}」到这台设备`,
    favoriteToastSync: '，登录后多设备同步',
    closeToast: '关闭提示',

    emptyFavTitle: '还没有收藏',
    emptyFavLoggedIn: '点组件库卡片右上角的 ♡ 就能收藏。收藏会同步到你的账号。',
    emptyFavGuest: '点组件库卡片右上角的 ♡ 就能收藏。没登录时收藏只存在这台设备上，登录后会同步到账号。',
    viewAllLibraries: '去看全部组件库',
    emptyResultSuffix: ' 下没有组件库',
    emptyNone: '没有组件库',
    tryRemoveOne: '去掉一个条件试试：',
    removeOne: (label: string) => `去掉「${label}」`,
    notFoundSuggest: '想要的组件库还没收录？',
    emailAuthor: (name: string) => `发邮件告诉 ${name}`,
    browseByTopic: '按专题浏览',

    // Detail page
    allLibrariesCrumb: '全部组件库',
    newInIssue: (ep: string) => `${ep}新收录`,
    visitWebsite: '访问官网',
    watchVideo: '看博主视频讲解',
    copyLink: '复制链接',
    linkCopied: '已复制链接',
    reviewBy: (name: string) => `${name} 的点评`,
    fitForTitle: '适合谁',
    caveatTitle: '选型注意',
    verifiedAt: (ym: string) => `核实于 ${ym}`,
    evidence: '查看依据',
    factKind: '类型',
    factFramework: '框架',
    factStyling: '样式方案',
    factPrimitives: '底层原语',
    factComponents: '组件数',
    factLicense: '许可证',
    anyFramework: '不限框架',
    tbd: '待确认',
    addedOn: '收录于',
    updatedOn: '更新于',
    belongsToTopics: '所属专题：',
    similarLibraries: '同类组件库',
    allInTopic: (name: string) => `全部${name}`,
    viewAll: '查看全部',
    libNotFoundTitle: '没找到这个组件库',
    libNotFoundDesc: '可能已下架，或者链接写错了。',
    backHome: '回到首页',

    // Comments
    commentsTitle: '评论',
    commentsSortAria: '评论排序',
    commentsSortHot: '最热',
    commentsSortNew: '最新',
    commentsLoading: '加载评论…',
    commentsEmpty: '还没有评论，来说第一句吧。',
    commentPendingNotice: '评论包含链接或敏感词，审核通过后公开，目前仅你可见。',
    commentWriteReply: '写回复',
    commentWrite: '写评论',
    commentReplyPlaceholder: '回复…',
    commentPlaceholder: '说说你用它的体验，或者问问博主…',
    cancel: '取消',
    posting: '发布中…',
    post: '发布',
    loginToDiscussTitle: '登录后参与讨论',
    loginToDiscussDesc: '分享你的使用体验，或者问问博主。',
    loginOrSignup: '登录 / 注册',
    ownerBadge: '博主',
    pinnedBadge: '置顶',
    pendingBadge: '审核中 · 仅你可见',
    likeAria: (n: number) => `赞同，当前 ${n}`,
    reply: '回复',
    pin: '置顶',
    unpin: '取消置顶',
    deleteBtn: '删除',
    confirmDeleteReply: '删除这条回复？',
    confirmDeleteComment: '删除这条评论？回复也会一起删除。',

    // Footer (editorial, no social media platforms)
    footerDesc: '精选好看、能直接用的 UI 组件库与前端工具，附真实截图、适用场景与选型点评。',
    footerSuggest: '推荐组件库',
    footerExplore: '按专题浏览',
    footerApps: '我的软件',
    footerResources: '关于与接入',
    footerAllTopics: '全部专题',
    footerEmail: '联系邮箱',
    footerAiIndex: 'AI 索引',
    footerMcp: 'MCP 接入',
    footerDisclaimer: '预览截图来自各组件库官网，版权归原作者所有',
    switchLangLabel: 'English',
  },
  en: {
    skipToContent: 'Skip to main content',
    brandPrimary: 'PickUI',
    brandSecondary: 'Curated',
    navTopics: 'Topics',
    navAdmin: 'Admin',
    navLogin: 'Sign in',
    myProfile: 'My profile',
    switchToLight: 'Switch to light mode',
    switchToDark: 'Switch to dark mode',

    heroTitlePrefix: 'Hand-picked UI libraries, ',
    heroTitleAccent: 'ready to ship.',
    heroTitleSuffix: '',
    heroIntro: 'Production-ready UI libraries with real screenshots, use cases, and honest notes.',
    issueFilter: (n: number) => `Filter ${n} picks`,
    issueFiltering: 'Filtering issue',

    allUses: 'All',
    searchPlaceholder: 'Search name, framework, feature…',
    searchAria: 'Search UI libraries',
    clearSearch: 'Clear search',
    filterBtn: 'Filter',
    myFavorites: 'Saved',
    kindLabel: 'Kind',
    allKinds: 'All',
    toolsLabel: 'Tools',
    frameworkLabel: 'Framework',
    priceLabel: 'Pricing',
    sortLabel: 'Sort by',
    sortLatest: 'Recently added',
    sortIssue: 'Featured issue',
    sortComponents: 'Most components',
    reset: 'Reset',
    showResults: (n: number) => `Show ${n}`,
    totalCount: (n: number) => `${n} libraries`,
    clearAll: 'Clear all',
    removeFilter: (label: string) => `Remove filter: ${label}`,
    onlyLatestChip: (ep: string) => `${ep} only`,

    video: 'Video',
    website: 'Website',
    favoriteAdd: (name: string) => `Save ${name}`,
    favoriteRemove: (name: string) => `Remove ${name} from saved`,
    favoriteToast: (name: string) => `Saved “${name}” on this device`,
    favoriteToastSync: ' — sign in to sync across devices',
    closeToast: 'Dismiss',

    emptyFavTitle: 'No saved libraries yet',
    emptyFavLoggedIn: 'Tap ♡ on any library card to save it to your account.',
    emptyFavGuest: 'Tap ♡ on any library card to save it locally. Sign in to sync across devices.',
    viewAllLibraries: 'Browse all libraries',
    emptyResultSuffix: ' matched no libraries',
    emptyNone: 'No libraries found',
    tryRemoveOne: 'Try removing a filter:',
    removeOne: (label: string) => `Remove “${label}”`,
    notFoundSuggest: 'Missing a library you love?',
    emailAuthor: (name: string) => `Email ${name}`,
    browseByTopic: 'Browse by topic',

    // Detail page
    allLibrariesCrumb: 'All libraries',
    newInIssue: (ep: string) => `New in ${ep}`,
    visitWebsite: 'Visit Website',
    watchVideo: 'Watch Video Review',
    copyLink: 'Copy link',
    linkCopied: 'Link copied',
    reviewBy: (name: string) => `${name}'s note`,
    fitForTitle: 'Best fit for',
    caveatTitle: 'Caveat',
    verifiedAt: (ym: string) => `Verified ${ym}`,
    evidence: 'Source',
    factKind: 'Kind',
    factFramework: 'Framework',
    factStyling: 'Styling',
    factPrimitives: 'Primitives',
    factComponents: 'Components',
    factLicense: 'License',
    anyFramework: 'Framework-agnostic',
    tbd: 'TBD',
    addedOn: 'Added',
    updatedOn: 'Updated',
    belongsToTopics: 'Topics:',
    similarLibraries: 'Similar libraries',
    allInTopic: (name: string) => `All ${name}`,
    viewAll: 'View all',
    libNotFoundTitle: 'Library not found',
    libNotFoundDesc: 'It may have been removed, or the link might be incorrect.',
    backHome: 'Back to home',

    // Comments
    commentsTitle: 'Comments',
    commentsSortAria: 'Sort comments',
    commentsSortHot: 'Top',
    commentsSortNew: 'Newest',
    commentsLoading: 'Loading comments…',
    commentsEmpty: 'No comments yet. Be the first to share your thoughts.',
    commentPendingNotice: 'Your comment contains links or flagged words and is pending review (visible only to you for now).',
    commentWriteReply: 'Write a reply',
    commentWrite: 'Write a comment',
    commentReplyPlaceholder: 'Write a reply…',
    commentPlaceholder: 'Share your experience with this library or ask a question…',
    cancel: 'Cancel',
    posting: 'Posting…',
    post: 'Post',
    loginToDiscussTitle: 'Sign in to join the discussion',
    loginToDiscussDesc: 'Share your hands-on experience or ask the curator.',
    loginOrSignup: 'Sign in / Sign up',
    ownerBadge: 'Curator',
    pinnedBadge: 'Pinned',
    pendingBadge: 'Pending review · Only visible to you',
    likeAria: (n: number) => `Upvote, currently ${n}`,
    reply: 'Reply',
    pin: 'Pin',
    unpin: 'Unpin',
    deleteBtn: 'Delete',
    confirmDeleteReply: 'Delete this reply?',
    confirmDeleteComment: 'Delete this comment? Its replies will also be removed.',

    // Footer
    footerDesc: 'Hand-picked, production-ready UI libraries and frontend tools with real screenshots, use cases, and honest notes.',
    footerSuggest: 'Suggest a library',
    footerExplore: 'Explore Topics',
    footerApps: 'More Apps',
    footerResources: 'Resources',
    footerAllTopics: 'All topics',
    footerEmail: 'Email',
    footerAiIndex: 'AI Index',
    footerMcp: 'MCP Server',
    footerDisclaimer: 'Screenshots belong to their respective library authors',
    switchLangLabel: '简体中文',
  },
} as const

export type LocaleContextValue = {
  locale: Locale
  setLocale: (next: Locale) => void
  t: (typeof MESSAGES)[Locale]
}

export const LocaleContext = createContext<LocaleContextValue>({
  locale: 'zh',
  setLocale: () => {},
  t: MESSAGES.zh,
})

export function useLocale() {
  return useContext(LocaleContext)
}
