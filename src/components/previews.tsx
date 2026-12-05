import type { CSSProperties, ReactNode } from 'react'

import type { Preview } from '#/db/schema'
import { CARD_SIZES, srcSetOf } from '#/lib/image-variants'

// 卡片预览：有截图（preview.image，由 pnpm previews 生成）就显示截图，没有就用手绘示意。

type T = Record<string, string>

const Bubble = ({ me, children, style }: { me?: boolean; children: ReactNode; style?: CSSProperties }) => (
  <div
    className={
      me
        ? 'self-end rounded-[12px_12px_4px_12px] bg-ink px-[11px] py-[7px] text-[12px] text-white'
        : 'max-w-[75%] self-start rounded-[12px_12px_12px_4px] border border-[#E7E5E4] bg-white px-[11px] py-[7px] text-[12px] text-[#3f3f46]'
    }
    style={style}
  >
    {children}
  </div>
)

function Chat() {
  return (
    <div className="flex h-full flex-col gap-2 bg-[#F4F4F3] px-5 py-[18px]">
      <Bubble me>帮我总结这份周报</Bubble>
      <Bubble>本周完成 3 个需求，主要风险在…</Bubble>
      <div className="flex gap-1 self-start rounded-xl border border-[#E7E5E4] bg-white px-3 py-[9px]">
        {[0, 0.2, 0.4].map((d) => (
          <span key={d} className="a-blink size-1.5 rounded-full bg-muted" style={{ animationDelay: `${d}s` }} />
        ))}
      </div>
      <div className="mt-auto flex items-center gap-2 rounded-xl border border-[#D6D3D1] bg-white py-1.5 pr-1.5 pl-3 text-[12px] text-[#78716c]">
        <span className="flex-1">输入消息…</span>
        <span className="rounded-[5px] border border-[#E7E5E4] px-[5px] font-mono text-[11px]">⌘K</span>
        <span className="grid size-[26px] place-items-center rounded-lg bg-ink">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
        </span>
      </div>
    </div>
  )
}

function Kit() {
  const Toggle = ({ on, off }: { on: string; off: string }) => (
    <span className="relative h-[18px] w-8 rounded-[9px]" style={{ background: on }}>
      <span className="absolute top-0.5 right-0.5 size-3.5 rounded-full" style={{ background: off }} />
    </span>
  )
  return (
    <div className="grid h-full grid-cols-2">
      <div className="flex flex-col items-start gap-3 bg-white p-5">
        <span className="font-mono text-[11px] text-[#57534e]">Light</span>
        <span className="rounded-lg bg-[#4338CA] px-3.5 py-[7px] text-[12px] font-semibold text-white shadow-[0_0_0_2px_#fff,0_0_0_4px_#4338CA]">Button</span>
        <span className="flex items-center gap-2 text-[12px]"><Toggle on="#4338CA" off="#fff" />通知</span>
        <span className="flex items-center gap-2 text-[12px]">
          <span className="grid size-4 place-items-center rounded bg-[#4338CA] text-white"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5 10 17 19 7" /></svg></span>
          记住我
        </span>
      </div>
      <div className="flex flex-col items-start gap-3 bg-[#0A0A0B] p-5">
        <span className="font-mono text-[11px] text-[#A1A1AA]">Dark</span>
        <span className="rounded-lg bg-[#A5B4FC] px-3.5 py-[7px] text-[12px] font-semibold text-[#0A0A0B]">Button</span>
        <span className="flex items-center gap-2 text-[12px] text-[#E4E4E7]"><Toggle on="#A5B4FC" off="#0A0A0B" />通知</span>
        <span className="rounded border border-[#166534] px-1.5 font-mono text-[10px] font-semibold text-[#BBF7D0]">WCAG AA ✓</span>
      </div>
    </div>
  )
}

