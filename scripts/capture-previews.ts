// 截取每个组件库的特色组件，生成卡片预览图 public/previews/<slug>.webp，并写回数据库。
//
// 用法：
//   pnpm previews                 截全部
//   pnpm previews coss-ui mantine 只截指定的
//
// 需要一个 Chromium：默认找 ~/.cache/ms-playwright 里的，或用 CHROME_PATH 指定。
// 网站改版后截到的位置可能不对，看一眼 public/previews 里的图，按需调整下面的 crop。
import { execSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

import { chromium } from 'playwright-core'
import sharp from 'sharp'

import { writeVariants } from '../src/server/image-variants.server'

type Shot = {
  slug: string
  /** 特色组件所在的页面 */
  url: string
  /** 这张图截的是什么，写进注释方便以后维护 */
  what: string
  /** 视口高度（有些站点内容在一屏里滚动，要把视口拉高） */
  viewportHeight?: number
  /** 截取区域，CSS 像素，相对页面左上角 */
  crop: { x: number; y: number; w: number; h: number }
  /** 区域比例和卡片不一样时，用页面背景色补边（太扁补上下，太窄补左右），而不是裁掉内容 */
  pad?: boolean
}

export const SHOTS: Shot[] = [
  { slug: 'reui', url: 'https://reui.io/', what: '首页仪表盘展示区（真实后台布局示例）', crop: { x: 51, y: 587, w: 1338, h: 797 } },
  { slug: 'sombra', url: 'https://sombra.design/', what: '渐变编辑器整体界面：左侧参数 + 分层渐变画布', crop: { x: 0, y: 0, w: 1440, h: 857 } },
  { slug: 'beui', url: 'https://beui.dev/', what: '首页首屏：标题 + 安装命令 + 导航', crop: { x: 0, y: 0, w: 1440, h: 857 } },
  { slug: 'coss-ui', url: 'https://coss.com/ui/chat', what: 'Chat UI 完整对话窗口（含 Composer 输入框）', crop: { x: 852, y: 150, w: 470, h: 625 }, pad: true },
  { slug: 'great-ui', url: 'https://www.great-ui.com/components/deployment-checklist', what: 'Deployment Checklist 组件（暗色）', crop: { x: 340, y: 222, w: 760, h: 453 } },
  { slug: 'bencho', url: 'https://bencho.dev/', what: '首页的交互组件卡片', viewportHeight: 1500, crop: { x: 20, y: 595, w: 920, h: 548 } },
  { slug: 'shadcn-ui', url: 'https://ui.shadcn.com/', what: '首页示例：图表卡片 + 表单卡片', crop: { x: 379, y: 432, w: 684, h: 407 } },
  { slug: 'aceternity-ui', url: 'https://ui.aceternity.com/components/spotlight-new', what: 'Spotlight 光效', crop: { x: 389, y: 545, w: 662, h: 394 } },
  { slug: 'magic-ui', url: 'https://magicui.design/docs/components/bento-grid', what: 'Bento Grid', crop: { x: 330, y: 440, w: 705, h: 420 } },
  { slug: 'mantine', url: 'https://mantine.dev/dates/date-picker/', what: 'DatePicker 日历', crop: { x: 450, y: 560, w: 480, h: 286 } },
  { slug: 'ant-design', url: 'https://ant.design/components/table', what: 'Table 表格（带标签和操作）', crop: { x: 360, y: 1825, w: 900, h: 300 }, pad: true },
  { slug: 'element-plus', url: 'https://element-plus.org/en-US/component/table.html', what: 'Table with status 状态表格', crop: { x: 330, y: 1950, w: 820, h: 290 }, pad: true },
  { slug: 'naive-ui', url: 'https://www.naiveui.com/en-US/dark/components/data-table', what: 'DataTable（暗色主题）', crop: { x: 290, y: 440, w: 900, h: 536 } },
  { slug: 'vuetify', url: 'https://vuetifyjs.com/en/', what: '首页 Component Gallery 仪表盘', crop: { x: 235, y: 1128, w: 969, h: 577 } },
  { slug: 'skeleton', url: 'https://themes.skeleton.dev/themes/create', what: '主题生成器的组件预览', crop: { x: 20, y: 230, w: 940, h: 560 } },
  { slug: 'shadcn-svelte', url: 'https://www.shadcn-svelte.com/', what: '首页示例：付款阈值 + 转账卡片', crop: { x: 731, y: 828, w: 687, h: 409 } },
  { slug: 'angular-material', url: 'https://material.angular.dev/', what: '首页 Featured components：Datepicker、Input', viewportHeight: 2200, crop: { x: 178, y: 890, w: 727, h: 300 }, pad: true },
  { slug: 'primeng', url: 'https://primeng.org/table', what: 'Table 商品表格', crop: { x: 371, y: 259, w: 759, h: 452 } },
  { slug: 'tailwind-plus', url: 'https://salient.tailwindui.com/', what: 'Tailwind Plus 官方模板 Salient 的首屏', crop: { x: 230, y: 210, w: 980, h: 583 } },
  { slug: 'heroui', url: 'https://heroui.com/', what: '首页组件展示：验证码、按钮、注册卡片', viewportHeight: 1400, crop: { x: 480, y: 480, w: 760, h: 452 } },
  { slug: 'watermelon-ui', url: 'https://ui.watermelon.sh/', what: '首页模板拼贴', crop: { x: 300, y: 880, w: 840, h: 500 } },
]

/** 卡片预览区的宽高比 */
const RATIO = 1.68
const OUT_WIDTH = 1200
const OUT_DIR = 'public/previews'

function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH
  const home = process.env.HOME ?? ''
  const found = execSync(
    `find ${join(home, '.cache/ms-playwright')} -type f \\( -name chrome-headless-shell -o -name chrome \\) 2>/dev/null | sort -r | head -1`,
  )
    .toString()
    .trim()
  if (!found) throw new Error('没找到 Chromium，请设置 CHROME_PATH')
  return found
}

