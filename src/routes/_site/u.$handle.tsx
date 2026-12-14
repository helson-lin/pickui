import { useMutation, useSuspenseQuery } from '@tanstack/react-query'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { z } from 'zod'

import { Avatar } from '#/components/avatar'
import { AvatarPicker } from '#/components/avatar-picker'
import { ArrowUpRightIcon, ChatIcon, GlobeIcon, HeartIcon } from '#/components/icons'
import { PreviewFrame } from '#/components/previews'
import { site } from '#/config/site'
import { useRefreshAuth } from '#/hooks/use-viewer'
import { authClient } from '#/lib/auth-client'
import { errorText } from '#/lib/errors'
import { FRAMEWORK_LABELS, KIND_LABELS, PRICE_LABELS, htmlLang, useLocale, withLocale } from '#/lib/i18n'
import { abs, jsonLd, pageSeo } from '#/lib/seo'
import { isTool } from '#/lib/taxonomy'
import { joinedText, timeAgo } from '#/lib/time'
import { profileQuery, updateProfile } from '#/server/profile'

export const Route = createFileRoute('/_site/u/$handle')({
  validateSearch: z.object({ tab: z.enum(['favorites', 'comments']).optional().catch(undefined) }),
  loader: async ({ context, params }) => {
    const locale = context.getLocale()
    const p = await context.queryClient.ensureQueryData(profileQuery(params.handle))
    return { locale, name: p.user.name, bio: p.user.bio, handle: params.handle }
  },
  head: ({ loaderData }) => {
    if (!loaderData) {
      return { meta: [{ title: '用户不存在' }, { name: 'robots', content: 'noindex' }] }
    }
    const en = loaderData.locale === 'en'
    const pageUrl = abs(withLocale(`/u/${loaderData.handle}`, loaderData.locale))
    return {
      ...pageSeo({
        title: en ? `${loaderData.name}'s Profile · ${site.nameEn}` : `${loaderData.name} 的主页 · ${site.fullName}`,
        description: loaderData.bio?.trim()
          ? `${loaderData.name}${en ? ': ' : '：'}${loaderData.bio.trim().slice(0, 120)}`
          : en
            ? `UI component libraries saved by ${loaderData.name} on ${site.nameEn}.`
            : `${loaderData.name} 在 ${site.fullName} 收藏的 UI 组件库。`,
        path: `/u/${loaderData.handle}`,
        type: 'profile' as const,
        locale: loaderData.locale,
      }),
      scripts: [
        jsonLd({
          '@context': 'https://schema.org',
          '@type': 'ProfilePage',
          url: pageUrl,
          inLanguage: htmlLang(loaderData.locale),
          mainEntity: { '@type': 'Person', name: loaderData.name, description: loaderData.bio ?? undefined },
        }),
      ],
    }
  },
  notFoundComponent: ProfileNotFound,
  component: ProfilePage,
})

function ProfileNotFound() {
  const { locale, t } = useLocale()
  return (
    <main className="mx-auto max-w-[640px] px-6 py-24 text-center">
      <h1 className="m-0 text-[28px] font-bold">{locale === 'en' ? 'User not found' : '没找到这个用户'}</h1>
      <Link to="/" className="press mt-6 inline-flex h-11 items-center rounded-[10px] bg-primary px-5 font-semibold text-on-primary no-underline hover:bg-primary-hover">
        {t.backHome}
      </Link>
    </main>
  )
}