function Micro() {
  return (
    <div className="flex h-full items-center justify-center gap-[30px] bg-[#FFF8F1]">
      <div className="flex flex-col items-center gap-1.5">
        <span className="grid size-[54px] place-items-center rounded-full bg-white shadow-[0_6px_16px_-6px_rgba(225,29,72,.35)]">
          <svg className="a-pulse" width="24" height="24" viewBox="0 0 24 24" fill="#E11D48"><path d="M12 21s-7.5-4.6-9.5-9.3C1.2 8.4 3.3 5 6.8 5c2 0 3.4 1.1 4.2 2.4h2C13.8 6.1 15.2 5 17.2 5c3.5 0 5.6 3.4 4.3 6.7C19.5 16.4 12 21 12 21Z" /></svg>
        </span>
        <span className="font-mono text-[12px] text-[#57534e]">128</span>
      </div>
      <span className="a-track relative block h-6 w-10 rounded-xl">
        <span className="a-knob absolute top-0.5 left-0.5 block size-5 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,.25)]" />
      </span>
      <div className="relative flex flex-col items-center">
        <span className="a-pop absolute -top-[30px] rounded-md bg-ink px-2 py-[3px] text-[11px] whitespace-nowrap text-white">已复制 ✓</span>
        <span className="rounded-lg bg-white px-3 py-[7px] text-[12px] font-medium shadow-[0_0_0_1px_#FED7AA]">复制</span>
      </div>
    </div>
  )
}

function Form({ t }: { t: T }) {
  const field = { border: `1px solid ${t.line}`, color: t.ink }
  return (
    <div className="grid h-full place-items-center" style={{ background: t.bg }}>
      <div className="flex w-[236px] flex-col gap-2 rounded-xl p-3.5 shadow-[0_12px_28px_-14px_rgba(0,0,0,.25)]" style={{ background: t.card, border: `1px solid ${t.line}` }}>
        <div className="flex items-center justify-between">
          <span className="text-[13px] font-semibold" style={{ color: t.ink }}>创建账户</span>
          <span className="relative h-[15px] w-[26px] rounded-lg" style={{ background: t.accent }}>
            <span className="absolute top-0.5 right-0.5 size-[11px] rounded-full" style={{ background: t.accentFg }} />
          </span>
        </div>
        <span className="text-[11px]" style={{ color: t.muted }}>邮箱</span>
        <span className="flex h-[26px] items-center rounded-md px-2 text-[11px]" style={field}>m@example.com</span>
        <span className="text-[11px]" style={{ color: t.muted }}>密码</span>
        <span className="flex h-[26px] items-center rounded-md px-2 text-[11px] tracking-[2px]" style={field}>••••••••</span>
        <span className="mt-0.5 grid h-7 place-items-center rounded-md text-[12px] font-semibold" style={{ background: t.accent, color: t.accentFg }}>注册</span>
      </div>
    </div>
  )
}

function Glow() {
  return (
    <div
      className="flex h-full flex-col justify-center px-7"
      style={{
        background:
          'radial-gradient(ellipse at 25% -10%, rgba(139,92,246,.55), transparent 60%), radial-gradient(ellipse at 90% 110%, rgba(56,189,248,.35), transparent 55%), #050507',
      }}
    >
      <span className="font-mono text-[11px] tracking-[.08em] text-[#C4B5FD]">SPOTLIGHT</span>
      <span className="mt-2 text-[28px] leading-[1.1] font-bold tracking-[-0.03em] text-[#FAFAFA]">
        Build something
        <br />
        that glows.
      </span>
      <div className="relative mt-4 h-px overflow-hidden bg-white/15">
        <div className="a-beam absolute top-0 left-0 h-px w-[30%] bg-[linear-gradient(90deg,transparent,#A78BFA,#38BDF8,transparent)]" />
      </div>
    </div>
  )
}

