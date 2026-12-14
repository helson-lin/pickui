import { Link, useLocation } from '@tanstack/react-router'
import { useEffect, useState } from 'react'

import { site } from '#/config/site'
import { useViewer } from '#/hooks/use-viewer'
import { track } from '#/lib/analytics'
import { useLocale } from '#/lib/i18n'
import { Avatar } from './avatar'
import { BrandMark } from './brand'
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  FileTextIcon,
  GithubIcon,
  GlobeIcon,
  MailIcon,
  MoonIcon,
  SunIcon,
  TerminalIcon,
} from './icons'

function AccountButton() {
  const viewer = useViewer()
  const location = useLocation()
  const { t } = useLocale()
  if (viewer) {
    return (
      <span className="flex items-center gap-2">
        {viewer.role === 'admin' && (
          <Link
            to="/admin"
            className="press inline-flex h-9 items-center rounded-full border border-line bg-surface px-3.5 text-[13px] font-semibold text-ink no-underline transition-colors hover:bg-chip sm:h-10 sm:px-4 sm:text-[14px]"
          >
            {t.navAdmin}
          </Link>
        )}
        <Link
          to="/u/$handle"
          params={{ handle: viewer.handle }}
          aria-label={t.myProfile}
          className="rounded-full no-underline"
        >
          <Avatar name={viewer.name} image={viewer.image} seed={viewer.handle} size={38} ring />
        </Link>
      </span>
    )
  }
  const redirect = location.pathname.startsWith('/login') ? undefined : location.href
  return (
    <Link
      to="/login"
      search={{ redirect }}
      className="press inline-flex h-9 min-w-[64px] items-center justify-center rounded-full border border-line bg-surface px-3 text-[13px] font-semibold whitespace-nowrap text-ink no-underline transition-colors hover:bg-chip sm:h-10 sm:min-w-[82px] sm:px-4 sm:text-[14px]"
    >
      {t.navLogin}
    </Link>
  )
}

/** 对称中/EN 胶囊语言切换器 */
function LanguageSwitch() {
  const { locale, setLocale } = useLocale()
  const btnCls = (active: boolean) =>
    `press inline-grid h-7 min-w-[30px] cursor-pointer place-items-center rounded-full border-0 px-2 text-[11.5px] font-semibold transition-colors sm:h-8 sm:min-w-[36px] sm:px-2.5 sm:text-[12px] ${
      active ? 'bg-primary text-on-primary' : 'bg-transparent text-muted hover:text-ink'
    }`

  return (
    <div
      role="group"
      aria-label="Language"
      className="inline-flex h-9 items-center gap-0.5 rounded-full border border-line bg-surface p-[3px] sm:h-10"
    >
      <button type="button" aria-pressed={locale === 'zh'} onClick={() => setLocale('zh')} className={btnCls(locale === 'zh')}>
        中
      </button>
      <button type="button" aria-pressed={locale === 'en'} onClick={() => setLocale('en')} className={btnCls(locale === 'en')}>
        EN
      </button>
    </div>
  )
}

/** 深浅色切换：首次访问跟随系统，之后记住选择。首屏 class 由 __root 的内联脚本提前写入。 */
function ThemeToggle() {
  const [dark, setDark] = useState(false)
  const { t } = useLocale()

  useEffect(() => {
    const isDark = document.documentElement.classList.contains('dark')
    setDark(isDark)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isDark ? '#0d0d0f' : '#f4f4f1')
  }, [])

  return (
    <button
      type="button"
      onClick={() => {
        const next = !document.documentElement.classList.contains('dark')
        document.documentElement.classList.toggle('dark', next)
        document.documentElement.classList.toggle('light', !next)
        try {
          localStorage.setItem('pickui-theme', next ? 'dark' : 'light')
        } catch {
          // 隐私模式下写不了 localStorage，本次切换仍然生效
        }
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', next ? '#0d0d0f' : '#f4f4f1')
        track('theme-change', { theme: next ? 'dark' : 'light' })
        setDark(next)
      }}
      aria-label={dark ? t.switchToLight : t.switchToDark}
      className="press grid size-9 flex-none cursor-pointer place-items-center rounded-full border border-line bg-surface text-ink transition-colors hover:bg-chip sm:size-10"
    >
      <MoonIcon size={17} className="dark:hidden" />
      <SunIcon size={17} className="hidden dark:block" />
    </button>
  )
}

