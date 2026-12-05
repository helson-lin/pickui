// 站点和博主信息。

export const site = {
  /** 网站名 */
  name: '挑组件',
  /** 线上地址（换域名时改这里，同时改 .env.local 的 BETTER_AUTH_URL）：canonical / sitemap / og:image 都用它拼绝对地址 */
  url: 'https://pickui.jarin.me',
  nameEn: 'PickUI',
  fullName: '挑组件 PickUI',
  tagline: '好看的 UI 组件库，帮你挑好了',
  /** 博主（你的自媒体账号名），用在「关注 xxx」「xxx 的点评」等地方 */
  accountName: 'JarinHe',
  /** 博主头像，放到 public/ 下后填路径，如 '/brand/jarinhe.jpg'；留空用生成头像 */
  creatorAvatar: null as string | null,
  /** 首屏博主的一句话 */
  creatorIntro: '我每期会挑几个真正好看、能直接用的组件库，附上真实截图和我的点评。',
  /** 品牌色：白字在上面需要满足 4.5:1 对比度 */
  brandColor: '#123BFF',
  platforms: [
    { name: '小红书', icon: 'xiaohongshu' as const, url: '#follow' },
    { name: '抖音', icon: 'douyin' as const, url: '#follow' },
    { name: 'B 站', icon: 'bilibili' as const, url: '#follow' },
  ],
  /** 联系方式：页脚「联系我」和「推荐组件库」都用这里 */
  contact: {
    email: 'jarinhe@proton.me',
    github: 'https://github.com/helson-lin',
  },
  /** 页脚展示的个人软件作品 */
  products: [
    {
      name: 'FanBar',
      url: 'https://getfanbar.com/?utm_source=pickui.jarin.me&utm_medium=referral&utm_campaign=footer&ref=pickui.jarin.me',
      desc: 'macOS 风扇控制与温度监控',
      descEn: 'macOS fan control & temps',
    },
    {
      name: 'Framecho',
      url: 'https://getframecho.com/?utm_source=pickui.jarin.me&utm_medium=referral&utm_campaign=footer&ref=pickui.jarin.me',
      desc: 'macOS 截图与录屏剪辑工具',
      descEn: 'macOS screenshot & studio',
    },
  ],
  /** 公众号二维码图片路径；留空则页脚不显示二维码 */
  qrCode: null as string | null,
  /** 本期的默认值：只在后台还没设置过「本期」时使用。之后在后台「期数」页或 MCP 的 set_current_episode 修改 */
  defaultEpisode: {
    issue: 1,
    title: 'AI 对话、无障碍、微交互：这周发现的 3 个 React 组件库',
    titleEn: 'AI Chat, Accessibility & Micro-interactions: 3 React picks this week',
  },
}

export type Episode = { issue: number; title: string; titleEn?: string }

export const episodeLabel = (issue: number) => `第 ${issue} 期`
