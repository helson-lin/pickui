// 组件库的所有可选值。首页筛选、数据库校验、MCP 的 get_taxonomy 都从这里取。

export const FRAMEWORKS = {
  react: 'React',
  vue: 'Vue',
  svelte: 'Svelte',
  angular: 'Angular',
  html: 'HTML',
} as const

export const USES = {
  ai: 'AI 界面',
  motion: '动效 & 微交互',
  landing: '落地页',
  admin: '中后台',
  base: '通用基础组件',
} as const

export const PRICES = {
  free: '免费',
  freemium: '免费 + Pro',
  paid: '付费',
  unknown: '定价待确认',
} as const

export const STYLING = {
  tailwind: 'Tailwind',
  'css-in-js': 'CSS-in-JS',
  'css-modules': 'CSS Modules',
  scss: 'SCSS',
  material: 'Material',
  other: '其他',
} as const

export const PREVIEW_KINDS = [
  'chat',
  'kit',
  'micro',
  'form',
  'glow',
  'marquee',
  'calendar',
  'admin',
  'material',
  'theme',
  'hero',
] as const

export type Framework = keyof typeof FRAMEWORKS
export type Use = keyof typeof USES
export type Price = keyof typeof PRICES
export type Styling = keyof typeof STYLING
export type PreviewKind = (typeof PREVIEW_KINDS)[number]

export const keysOf = <T extends Record<string, string>>(o: T) =>
  Object.keys(o) as Array<keyof T & string>

/** 条目类型：组件库，或某类前端工具。首页次要筛选、详情页「类型」用它 */
export const KINDS = {
  library: '组件库',
  background: '背景与渐变',
  icons: '图标',
  animation: '动效工具',
  color: '配色',
  font: '字体',
  other: '其他工具',
} as const

export type Kind = keyof typeof KINDS

export const isTool = (k: Kind) => k !== 'library'