function ProfilePage() {
  const { locale, t } = useLocale()
  const en = locale === 'en'
  const { handle } = Route.useParams()
  const { tab = 'favorites' } = Route.useSearch()
  const { data } = useSuspenseQuery(profileQuery(handle))
  const [editing, setEditing] = useState(false)
  const refresh = useRefreshAuth()
  const navigate = useNavigate()
  const { user: u, stats, isMe } = data

  const tabsRef = useRef<HTMLDivElement>(null)
  const [slider, setSlider] = useState({ left: 0, width: 0, ready: false, animate: false })

  const measureSlider = useCallback(
    (animate: boolean) => {
      const wrap = tabsRef.current
      if (!wrap) return
      const el = wrap.querySelector<HTMLAnchorElement>(`a[data-tab="${tab}"]`)
      if (!el) return
      setSlider({ left: el.offsetLeft, width: el.offsetWidth, ready: true, animate })
    },
    [tab],
  )

  useLayoutEffect(() => {
    measureSlider(slider.ready)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measureSlider, locale, stats.favorites, stats.comments])

  useEffect(() => {
    const onResize = () => measureSlider(false)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [measureSlider])

  const loginMethodLabel = (m: string) => {
    if (m === 'credential') return en ? 'Email' : '邮箱登录'
    if (m === 'google') return en ? 'Google' : 'Google 登录'
    if (m === 'github') return en ? 'GitHub' : 'GitHub 登录'
    return m
  }

  const logout = async () => {
    await authClient.signOut()
    await refresh()
    navigate({ to: '/' })
  }

  return (
    <main id="main" className="mx-auto max-w-[1240px] px-4 pt-5 pb-24 sm:px-6">
      <section className="rounded-[18px] border border-line bg-surface p-5 shadow-card sm:p-7">
        {editing ? (
          <EditProfile
            initial={{ name: u.name, bio: u.bio ?? '', website: u.website ?? '', favoritesPublic: u.favoritesPublic }}
            image={u.image}
            seed={u.handle ?? u.name}
            onDone={() => setEditing(false)}
          />
        ) : (
          <>
            <div className="flex flex-wrap items-start gap-5 sm:gap-7">
              <Avatar name={u.name} image={u.image} seed={u.handle} size={84} ring />
              <div className="min-w-0 flex-[999_1_320px]">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="m-0 text-[26px] leading-tight font-semibold tracking-[-0.02em] sm:text-[30px]">
                    {u.name}
                  </h1>
                  {u.isOwner && (
                    <span className="rounded-[6px] bg-accent-soft px-2 py-0.5 text-[11.5px] font-semibold text-accent">
                      {t.ownerBadge}
                    </span>
                  )}
                  {isMe && !u.favoritesPublic && (
                    <span className="rounded-[6px] bg-chip px-2 py-0.5 text-[11.5px] font-medium text-muted">
                      {en ? 'Private saves' : '收藏仅自己可见'}
                    </span>
                  )}
                </div>

                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13.5px] text-muted">
                  <span className="font-mono text-[13px] text-ink-3">@{u.handle}</span>
                  <span aria-hidden="true" className="text-line-strong">·</span>
                  <span>{joinedText(u.createdAt, locale)}</span>
                  {data.loginMethods.map((m) => (
                    <span key={m} className="rounded-full bg-chip px-2.5 py-px text-[11.5px] font-medium text-ink-3">
                      {loginMethodLabel(m)}
                    </span>
                  ))}
                </div>

                <p className="mt-3.5 mb-0 max-w-[580px] text-[15px] leading-[1.7] whitespace-pre-line text-ink-2">
                  {u.bio || (
                    <span className="text-subtle">
                      {isMe
                        ? en
                          ? 'No bio yet. Click “Edit profile” to introduce yourself.'
                          : '还没有写简介，点「编辑资料」介绍一下自己吧。'
                        : en
                          ? 'No bio yet.'
                          : '这个人还没有写简介。'}
                    </span>
                  )}
                </p>

                {u.website && (
                  <a
                    href={u.website}
                    target="_blank"
                    rel="nofollow ugc noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-chip px-3 py-1 text-[13px] font-medium text-ink-2 no-underline transition-colors hover:bg-chip-2 hover:text-ink"
                  >
                    <GlobeIcon size={13.5} className="text-muted" />
                    <span className="max-w-[260px] truncate">{u.website.replace(/^https?:\/\//, '')}</span>
                    <ArrowUpRightIcon size={13} className="text-subtle" />
                  </a>
                )}
              </div>

              {isMe && (
                <div className="flex flex-wrap items-center gap-2">
                  {u.isOwner && (
                    <Link
                      to="/admin"
                      className="press inline-flex h-9 items-center rounded-[10px] border border-line-strong bg-surface px-3.5 text-[13.5px] font-medium text-ink no-underline transition-colors hover:bg-chip"
                    >
                      {en ? 'Admin' : '审核后台'}
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    className="press h-9 cursor-pointer rounded-[10px] border border-line-strong bg-surface px-3.5 text-[13.5px] font-semibold text-ink transition-colors hover:bg-chip"
                  >
                    {en ? 'Edit profile' : '编辑资料'}
                  </button>
                  <button
                    type="button"
                    onClick={logout}
                    className="press h-9 cursor-pointer rounded-[10px] border border-line-strong bg-surface px-3.5 text-[13.5px] font-medium text-muted transition-colors hover:border-bad hover:text-bad"
                  >
                    {en ? 'Sign out' : '退出登录'}
                  </button>
                </div>
              )}
            </div>

            <div className="mt-6 grid grid-cols-3 divide-x divide-line border-t border-line-soft pt-5">
              <Link
                to="."
                search={{ tab: undefined }}
                replace
                resetScroll={false}
                className="group pr-4 text-ink no-underline"
              >
                <Stat n={stats.favorites} label={en ? 'Saved' : '收藏'} interactive />
              </Link>
              <Link
                to="."
                search={{ tab: 'comments' }}
                replace
                resetScroll={false}
                className="group px-4 text-ink no-underline"
              >
                <Stat n={stats.comments} label={en ? 'Comments' : '评论'} interactive />
              </Link>
              <div className="pl-4">
                <Stat n={stats.likes} label={en ? 'Upvotes' : '获赞'} />
              </div>
            </div>
          </>
        )}
      </section>

      <div className="mt-7 mb-5 flex items-center justify-between gap-4">
        <div
          ref={tabsRef}
          role="tablist"
          aria-label={en ? 'Profile tabs' : '主页内容'}
          className="relative inline-flex items-center gap-1 rounded-full bg-chip p-1"
        >
          {slider.ready && (
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute top-1 bottom-1 left-0 rounded-full bg-primary ${
                slider.animate ? 'transition-[transform,width] duration-200 ease-[var(--ease-out)]' : ''
              }`}
              style={{ transform: `translateX(${slider.left}px)`, width: `${slider.width}px` }}
            />
          )}
          {([
            ['favorites', en ? 'Saved' : '收藏', stats.favorites],
            ['comments', en ? 'Comments' : '评论', stats.comments],
          ] as const).map(([id, label, n]) => {
            const active = tab === id
            return (
              <Link
                key={id}
                data-tab={id}
                role="tab"
                aria-selected={active}
                to="."
                search={{ tab: id === 'favorites' ? undefined : id }}
                replace
                resetScroll={false}
                className={`relative z-10 inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[13.5px] font-medium whitespace-nowrap no-underline transition-colors duration-150 ${
                  active
                    ? `${slider.ready ? '' : 'bg-primary '}text-on-primary`
                    : 'text-muted hover:text-ink'
                }`}
              >
                {label}
                <span className={`font-mono text-[11.5px] tabular-nums ${active ? 'opacity-80' : 'text-subtle'}`}>
                  {n}
                </span>
              </Link>
            )
          })}
        </div>
      </div>

      {tab === 'favorites' ? (
        data.favoritesHidden ? (
          <Empty icon={<HeartIcon size={20} />} text={en ? 'Saved libraries are private.' : 'Ta 把收藏设为了仅自己可见'} />
        ) : data.favorites.length === 0 ? (
          <Empty
            icon={<HeartIcon size={20} />}
            text={
              isMe
                ? en
                  ? 'No saved libraries yet. Tap ♡ on any card on the home page.'
                  : '还没有收藏，去首页点卡片右上角的 ♡ 吧'
                : en
                  ? 'No saved libraries yet.'
                  : '还没有收藏'
            }
            action={
              isMe ? (
                <Link
                  to="/"
                  className="press mt-1 inline-flex h-9 items-center rounded-[10px] bg-primary px-4 text-[13.5px] font-semibold text-on-primary no-underline hover:bg-primary-hover"
                >
                  {en ? 'Explore libraries' : '去首页逛逛'}
                </Link>
              ) : undefined
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.favorites.map((f) => {
              const tagline = (en ? f.translations?.en?.tagline : null) || f.tagline
              const tool = isTool(f.kind)
              const meta = tool
                ? `${KIND_LABELS[locale][f.kind]} · ${PRICE_LABELS[locale][f.price]}`
                : `${f.frameworks.map((x) => FRAMEWORK_LABELS[x]).join(' / ') || t.anyFramework} · ${PRICE_LABELS[locale][f.price]}`
              return (
                <article
                  key={f.slug}
                  className="card relative flex flex-col rounded-[18px] bg-surface p-2 shadow-card transition-[transform,box-shadow] duration-220 ease-[var(--ease-out)]"
                >
                  <PreviewFrame preview={f.preview} />
                  <div className="flex flex-1 flex-col px-2 pt-3 pb-1.5">
                    <h3 className="m-0 truncate text-[16px] leading-snug font-semibold tracking-[-0.015em]">
                      <Link to="/lib/$slug" params={{ slug: f.slug }} className="stretch text-ink no-underline">
                        {f.name}
                      </Link>
                    </h3>
                    <p className="mt-1 mb-0 line-clamp-2 text-[13.5px] leading-[1.55] text-muted">{tagline}</p>
                    <div className="mt-auto flex items-center justify-between gap-2 pt-3 text-[12px] text-subtle">
                      <span className="truncate">{meta}</span>
                      <ArrowUpRightIcon size={14} className="flex-none opacity-60" />
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )
      ) : data.comments.length === 0 ? (
        <Empty icon={<ChatIcon size={20} />} text={en ? 'No comments yet.' : '还没有发表评论'} />
      ) : (
        <div className="flex flex-col gap-3">
          {data.comments.map((c) => (
            <article
              key={c.id}
              className="rounded-[18px] border border-line bg-surface px-5 py-4.5 shadow-card transition-[border-color] duration-150 hover:border-line-strong sm:px-6"
            >
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
                <span>{en ? 'Commented on' : '评论了'}</span>
                <Link
                  to="/lib/$slug"
                  params={{ slug: c.librarySlug }}
                  hash="comments"
                  className="inline-flex items-center gap-0.5 font-semibold text-ink no-underline hover:text-accent hover:underline"
                >
                  {c.libraryName}
                  <ArrowUpRightIcon size={13} className="text-subtle" />
                </Link>
                <span className="tabular-nums">· {timeAgo(c.createdAt, Date.now(), locale)}</span>
              </div>
              <p className="mt-2 mb-3 text-[15px] leading-[1.7] whitespace-pre-line text-ink-2">{c.body}</p>
              <span className="inline-flex items-center gap-1 rounded-full bg-chip px-2.5 py-0.5 font-mono text-[12px] text-muted tabular-nums">
                {en ? `${c.likeCount} upvotes` : `赞 ${c.likeCount}`}
              </span>
            </article>
          ))}
        </div>
      )}
    </main>
  )
}

function Stat({ n, label, interactive }: { n: number; label: string; interactive?: boolean }) {
  return (
    <div>
      <div className={`font-mono text-[22px] font-semibold tracking-[-0.02em] tabular-nums sm:text-[24px] ${interactive ? 'transition-colors group-hover:text-accent' : ''}`}>
        {n}
      </div>
      <div className="mt-0.5 text-[12.5px] text-muted">{label}</div>
    </div>
  )
}

function Empty({ icon, text, action }: { icon: React.ReactNode; text: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[18px] border border-dashed border-line-strong bg-surface px-6 py-16 text-center text-[14px] text-muted">
      <span className="grid size-11 place-items-center rounded-full bg-chip text-ink-3">{icon}</span>
      <span>{text}</span>
      {action}
    </div>
  )
}

type ProfileForm = { name: string; bio: string; website: string; favoritesPublic: boolean }

function EditProfile({ initial, image, seed, onDone }: { initial: ProfileForm; image: string | null; seed: string; onDone: () => void }) {
  const { locale, t } = useLocale()
  const en = locale === 'en'
  const [form, setForm] = useState(initial)
  const refresh = useRefreshAuth()
  const save = useMutation({
    mutationFn: () => updateProfile({ data: form }),
    onSuccess: async () => {
      await refresh()
      onDone()
    },
  })
  const input =
    'h-10 rounded-[10px] border border-control bg-surface px-3.5 text-[15px] outline-none focus:border-accent focus:shadow-[0_0_0_3px_var(--color-accent-soft)]'
  const error = save.error ? errorText(save.error) : null

  return (
    <form
      method="post"
      onSubmit={(e) => {
        e.preventDefault()
        save.mutate()
      }}
    >
      <div className="mb-6 border-b border-line-soft pb-4">
        <h2 className="m-0 text-[20px] font-semibold tracking-[-0.015em]">{en ? 'Edit profile' : '编辑资料'}</h2>
      </div>
      <div className="flex flex-wrap items-start gap-8">
        <AvatarPicker name={form.name || initial.name} image={image} seed={seed} />
        <div className="flex min-w-0 flex-[999_1_360px] flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <div className="flex justify-between">
              <label htmlFor="p-name" className="text-[13.5px] font-medium">{en ? 'Display name' : '昵称'}</label>
              <span className={`font-mono text-[12px] tabular-nums ${form.name.length >= 18 ? 'text-warn' : 'text-subtle'}`}>{form.name.length} / 20</span>
            </div>
            <input id="p-name" className={input} value={form.name} maxLength={20} required onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex justify-between">
              <label htmlFor="p-bio" className="text-[13.5px] font-medium">{en ? 'Bio' : '简介'}</label>
              <span className={`font-mono text-[12px] tabular-nums ${form.bio.length > 150 ? 'text-warn' : 'text-subtle'}`}>{form.bio.length} / 160</span>
            </div>
            <textarea
              id="p-bio"
              rows={4}
              maxLength={160}
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
              placeholder={en ? 'Tell others what you build and what UI kits you enjoy' : '介绍一下自己，比如你在做什么、喜欢什么样的组件'}
              className="resize-y rounded-[10px] border border-control bg-surface px-3.5 py-2.5 text-[15px] leading-relaxed outline-none focus:border-accent focus:shadow-[0_0_0_3px_var(--color-accent-soft)]"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="p-site" className="text-[13.5px] font-medium">{en ? 'Website' : '个人网站'}</label>
            <input id="p-site" className={input} type="text" inputMode="url" autoComplete="url" value={form.website} placeholder="https://" onChange={(e) => setForm({ ...form, website: e.target.value })} />
          </div>
          <label className="flex cursor-pointer items-center gap-2.5 rounded-[10px] border border-line bg-chip px-3.5 py-2.5 text-[14px]">
            <input type="checkbox" checked={form.favoritesPublic} onChange={(e) => setForm({ ...form, favoritesPublic: e.target.checked })} className="size-[17px] cursor-pointer accent-ink" />
            {en ? 'Make my saved libraries public' : '公开我的收藏'}
          </label>
          {error && <p role="alert" className="m-0 rounded-[10px] bg-bad-soft px-3.5 py-2.5 text-[13.5px] text-bad">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <button type="button" onClick={onDone} className="press h-10 cursor-pointer rounded-[10px] border border-line-strong bg-surface px-4 text-[14px] font-medium hover:bg-chip">
              {t.cancel}
            </button>
            <button type="submit" disabled={save.isPending} className="press h-10 cursor-pointer rounded-[10px] border-0 bg-primary px-5 text-[14px] font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-60">
              {save.isPending ? (en ? 'Saving…' : '保存中…') : en ? 'Save' : '保存'}
            </button>
          </div>
        </div>
      </div>
    </form>
  )
}