export function SiteHeader() {
  const { t } = useLocale()
  return (
    <header className="mx-auto flex max-w-[1240px] items-center justify-between gap-2.5 px-4 py-3.5 sm:px-6 sm:py-4">
      <Link to="/" className="flex min-w-0 items-center gap-2.5 text-ink no-underline sm:gap-3">
        <BrandMark size={34} />
        <span className="flex flex-col leading-tight">
          <span className="whitespace-nowrap text-[15px] font-bold tracking-[-0.01em]">
            {t.brandPrimary}{' '}
            <span className="hidden font-mono text-[12.5px] font-semibold text-muted sm:inline">{t.brandSecondary}</span>
          </span>
          <span className="hidden text-[12px] text-muted sm:inline">by {site.accountName}</span>
        </span>
      </Link>
      <div className="flex flex-none items-center gap-1.5 sm:gap-2">
        <Link
          to="/topics"
          className="inline-flex h-9 min-w-[54px] items-center justify-center rounded-full px-2.5 text-[13px] font-medium text-muted no-underline transition-colors hover:bg-chip hover:text-ink sm:h-10 sm:min-w-[68px] sm:px-3 sm:text-[14px]"
          activeProps={{ className: '!text-ink' }}
        >
          {t.navTopics}
        </Link>
        <LanguageSwitch />
        <ThemeToggle />
        <AccountButton />
      </div>
    </header>
  )
}

