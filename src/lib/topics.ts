// 专题落地页：每个专题是一个可被搜索到的分类页（/topics/react、/topics/react-motion……）。
// 首页的 ?fw= / ?use= 筛选不进索引（canonical 都指向首页），搜索流量靠这些页面承接。
import { site } from '#/config/site'
import type { Library } from '#/db/schema'
import type { Locale } from './i18n'
import type { Framework, Kind, Use } from './taxonomy'

type Matchable = Pick<Library, 'kind' | 'frameworks' | 'uses' | 'price'>

export type Topic = {
  slug: string
  /** 页面 h1，也是搜索词本身，如「React 动效组件库」 */
  name: string
  nameEn: string
  group: 'framework' | 'use' | 'combo' | 'tool' | 'price'
  /** 一两句人话导语，出现在页面和 description 里 */
  intro: string
  introEn: string
  match: (l: Matchable) => boolean
}

export const topicName = (t: Topic, locale: Locale = 'zh') => (locale === 'en' ? t.nameEn : t.name)
export const topicIntro = (t: Topic, locale: Locale = 'zh') => (locale === 'en' ? t.introEn : t.intro)

/** 少于这个数量的专题算「薄页面」：noindex，不进 sitemap，也不在站内链接 */
export const TOPIC_MIN_ITEMS = 2

const lib = (l: Matchable) => l.kind === 'library'
const fw = (f: Framework) => (l: Matchable) => lib(l) && l.frameworks.includes(f)
const use = (u: Use) => (l: Matchable) => lib(l) && l.uses.includes(u)
const both = (f: Framework, u: Use) => (l: Matchable) => fw(f)(l) && l.uses.includes(u)
const kind = (k: Kind) => (l: Matchable) => l.kind === k

export const TOPICS: Topic[] = [
  {
    slug: 'react',
    name: 'React 组件库',
    nameEn: 'React UI Libraries',
    group: 'framework',
    intro: 'React 生态里值得用的 UI 组件库：既有 shadcn 式复制源码、样式完全自己掌控的，也有开箱即用的完整设计系统。',
    introEn: 'Production-ready React UI libraries—from shadcn-style copy-paste primitives to complete design systems.',
    match: fw('react'),
  },
  {
    slug: 'vue',
    name: 'Vue 组件库',
    nameEn: 'Vue UI Libraries',
    group: 'framework',
    intro: '支持 Vue 3 的 UI 组件库，覆盖中后台、通用基础组件和动效。',
    introEn: 'Vue 3 UI component libraries covering dashboards, core primitives, and motion.',
    match: fw('vue'),
  },
  {
    slug: 'svelte',
    name: 'Svelte 组件库',
    nameEn: 'Svelte UI Libraries',
    group: 'framework',
    intro: '能直接用在 Svelte / SvelteKit 项目里的 UI 组件库。',
    introEn: 'UI component libraries built for Svelte and SvelteKit applications.',
    match: fw('svelte'),
  },
  {
    slug: 'angular',
    name: 'Angular 组件库',
    nameEn: 'Angular UI Libraries',
    group: 'framework',
    intro: '面向 Angular 项目的 UI 组件库，多数自带完整的设计规范。',
    introEn: 'UI component suites for Angular with comprehensive design guidelines.',
    match: fw('angular'),
  },
  {
    slug: 'html',
    name: '不限框架的 HTML 组件库',
    nameEn: 'Framework-agnostic HTML UI',
    group: 'framework',
    intro: '纯 HTML / CSS（多为 Tailwind）写成的组件，任何框架都能直接用。',
    introEn: 'Pure HTML & CSS (mostly Tailwind) components that work in any stack.',
    match: fw('html'),
  },

  {
    slug: 'ai',
    name: 'AI 对话界面组件库',
    nameEn: 'AI Chat & Copilot UI',
    group: 'use',
    intro: '做 AI 产品时用得上的组件：对话气泡、输入框（Composer）、流式输出、思考过程展示。',
    introEn: 'Components for AI products: chat threads, composers, streaming output, and reasoning traces.',
    match: use('ai'),
  },
  {
    slug: 'motion',
    name: '动效组件库',
    nameEn: 'Motion & Micro-interaction UI',
    group: 'use',
    intro: '带动效和微交互的组件库：弹簧动画、滚动特效、按钮手感，复制源码再调参数。',
    introEn: 'Animated UI kits with spring physics, scroll effects, and tactile micro-interactions.',
    match: use('motion'),
  },
  {
    slug: 'landing',
    name: '落地页组件库',
    nameEn: 'Landing Page UI Blocks',
    group: 'use',
    intro: '做落地页、品牌站要用的 Hero 区、背景特效和营销区块。',
    introEn: 'Hero sections, background effects, and marketing blocks for product launches.',
    match: use('landing'),
  },
  {
    slug: 'admin',
    name: '中后台组件库',
    nameEn: 'Admin & Dashboard UI',
    group: 'use',
    intro: '做管理后台要用的组件：表格、表单、数据看板、甘特图和看板。',
    introEn: 'Heavy-duty data tables, forms, dashboards, Gantt charts, and Kanban boards.',
    match: use('admin'),
  },
  {
    slug: 'base',
    name: '通用基础组件库',
    nameEn: 'Core UI Primitives',
    group: 'use',
    intro: '按钮、表单、弹窗这类每个项目都要用的基础组件，适合从零搭产品界面。',
    introEn: 'Foundational buttons, inputs, dialogs, and primitives for building apps from scratch.',
    match: use('base'),
  },

  {
    slug: 'react-motion',
    name: 'React 动效组件库',
    nameEn: 'React Motion UI Libraries',
    group: 'combo',
    intro: 'React 项目里加动效最省事的组件库，多数基于 Motion（Framer Motion），复制即用。',
    introEn: 'The fastest way to add Motion-powered spring animations to React apps.',
    match: both('react', 'motion'),
  },
  {
    slug: 'react-ai',
    name: 'React AI 组件库',
    nameEn: 'React AI UI Libraries',
    group: 'combo',
    intro: '用 React 做 AI 对话、助手界面时可以直接拿来用的组件库。',
    introEn: 'Drop-in React components for AI chat and copilot interfaces.',
    match: both('react', 'ai'),
  },
  {
    slug: 'react-landing',
    name: 'React 落地页组件库',
    nameEn: 'React Landing Page UI',
    group: 'combo',
    intro: '用 React 搭落地页的现成区块和特效组件。',
    introEn: 'Ready-made React sections and effects for high-converting landing pages.',
    match: both('react', 'landing'),
  },
  {
    slug: 'react-admin',
    name: 'React 后台组件库',
    nameEn: 'React Admin UI Libraries',
    group: 'combo',
    intro: '用 React 做中后台：数据表格、表单、仪表盘布局。',
    introEn: 'React component suites for data tables, enterprise forms, and dashboards.',
    match: both('react', 'admin'),
  },
  {
    slug: 'vue-admin',
    name: 'Vue 后台组件库',
    nameEn: 'Vue Admin UI Libraries',
    group: 'combo',
    intro: '用 Vue 做中后台最常见的选择，组件齐全、文档成熟。',
    introEn: 'Mature Vue 3 UI libraries built for admin panels and internal tools.',
    match: both('vue', 'admin'),
  },

  {
    slug: 'free',
    name: '免费 UI 组件库',
    nameEn: 'Free UI Libraries',
    group: 'price',
    intro: '完全免费可商用的组件库（具体以各自的许可证为准）。',
    introEn: 'Free and open-source UI libraries (check each project license for details).',
    match: (l) => lib(l) && l.price === 'free',
  },

  {
    slug: 'icons',
    name: '图标库',
    nameEn: 'Icon Libraries',
    group: 'tool',
    intro: '前端项目常用的 SVG 图标库。',
    introEn: 'Crisp SVG icon sets for modern web apps.',
    match: kind('icons'),
  },
  {
    slug: 'backgrounds',
    name: '背景与渐变工具',
    nameEn: 'Background & Gradient Tools',
    group: 'tool',
    intro: '生成渐变、网格、噪点背景并导出代码的工具。',
    introEn: 'Generators for layered gradients, meshes, and noise backgrounds with code export.',
    match: kind('background'),
  },
  {
    slug: 'animation',
    name: '前端动画库',
    nameEn: 'Web Animation Libraries',
    group: 'tool',
    intro: '动画引擎和动效工具，如 Motion、GSAP、Lottie。',
    introEn: 'Animation engines and motion tools such as Motion, GSAP, and Lottie.',
    match: kind('animation'),
  },
  {
    slug: 'color',
    name: '配色工具',
    nameEn: 'Color & Palette Tools',
    group: 'tool',
    intro: '生成配色方案、主题色板的工具。',
    introEn: 'Tools for crafting accessible color scales and theme palettes.',
    match: kind('color'),
  },
  {
    slug: 'fonts',
    name: '字体工具',
    nameEn: 'Typography & Font Tools',
    group: 'tool',
    intro: '挑选和搭配网页字体的工具。',
    introEn: 'Curated tools for discovering and pairing web typography.',
    match: kind('font'),
  },
]