async function capture(shot: Shot, browser: Awaited<ReturnType<typeof chromium.launch>>) {
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: shot.viewportHeight ?? 900 },
    deviceScaleFactor: 2,
    colorScheme: 'light',
    locale: 'en-US',
  })
  const page = await ctx.newPage()
  try {
    await page.goto(shot.url, { waitUntil: 'domcontentloaded', timeout: 45_000 })
    await page.waitForTimeout(7000)
    // 关掉 Cookie 提示和弹窗
    for (const name of ['Okay, got it', 'Accept all', 'Accept', 'Got it', 'Close']) {
      const btn = page.getByRole('button', { name, exact: true }).first()
      if (await btn.isVisible().catch(() => false)) {
        await btn.click().catch(() => {})
        await page.waitForTimeout(600)
      }
    }
    const { x, y, w, h } = shot.crop
    const png = await page.screenshot({ fullPage: true, clip: { x, y, width: w, height: h } })
    let img = sharp(png)
    if (shot.pad && Math.abs(w / h - RATIO) > 0.02) {
      const { data } = await sharp(png).extract({ left: 2, top: 2, width: 1, height: 1 }).raw().toBuffer({ resolveWithObject: true })
      const background = { r: data[0]!, g: data[1]!, b: data[2]! }
      const pw = w * 2
      const ph = h * 2
      const ext =
        pw / ph > RATIO
          ? { top: Math.floor((pw / RATIO - ph) / 2), bottom: Math.ceil((pw / RATIO - ph) / 2), left: 0, right: 0 }
          : { left: Math.floor((ph * RATIO - pw) / 2), right: Math.ceil((ph * RATIO - pw) / 2), top: 0, bottom: 0 }
      img = sharp(await img.extend({ ...ext, background }).png().toBuffer())
    }
    const out = join(OUT_DIR, `${shot.slug}.webp`)
    await img
      .resize({ width: OUT_WIDTH, height: Math.round(OUT_WIDTH / RATIO), fit: 'cover', position: 'top' })
      .webp({ quality: 80 })
      .toFile(out)
    await writeVariants(out, await readFile(out))
    return out
  } finally {
    await ctx.close()
  }
}

async function main() {
  const only = process.argv.slice(2)
  const list = only.length ? SHOTS.filter((s) => only.includes(s.slug)) : SHOTS
  if (!list.length) throw new Error(`没有匹配的 slug：${only.join(', ')}`)
  if (!existsSync(OUT_DIR)) mkdirSync(OUT_DIR, { recursive: true })

  const browser = await chromium.launch({ executablePath: findChrome() })
  const done: string[] = []
  const failed: string[] = []
  // 一次并发 4 个，避免太占资源
  for (let i = 0; i < list.length; i += 4) {
    await Promise.all(
      list.slice(i, i + 4).map(async (s) => {
        try {
          console.log('✓', await capture(s, browser), `— ${s.what}`)
          done.push(s.slug)
        } catch (e) {
          console.log('✗', s.slug, e instanceof Error ? e.message.split('\n')[0] : e)
          failed.push(s.slug)
        }
      }),
    )
  }
  await browser.close()

  if (done.length && process.env.DATABASE_URL) {
    const { db } = await import('../src/db/index')
    const { libraries } = await import('../src/db/schema')
    const { inArray, sql } = await import('drizzle-orm')
    await db
      .update(libraries)
      .set({ preview: sql`jsonb_set(${libraries.preview}, '{image}', to_jsonb('/previews/' || ${libraries.slug} || '.webp'))`, updatedAt: new Date() })
      .where(inArray(libraries.slug, done))
    await db.$client.end()
    console.log(`已更新数据库里 ${done.length} 个组件库的预览图`)
  }
  if (failed.length) {
    console.log(`失败：${failed.join(', ')}`)
    process.exitCode = 1
  }
}

void main()