/** 轻量三栏编辑风页脚：去掉社媒平台占位，保留品牌简介、推荐邮件、专题内链与开发者入口 */
export function SiteFooter() {
  const { locale, setLocale, t } = useLocale()
  const mailto = `mailto:${site.contact.email}?subject=${encodeURIComponent(`推荐组件库 · ${site.fullName}`)}`
  const exploreLinks =
    locale === 'en'
      ? [
          { slug: 'react', label: 'React UI Libraries' },
          { slug: 'ai', label: 'AI Chat & Copilot UI' },
          { slug: 'motion', label: 'Motion & Micro-interactions' },
          { slug: 'admin', label: 'Admin & Dashboard UI' },
        ]
      : [
          { slug: 'react', label: 'React 组件库' },
          { slug: 'ai', label: 'AI 对话界面' },
          { slug: 'motion', label: '动效微交互' },
          { slug: 'admin', label: '中后台组件库' },
        ]

  return (
    <footer id="follow" className="border-t border-line bg-surface py-12 text-ink">
      <div className="mx-auto grid max-w-[1240px] gap-8 px-4 sm:px-6 md:grid-cols-2 lg:grid-cols-[minmax(0,1.35fr)_repeat(3,minmax(0,1fr))] lg:gap-10">
        <div className="min-w-0">
          <Link to="/" className="inline-flex items-center gap-2.5 text-ink no-underline">
            <BrandMark size={30} />
            <span className="text-[15px] font-bold tracking-[-0.01em]">
              {t.brandPrimary} <span className="font-mono text-[12.5px] font-semibold text-muted">{t.brandSecondary}</span>
            </span>
          </Link>
          <p className="mt-3 mb-0 max-w-[360px] text-[14px] leading-relaxed text-muted">{t.footerDesc}</p>
          <a
            href={mailto}
            onClick={() => track('contact-click', { channel: 'email' })}
            className="press mt-4 inline-flex h-[38px] items-center gap-2 rounded-[10px] border border-line-strong bg-ground px-3.5 text-[13px] font-semibold text-ink no-underline transition-colors hover:border-control hover:bg-chip-2"
          >
            <MailIcon size={15} />
            {t.footerSuggest}
            <ArrowUpRightIcon size={13} />
          </a>
        </div>

        <div>
          <h3 className="m-0 mb-3 text-[12px] font-semibold tracking-[0.04em] text-subtle uppercase">{t.footerExplore}</h3>
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
            {exploreLinks.map((item) => (
              <li key={item.slug}>
                <Link
                  to="/topics/$topic"
                  params={{ topic: item.slug }}
                  className="inline-flex items-center gap-1.5 text-[14px] text-muted no-underline transition-colors hover:text-ink"
                >
                  {item.label}
                </Link>
              </li>
            ))}
            <li>
              <Link
                to="/topics"
                className="inline-flex items-center gap-1.5 text-[14px] text-muted no-underline transition-colors hover:text-ink"
              >
                {t.footerAllTopics}
                <ArrowRightIcon size={13} />
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="m-0 mb-3 text-[12px] font-semibold tracking-[0.04em] text-subtle uppercase">{t.footerApps}</h3>
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {site.products.map((app) => (
              <li key={app.name}>
                <a
                  href={app.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => track('contact-click', { channel: app.name.toLowerCase() })}
                  className="group flex flex-col gap-0.5 text-ink-2 no-underline transition-colors hover:text-ink"
                >
                  <span className="inline-flex items-center gap-1 text-[14px] font-medium">
                    {app.name}
                    <ArrowUpRightIcon size={12} className="text-subtle transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-ink" />
                  </span>
                  <span className="text-[12.5px] text-subtle">{locale === 'en' ? app.descEn : app.desc}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="m-0 mb-3 text-[12px] font-semibold tracking-[0.04em] text-subtle uppercase">{t.footerResources}</h3>
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
            <li>
              <a
                href={site.contact.github}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => track('contact-click', { channel: 'github' })}
                className="inline-flex items-center gap-2 text-[14px] text-muted no-underline transition-colors hover:text-ink"
              >
                <GithubIcon size={15} />
                GitHub
              </a>
            </li>
            <li>
              <a
                href={mailto}
                onClick={() => track('contact-click', { channel: 'email' })}
                className="inline-flex items-center gap-2 text-[14px] text-muted no-underline transition-colors hover:text-ink"
              >
                <MailIcon size={15} />
                {t.footerEmail}
              </a>
            </li>
            <li>
              <a
                href={locale === 'en' ? '/en/llms.txt' : '/llms.txt'}
                className="inline-flex items-center gap-2 text-[14px] text-muted no-underline transition-colors hover:text-ink"
              >
                <FileTextIcon size={15} />
                {t.footerAiIndex}
                <span className="rounded-[6px] bg-chip px-1.5 py-px font-mono text-[11px] text-muted">llms.txt</span>
              </a>
            </li>
            <li>
              <a
                href={locale === 'en' ? '/en/feed.xml' : '/feed.xml'}
                className="inline-flex items-center gap-2 text-[14px] text-muted no-underline transition-colors hover:text-ink"
              >
                <FileTextIcon size={15} />
                RSS
                <span className="rounded-[6px] bg-chip px-1.5 py-px font-mono text-[11px] text-muted">feed.xml</span>
              </a>
            </li>
            <li>
              <a
                href="/mcp"
                className="inline-flex items-center gap-2 text-[14px] text-muted no-underline transition-colors hover:text-ink"
              >
                <TerminalIcon size={15} />
                {t.footerMcp}
                <span className="rounded-[6px] bg-chip px-1.5 py-px font-mono text-[11px] text-muted">Agent</span>
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="mx-auto mt-9 max-w-[1240px] px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-line-soft pt-5 text-[12px] text-subtle">
          <span>
            © {new Date().getFullYear()} {locale === 'en' ? `${site.nameEn} · by ${site.accountName}` : `${site.fullName} · ${site.accountName}`}
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <span>{t.footerDisclaimer}</span>
            <button
              type="button"
              onClick={() => setLocale(locale === 'zh' ? 'en' : 'zh')}
              className="inline-flex cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-[12px] font-semibold text-muted transition-colors hover:text-ink"
            >
              <GlobeIcon size={13} />
              {t.switchLangLabel}
            </button>
          </div>
        </div>
      </div>
    </footer>
  )
}