export const topicBySlug = (slug: string) => TOPICS.find((t) => t.slug === slug)

export const topicItems = <T extends Matchable>(t: Topic, libs: T[]) => libs.filter((l) => t.match(l))

/** 有足够条目、值得被索引和链接的专题，附带条目数 */
export function liveTopics<T extends Matchable>(libs: T[]) {
  return TOPICS.map((t) => ({ topic: t, n: topicItems(t, libs).length })).filter((x) => x.n >= TOPIC_MIN_ITEMS)
}

/** 某个条目所属的、可链接的专题（详情页内链、上新推送用） */
export function topicsOf<T extends Matchable>(l: Matchable, libs: T[]) {
  return liveTopics(libs).filter((x) => x.topic.match(l))
}

export const topicPath = (slug: string) => `/topics/${slug}`

const SPECIFICITY: Topic['group'][] = ['combo', 'tool', 'use', 'framework', 'price']

/** 条目的「主专题」：取最具体的那个，用在面包屑和「查看全部」 */
export function primaryTopic<T extends Matchable>(l: Matchable, libs: T[]) {
  const mine = topicsOf(l, libs)
  for (const g of SPECIFICITY) {
    const hit = mine.find((x) => x.topic.group === g)
    if (hit) return hit.topic
  }
  return null
}

/** 专题页的 title / description */
export function topicSeo(t: Topic, items: Array<{ name: string }>, year: number) {
  const names = items.slice(0, 4).map((l) => l.name).join('、')
  return {
    title: `${t.name}推荐（${year}）：${items.length} 个精选 · ${site.fullName}`,
    description: `${t.intro}${items.length ? `收录 ${names}${items.length > 4 ? ' 等' : ''} ${items.length} 个，` : ''}每个都附真实截图、适用场景和 ${site.accountName} 的点评。`,
  }
}