function Marquee() {
  const items = [
    ['#FDE68A', 'Alice · 太好用了'],
    ['#BFDBFE', 'Ben · 省了一周'],
    ['#FBCFE8', 'Chen · 动效很顺'],
  ]
  return (
    <div className="flex h-full flex-col justify-center gap-5 bg-white">
      <div className="flex items-center justify-center gap-[18px]">
        <span className="a-shimmer rounded-full bg-[linear-gradient(110deg,#0A0A0A_40%,#6B6B6B_50%,#0A0A0A_60%)] bg-[length:200%_100%] px-5 py-2.5 text-[13px] font-semibold text-white">
          Shimmer Button
        </span>
        <span className="font-mono text-[22px] font-medium">12,480</span>
      </div>
      <div className="overflow-hidden">
        <div className="a-marquee flex w-max gap-2.5">
          {[...items, ...items].map(([c, label], i) => (
            <span key={i} className="flex items-center gap-1.5 rounded-full border border-[#E7E5E4] py-[5px] pr-3 pl-[5px] text-[12px] text-[#3f3f46]">
              <span className="size-[18px] rounded-full" style={{ background: c }} />
              {label}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

function Calendar() {
  const days = Array.from({ length: 21 }, (_, i) => i - 2)
  return (
    <div className="grid h-full place-items-center bg-[#EEF2F6]">
      <div className="w-[240px] rounded-[10px] bg-white px-3 py-2.5 shadow-[0_12px_28px_-14px_rgba(0,0,0,.25)]">
        <div className="mb-1.5 flex items-center justify-between text-[12px] font-semibold text-[#212529]">
          <span>‹</span>
          <span>2026 年 10 月</span>
          <span>›</span>
        </div>
        <div className="mb-0.5 grid grid-cols-7 text-center text-[10px] text-[#868E96]">
          {['一', '二', '三', '四', '五', '六', '日'].map((d) => <span key={d}>{d}</span>)}
        </div>
        <div className="grid grid-cols-7 gap-y-0.5">
          {days.map((n) => {
            const edge = n === 8 || n === 12
            const inRange = n >= 8 && n <= 12
            return (
              <span
                key={n}
                className="grid h-[22px] place-items-center text-[11px]"
                style={{
                  background: edge ? '#228BE6' : inRange ? '#E7F5FF' : 'transparent',
                  color: edge ? '#fff' : inRange ? '#1864AB' : '#212529',
                  borderRadius: edge ? 4 : 0,
                }}
              >
                {n > 0 ? n : ''}
              </span>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function Admin({ t }: { t: T }) {
  const rows = [
    ['张三', '启用', '#15803D', '#F0FDF4', '#BBF7D0'],
    ['李四', '待审核', '#B45309', '#FFFBEB', '#FDE68A'],
    ['王五', '停用', '#6B7280', '#F9FAFB', '#E5E7EB'],
  ]
  return (
    <div className="flex h-full bg-[#F5F7FA]">
      <div className="flex w-[46px] flex-col items-center gap-2.5 pt-4" style={{ background: t.side, borderRight: `1px solid ${t.sideLine}` }}>
        <span className="size-5 rounded-[5px]" style={{ background: t.accent }} />
        {[0, 1, 2].map((i) => <span key={i} className="h-1 w-4 rounded-sm" style={{ background: t.sideIcon }} />)}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2 px-4 py-3.5">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-semibold text-[#1F2937]">用户管理</span>
          <span className="rounded px-[9px] py-[3px] text-[11px] text-white" style={{ background: t.accent }}>+ 新建</span>
        </div>
        <div className="rounded border border-[#E5E7EB] bg-white text-[11px] text-[#374151]">
          <div className="grid grid-cols-3 border-b border-[#E5E7EB] bg-[#FAFAFA] px-2.5 py-1.5 font-medium text-[#6B7280]">
            <span>姓名</span><span>状态</span><span>操作</span>
          </div>
          {rows.map(([name, status, fg, bg, line], i) => (
            <div key={name} className={`grid grid-cols-3 items-center px-2.5 py-[7px] ${i < 2 ? 'border-b border-[#F3F4F6]' : ''}`}>
              <span>{name}</span>
              <span><span className="rounded-[3px] px-[5px] text-[10px]" style={{ color: fg, background: bg, border: `1px solid ${line}` }}>{status}</span></span>
              <span style={{ color: t.accent }}>编辑</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function Material({ t }: { t: T }) {
  return (
    <div className="relative h-full bg-[#F5F5F5]">
      <div className="flex h-[46px] items-center gap-3 px-4 text-white shadow-[0_2px_4px_rgba(0,0,0,.2)]" style={{ background: t.accent }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        <span className="text-[14px] font-medium">Inbox</span>
      </div>
      <div className="mx-4 my-3 rounded bg-white shadow-[0_1px_3px_rgba(0,0,0,.18)]">
        {[
          ['周会纪要', '明天 10:00 · 会议室 A', t.accent],
          ['设计评审', '周五 14:00', t.fab],
        ].map(([title, sub, c], i) => (
          <div key={title} className={`flex items-center gap-2.5 px-3 py-[9px] ${i === 0 ? 'border-b border-[#EEEEEE]' : ''}`}>
            <span className="size-[26px] rounded-full opacity-25" style={{ background: c }} />
            <span className="flex-1">
              <span className="block text-[12px] text-[#212121]">{title}</span>
              <span className="block text-[10px] text-[#757575]">{sub}</span>
            </span>
          </div>
        ))}
      </div>
      <span className="absolute right-[18px] bottom-4 grid size-11 place-items-center shadow-[0_3px_6px_rgba(0,0,0,.25)]" style={{ background: t.fab, borderRadius: t.fabR }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
      </span>
    </div>
  )
}

function Theme() {
  const themes = [
    { bg: '#FFFFFF', ink: '#0F172A', btn: '#0FBA81', btnFg: '#fff', r: '6px', sw: ['#0FBA81', '#4F46E5', '#F59E0B'], swR: '3px', name: 'cerberus', nameC: '#475569', font: undefined },
    { bg: '#1E1B4B', ink: '#F5F3FF', btn: '#F472B6', btnFg: '#1E1B4B', r: '999px', sw: ['#F472B6', '#A78BFA', '#67E8F9'], swR: '50%', name: 'vintage', nameC: '#C7D2FE', font: 'Georgia, serif' },
    { bg: '#FEF3C7', ink: '#451A03', btn: '#92400E', btnFg: '#FEF3C7', r: '0', sw: ['#92400E', '#D97706', '#65A30D'], swR: '0', name: 'rocket', nameC: '#78350F', font: 'var(--font-mono)' },
  ]
  return (
    <div className="grid h-full grid-cols-3">
      {themes.map((th) => (
        <div key={th.name} className="flex flex-col items-start gap-2.5 px-3.5 py-[18px]" style={{ background: th.bg }}>
          <span className="text-[20px] font-bold" style={{ color: th.ink, fontFamily: th.font }}>Aa</span>
          <span className="px-2.5 py-[5px] text-[11px] font-semibold" style={{ background: th.btn, color: th.btnFg, borderRadius: th.r }}>Button</span>
          <span className="flex gap-[3px]">
            {th.sw.map((c) => <span key={c} className="size-3" style={{ background: c, borderRadius: th.swR }} />)}
          </span>
          <span className="mt-auto font-mono text-[10px]" style={{ color: th.nameC }}>{th.name}</span>
        </div>
      ))}
    </div>
  )
}

function Hero() {
  return (
    <div className="flex h-full flex-col gap-2.5 bg-white px-5 py-3.5">
      <div className="flex items-center gap-2.5">
        <span className="size-3.5 rounded bg-[#4F46E5]" />
        {[0, 1, 2].map((i) => <span key={i} className="h-1 w-[26px] rounded-sm bg-[#E5E7EB]" />)}
        <span className="ml-auto text-[10px] font-semibold text-[#111827]">Log in →</span>
      </div>
      <div className="mt-1 text-center">
        <span className="inline-block rounded-full border border-[#E0E7FF] px-2 text-[10px] text-[#4F46E5]">Announcing v2</span>
        <div className="mt-1.5 text-[17px] font-bold tracking-[-0.02em] text-[#111827]">Data to enrich your business</div>
        <div className="mt-2 flex items-center justify-center gap-2.5">
          <span className="rounded-[5px] bg-[#4F46E5] px-2.5 py-[5px] text-[10px] font-semibold text-white">Get started</span>
          <span className="text-[10px] font-semibold text-[#111827]">Learn more →</span>
        </div>
      </div>
      <div className="mt-auto grid grid-cols-3 gap-2">
        {[0, 1, 2].map((i) => (
          <span key={i} className="flex h-[34px] gap-[5px] rounded-md border border-[#F3F4F6] p-1.5">
            <span className="size-3 rounded-[3px] bg-[#4F46E5]" />
            <span className="mt-1 h-1 flex-1 rounded-sm bg-[#E5E7EB]" />
          </span>
        ))}
      </div>
    </div>
  )
}

/**
 * priority：首屏就能看到的图（首页「本期」那几张）不要懒加载。
 * 懒加载的图要等排版完才开始下，网络慢时会把 LCP 拖到好几秒。
 */
export function PreviewArt({
  preview,
  alt = '',
  priority,
  sizes = CARD_SIZES,
}: {
  preview: Preview
  alt?: string
  priority?: 'high' | 'eager'
  /** 这张图在页面上的显示宽度，浏览器据此从 srcset 里挑合适尺寸 */
  sizes?: string
}) {
  const t = preview.theme ?? {}
  if (preview.image) {
    return (
      <img
        src={preview.image}
        srcSet={srcSetOf(preview.image)}
        sizes={srcSetOf(preview.image) ? sizes : undefined}
        alt={alt}
        width={1200}
        height={714}
        decoding="async"
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority === 'high' ? 'high' : undefined}
        className="h-full w-full object-cover object-top"
      />
    )
  }
  switch (preview.kind) {
    case 'chat': return <Chat />
    case 'kit': return <Kit />
    case 'micro': return <Micro />
    case 'form': return <Form t={t} />
    case 'glow': return <Glow />
    case 'marquee': return <Marquee />
    case 'calendar': return <Calendar />
    case 'admin': return <Admin t={t} />
    case 'material': return <Material t={t} />
    case 'theme': return <Theme />
    case 'hero': return <Hero />
  }
}

/** 预览图：圆角容器，截图铺满，按截图比例（1200×714）显示 */
export function PreviewFrame({
  preview,
  large = false,
  badge,
  alt,
  priority,
  sizes,
}: {
  preview: Preview
  large?: boolean
  priority?: 'high' | 'eager'
  sizes?: string
  badge?: ReactNode
  /** 截图的说明文字；不传则当作装饰（卡片里名字紧跟在后面） */
  alt?: string
}) {
  return (
    <div
      aria-hidden={alt ? undefined : true}
      className={`isolate relative aspect-[1200/714] overflow-hidden bg-chip font-sans ${large ? 'rounded-[14px]' : 'rounded-[10px]'}`}
    >
      <div className="pv h-full w-full transition-transform duration-300 ease-[cubic-bezier(.23,1,.32,1)]">
        <PreviewArt preview={preview} alt={alt} priority={priority} sizes={sizes} />
      </div>
      {/* 内描边压在图片上，浅色截图的边缘也清楚 */}
      <div className={`pointer-events-none absolute inset-0 shadow-[inset_0_0_0_1px_rgba(0,0,0,.06)] dark:shadow-[inset_0_0_0_1px_rgba(255,255,255,.08)] ${large ? 'rounded-[14px]' : 'rounded-[10px]'}`} />
      {badge}
    </div>
  )
}
