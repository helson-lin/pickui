import { Link, createFileRoute, redirect, useHydrated, useNavigate } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { z } from 'zod'

import { BrandMark } from '#/components/brand'
import { ChatIcon, ChevronLeftIcon, HeartIcon, UserIcon } from '#/components/icons'
import { OtpInput } from '#/components/otp-input'
import { site } from '#/config/site'
import { useAuthState, useRefreshAuth } from '#/hooks/use-viewer'
import { markSocialLogin, takeSocialLogin, track } from '#/lib/analytics'
import type { LoginMode } from '#/lib/analytics'
import { authClient, authErrorText } from '#/lib/auth-client'
import { useLocale } from '#/lib/i18n'
import { pageSeo } from '#/lib/seo'
import { authStateQuery } from '#/server/session'

const safeRedirect = z
  .string()
  .max(500)
  .refine((v) => v.startsWith('/') && !v.startsWith('//') && !v.startsWith('/\\'))
  .optional()
  .catch(undefined)

export const Route = createFileRoute('/login')({
  validateSearch: z.object({
    mode: z.enum(['signin', 'signup', 'forgot']).optional().catch(undefined),
    redirect: safeRedirect,
    error: z.string().max(80).optional().catch(undefined),
  }),
  beforeLoad: async ({ context, search }) => {
    const { viewer } = await context.queryClient.ensureQueryData(authStateQuery())
    if (viewer) throw redirect({ href: search.redirect ?? '/' })
  },
  loader: ({ context }) => ({ locale: context.getLocale() }),
  head: ({ loaderData }) => {
    const locale = loaderData?.locale ?? 'zh'
    const en = locale === 'en'
    return pageSeo({
      title: en ? `Sign in / Sign up · ${site.nameEn}` : `登录 / 注册 · ${site.fullName}`,
      description: en
        ? `Sign in to ${site.nameEn} to sync saved libraries, join discussions, and customize your profile.`
        : `登录 ${site.fullName}，同步收藏、发表评论、认领个人主页。`,
      path: '/login',
      noindex: true,
      locale,
    })
  },
  component: LoginPage,
})

function socialErrorText(code: string, en: boolean) {
  if (code === 'access_denied') return en ? 'Authorization canceled. Try another sign-in method.' : '已取消授权，可以换一种方式登录'
  if (code === 'email_not_found') return en ? 'Could not retrieve email from this account. Try another method.' : '没有拿到这个账号的邮箱，请换一种方式登录'
  return en ? 'Social sign-in failed. Please try again or use email.' : '第三方登录没有成功，请重试或换一种方式登录'
}

type Step = { kind: 'form' } | { kind: 'verify'; email: string } | { kind: 'reset'; email: string }

function LoginPage() {
  const { t } = useLocale()
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const mode = search.mode ?? 'signin'
  const [step, setStep] = useState<Step>({ kind: 'form' })
  const setMode = (m: 'signin' | 'signup' | 'forgot') => {
    setStep({ kind: 'form' })
    navigate({ search: (p) => ({ ...p, mode: m === 'signin' ? undefined : m }), replace: true })
  }

  const stepKey = step.kind !== 'form' ? step.kind : mode === 'forgot' ? 'forgot' : 'auth'

  return (
    <div className="flex min-h-screen flex-wrap bg-ground">
      <SidePanel />
      <main className="flex min-w-0 flex-[999_1_520px] flex-col px-6 pt-7 pb-12">
        <div className="flex justify-end">
          <Link to="/" className="inline-flex min-h-10 items-center gap-1.5 text-[14px] text-muted no-underline hover:text-ink">
            <ChevronLeftIcon size={15} />
            {t.backHome}
          </Link>
        </div>
        <div key={stepKey} className="step-in m-auto w-full max-w-[400px] py-6">
          {step.kind === 'verify' ? (
            <VerifyStep email={step.email} onBack={() => setStep({ kind: 'form' })} redirectTo={search.redirect} />
          ) : step.kind === 'reset' ? (
            <ResetStep email={step.email} onDone={() => setMode('signin')} />
          ) : mode === 'forgot' ? (
            <ForgotForm onSent={(email) => setStep({ kind: 'reset', email })} onBack={() => setMode('signin')} />
          ) : (
            <AuthForm
              mode={mode}
              setMode={setMode}
              redirectTo={search.redirect}
              socialError={search.error}
              onNeedVerify={(email) => setStep({ kind: 'verify', email })}
            />
          )}
        </div>
      </main>
    </div>
  )
}

function SidePanel() {
  const { locale, t } = useLocale()
  const en = locale === 'en'
  const items = en
    ? ([
        [HeartIcon, 'Sync saved libraries across desktop and mobile'],
        [ChatIcon, 'Join discussions and ask the curator'],
        [UserIcon, 'Claim your public profile and curated list'],
      ] as const)
    : ([
        [HeartIcon, '收藏在手机和电脑间同步'],
        [ChatIcon, '在组件库下发表评论，和我交流'],
        [UserIcon, '写个人简介，展示你收藏的组件库'],
      ] as const)

  return (
    <aside className="hidden max-w-[620px] min-w-0 flex-[1_1_480px] flex-col gap-10 bg-inverse px-12 py-10 text-[#FAFAF9] lg:flex">
      <Link to="/" className="flex items-center gap-3 text-[#FAFAF9] no-underline">
        <BrandMark light />
        <span className="flex flex-col leading-tight">
          <span className="text-[15px] font-bold">
            {t.brandPrimary} <span className="font-mono text-[13px] font-semibold text-[#A1A1AA]">{t.brandSecondary}</span>
          </span>
          <span className="text-[12px] text-[#A1A1AA]">by {site.accountName}</span>
        </span>
      </Link>
      <div className="mt-auto mb-auto">
        <h2 className="m-0 text-[36px] leading-tight font-semibold">
          {en ? (
            <>
              Keep your picks &amp; notes
              <br />
              <span className="text-[#A1A1AA]">everywhere you build</span>
            </>
          ) : (
            <>
              登录后，收藏和评论
              <br />
              <span className="text-[#A1A1AA]">都跟着你走</span>
            </>
          )}
        </h2>
        <ul className="m-0 mt-7 flex list-none flex-col gap-3.5 p-0 text-[15px] text-[#D4D4D8]">
          {items.map(([Icon, text]) => (
            <li key={text} className="flex items-center gap-3">
              <span className="grid size-8 flex-none place-items-center rounded-[10px] bg-[#27272A]">
                <Icon size={16} />
              </span>
              {text}
            </li>
          ))}
        </ul>
      </div>
    </aside>
  )
}

const inputCls =
  'h-12 w-full rounded-[10px] border border-control bg-surface px-3.5 text-[16px] text-ink outline-none focus:border-accent focus:shadow-[0_0_0_3px_var(--color-accent-soft)]'
const primaryBtn =
  'press mt-1 h-12 w-full cursor-pointer rounded-[10px] border-0 bg-primary font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-default disabled:opacity-60'

function Field({
  id,
  label,
  hint,
  extra,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { id: string; label: string; hint?: string; extra?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="text-[14px] font-medium">{label}</label>
        {extra}
      </div>
      <input id={id} className={inputCls} {...props} />
      {hint && <span className="text-[13px] text-muted">{hint}</span>}
    </div>
  )
}

function ErrorText({ children }: { children?: string | null }) {
  if (!children) return null
  return <p role="alert" className="m-0 rounded-[10px] bg-bad-soft px-3.5 py-2.5 text-[14px] text-bad">{children}</p>
}

function AuthForm({
  mode,
  setMode,
  redirectTo,
  socialError,
  onNeedVerify,
}: {
  mode: LoginMode
  setMode: (m: 'signin' | 'signup' | 'forgot') => void
  redirectTo?: string
  socialError?: string
  onNeedVerify: (email: string) => void
}) {
  const { locale } = useLocale()
  const en = locale === 'en'
  const { providers } = useAuthState()
  const refresh = useRefreshAuth()
  const navigate = useNavigate()
  const hydrated = useHydrated()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(socialError ? socialErrorText(socialError, en) : null)
  const signup = mode === 'signup'

  const reported = useRef(false)
  useEffect(() => {
    if (!socialError || reported.current) return
    reported.current = true
    const pending = takeSocialLogin()
    track('login-error', { method: pending?.method ?? 'social', mode: pending?.mode, code: socialError })
    navigate({ to: '/login', search: (p) => ({ ...p, error: undefined }), replace: true })
  }, [])

  const social = async (provider: 'google' | 'github') => {
    setError(null)
    track('login-start', { method: provider, mode })
    markSocialLogin(provider, mode)
    const back = `/login${redirectTo ? `?redirect=${encodeURIComponent(redirectTo)}` : ''}`
    const { error } = await authClient.signIn.social({ provider, callbackURL: redirectTo ?? '/', errorCallbackURL: back })
    if (error) {
      takeSocialLogin()
      track('login-error', { method: provider, mode, code: error.code ?? 'unknown' })
      setError(authErrorText(error.code, error.message))
    }
  }

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const email = String(f.get('email') ?? '').trim()
    const password = String(f.get('password') ?? '')
    setBusy(true)
    setError(null)
    try {
      if (!/^\S+@\S+\.\S+$/.test(email)) return setError(en ? 'Please enter a valid email address' : '请填写正确的邮箱')
      if (!password) return setError(en ? 'Please enter your password' : '请填写密码')
      takeSocialLogin()
      if (signup) {
        const name = String(f.get('name') ?? '').trim()
        if (!name) return setError(en ? 'Please enter a display name' : '请填写昵称')
        if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(password)) {
          setError(en ? 'Password must be at least 8 characters with letters and numbers' : '密码至少 8 位，包含字母和数字')
          return
        }
        track('login-start', { method: 'email', mode })
        const { error } = await authClient.signUp.email({ name, email, password })
        if (error) {
          track('login-error', { method: 'email', mode, code: error.code ?? 'unknown' })
          return setError(authErrorText(error.code, error.message))
        }
        onNeedVerify(email)
      } else {
        track('login-start', { method: 'email', mode })
        const { error } = await authClient.signIn.email({ email, password })
        if (error?.code === 'EMAIL_NOT_VERIFIED') {
          await authClient.emailOtp.sendVerificationOtp({ email, type: 'email-verification' })
          return onNeedVerify(email)
        }
        if (error) {
          track('login-error', { method: 'email', mode, code: error.code ?? 'unknown' })
          return setError(authErrorText(error.code, error.message))
        }
        track('login-success', { method: 'email', mode })
        await refresh()
        navigate({ href: redirectTo ?? '/' })
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <h1 className="m-0 text-[30px] leading-tight font-semibold">
        {signup ? (en ? 'Create account' : '创建账号') : en ? 'Welcome back' : '欢迎回来'}
      </h1>
      <p className="mt-2 mb-6 text-muted">
        {signup
          ? en
            ? 'Free account, takes less than a minute.'
            : '免费注册，一分钟搞定。'
          : en
            ? 'Sign in to save libraries, comment, and customize your profile.'
            : '登录后可以收藏、评论和编辑个人主页。'}
      </p>

      <div className="mb-6 grid grid-cols-2 rounded-[10px] bg-chip-2 p-1" role="group" aria-label={en ? 'Sign in or Sign up' : '登录或注册'}>
        {(['signin', 'signup'] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            onClick={() => setMode(m)}
            className={`h-[38px] cursor-pointer rounded-[8px] border-0 text-[14px] font-semibold transition-colors ${
              mode === m ? 'bg-surface text-ink shadow-[0_1px_2px_rgba(0,0,0,.12)]' : 'bg-transparent text-muted'
            }`}
          >
            {m === 'signin' ? (en ? 'Sign in' : '登录') : en ? 'Sign up' : '注册'}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2.5">
        <SocialButton provider="google" enabled={providers.google} onClick={() => social('google')} />
        <SocialButton provider="github" enabled={providers.github} onClick={() => social('github')} />
      </div>

      <div className="my-[22px] flex items-center gap-3 text-[13px] text-subtle">
        <span className="h-px flex-1 bg-line" />
        {en ? 'or continue with email' : '或使用邮箱'}
        <span className="h-px flex-1 bg-line" />
      </div>

      <form method="post" onSubmit={submit} className="flex flex-col gap-4" noValidate>
        {signup && (
          <Field
            id="f-name"
            name="name"
            label={en ? 'Display name' : '昵称'}
            required
            maxLength={20}
            autoComplete="nickname"
            placeholder={en ? 'Name shown on comments' : '评论时显示的名字'}
          />
        )}
        <Field id="f-email" name="email" label={en ? 'Email' : '邮箱'} type="email" required autoComplete="email" placeholder="you@example.com" />
        <Field
          id="f-pass"
          name="password"
          label={en ? 'Password' : '密码'}
          type="password"
          required
          minLength={8}
          maxLength={128}
          autoComplete={signup ? 'new-password' : 'current-password'}
          hint={signup ? (en ? 'At least 8 characters with letters and numbers' : '至少 8 位，包含字母和数字') : undefined}
          extra={
            !signup && (
              <button type="button" onClick={() => setMode('forgot')} className="cursor-pointer border-0 bg-transparent p-0 text-[13px] text-muted hover:text-ink">
                {en ? 'Forgot password?' : '忘记密码？'}
              </button>
            )
          }
        />
        <ErrorText>{error}</ErrorText>
        <button type="submit" disabled={busy || !hydrated} className={primaryBtn}>
          {busy ? (en ? 'Please wait…' : '请稍候…') : signup ? (en ? 'Sign up & send code' : '注册并发送验证码') : en ? 'Sign in' : '登录'}
        </button>
      </form>
    </>
  )
}

function SocialButton({ provider, enabled, onClick }: { provider: 'google' | 'github'; enabled: boolean; onClick: () => void }) {
  const { locale } = useLocale()
  const en = locale === 'en'
  const label = provider === 'google' ? 'Google' : 'GitHub'
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!enabled}
      title={enabled ? undefined : en ? `${label} sign-in is not configured` : `站点还没有配置 ${label} 登录`}
      className="press flex h-12 cursor-pointer items-center justify-center gap-2.5 rounded-[10px] border border-line-strong bg-surface font-medium text-ink transition-colors hover:bg-chip disabled:cursor-not-allowed disabled:opacity-50"
    >
      {provider === 'google' ? (
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
          <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
          <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
        </svg>
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.7 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
        </svg>
      )}
      {en ? `Continue with ${label}` : `使用 ${label} 继续`}
    </button>
  )
}

function useCountdown(seconds: number) {
  const [left, setLeft] = useState(seconds)
  useEffect(() => {
    if (left <= 0) return
    const t = setTimeout(() => setLeft((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [left])
  return [left, () => setLeft(seconds)] as const
}

function VerifyStep({ email, onBack, redirectTo }: { email: string; onBack: () => void; redirectTo?: string }) {
  const { locale } = useLocale()
  const en = locale === 'en'
  const [otp, setOtp] = useState('')
  const hydrated = useHydrated()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [left, restart] = useCountdown(60)
  const refresh = useRefreshAuth()
  const navigate = useNavigate()

  const verify = async (e: React.FormEvent) => {
    e.preventDefault()
    if (otp.length !== 6) return setError(en ? 'Please enter the 6-digit code' : '请输入 6 位验证码')
    setBusy(true)
    setError(null)
    const { error } = await authClient.emailOtp.verifyEmail({ email, otp })
    setBusy(false)
    if (error) {
      track('login-error', { method: 'email', mode: 'signup', code: error.code ?? 'unknown' })
      return setError(authErrorText(error.code, error.message))
    }
    track('login-success', { method: 'email', mode: 'signup' })
    await refresh()
    navigate({ href: redirectTo ?? '/' })
  }

  const resend = async () => {
    restart()
    setError(null)
    await authClient.emailOtp.sendVerificationOtp({ email, type: 'email-verification' })
  }

  return (
    <form method="post" onSubmit={verify}>
      <h1 className="m-0 text-[30px] leading-tight font-semibold">{en ? 'Check your email' : '查收验证码'}</h1>
      <p className="mt-2 mb-7 text-muted">
        {en ? (
          <>We sent a 6-digit code to <strong className="text-ink">{email}</strong>. Valid for 10 minutes.</>
        ) : (
          <>已向 <strong className="text-ink">{email}</strong> 发送 6 位验证码，10 分钟内有效。</>
        )}
      </p>
      <OtpInput value={otp} onChange={setOtp} />
      <div className="mt-4"><ErrorText>{error}</ErrorText></div>
      <button type="submit" disabled={busy || !hydrated} className={`${primaryBtn} mt-5`}>
        {busy ? (en ? 'Verifying…' : '验证中…') : en ? 'Verify & sign in' : '验证并登录'}
      </button>
      <div className="mt-[18px] flex flex-wrap justify-between gap-3 text-[14px] text-muted">
        {left > 0 ? (
          <span>{en ? `Resend in ${left}s` : `没收到？${left} 秒后可重新发送`}</span>
        ) : (
          <button type="button" onClick={resend} className="min-h-8 cursor-pointer border-0 bg-transparent p-0 text-[14px] text-ink underline">
            {en ? 'Resend code' : '重新发送验证码'}
          </button>
        )}
        <button type="button" onClick={onBack} className="min-h-8 cursor-pointer border-0 bg-transparent p-0 text-[14px] text-ink underline">
          {en ? 'Use another email' : '换个邮箱'}
        </button>
      </div>
    </form>
  )
}

function ForgotForm({ onSent, onBack }: { onSent: (email: string) => void; onBack: () => void }) {
  const { locale } = useLocale()
  const en = locale === 'en'
  const hydrated = useHydrated()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const email = String(new FormData(e.currentTarget).get('email') ?? '').trim()
    setBusy(true)
    setError(null)
    const { error } = await authClient.emailOtp.requestPasswordReset({ email })
    setBusy(false)
    if (error) return setError(authErrorText(error.code, error.message))
    onSent(email)
  }
  return (
    <form method="post" onSubmit={submit} className="flex flex-col gap-4">
      <div>
        <h1 className="m-0 text-[30px] leading-tight font-semibold">{en ? 'Reset password' : '重置密码'}</h1>
        <p className="mt-2 mb-2 text-muted">{en ? 'Enter your email and we will send a 6-digit code.' : '输入注册邮箱，我们会发一个 6 位验证码。'}</p>
      </div>
      <Field id="r-email" name="email" label={en ? 'Email' : '邮箱'} type="email" required autoComplete="email" placeholder="you@example.com" />
      <ErrorText>{error}</ErrorText>
      <button type="submit" disabled={busy || !hydrated} className={primaryBtn}>
        {busy ? (en ? 'Sending…' : '发送中…') : en ? 'Send code' : '发送验证码'}
      </button>
      <button type="button" onClick={onBack} className="min-h-10 cursor-pointer border-0 bg-transparent text-[14px] text-muted hover:text-ink">
        {en ? 'Back to sign in' : '返回登录'}
      </button>
    </form>
  )
}

function ResetStep({ email, onDone }: { email: string; onDone: () => void }) {
  const { locale } = useLocale()
  const en = locale === 'en'
  const [otp, setOtp] = useState('')
  const hydrated = useHydrated()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [ok, setOk] = useState(false)
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const password = String(new FormData(e.currentTarget).get('password') ?? '')
    if (otp.length !== 6) return setError(en ? 'Please enter the 6-digit code' : '请输入 6 位验证码')
    if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(password)) {
      return setError(en ? 'Password must be at least 8 characters with letters and numbers' : '密码至少 8 位，包含字母和数字')
    }
    setBusy(true)
    setError(null)
    const { error } = await authClient.emailOtp.resetPassword({ email, otp, password })
    setBusy(false)
    if (error) return setError(authErrorText(error.code, error.message))
    setOk(true)
  }
  if (ok) {
    return (
      <div>
        <h1 className="m-0 text-[30px] leading-tight font-semibold">{en ? 'Password updated' : '密码已重置'}</h1>
        <p className="mt-2 mb-6 text-muted">{en ? 'You can now sign in with your new password.' : '用新密码登录吧。'}</p>
        <button type="button" onClick={onDone} className={primaryBtn}>{en ? 'Sign in' : '去登录'}</button>
      </div>
    )
  }
  return (
    <form method="post" onSubmit={submit} className="flex flex-col gap-4">
      <div>
        <h1 className="m-0 text-[30px] leading-tight font-semibold">{en ? 'Set new password' : '设置新密码'}</h1>
        <p className="mt-2 mb-2 text-muted">
          {en ? <>Code sent to <strong className="text-ink">{email}</strong>.</> : <>验证码已发送到 <strong className="text-ink">{email}</strong>。</>}
        </p>
      </div>
      <OtpInput value={otp} onChange={setOtp} />
      <Field
        id="r-pass"
        name="password"
        label={en ? 'New password' : '新密码'}
        type="password"
        required
        minLength={8}
        autoComplete="new-password"
        hint={en ? 'At least 8 characters with letters and numbers' : '至少 8 位，包含字母和数字'}
      />
      <ErrorText>{error}</ErrorText>
      <button type="submit" disabled={busy || !hydrated} className={primaryBtn}>
        {busy ? (en ? 'Submitting…' : '提交中…') : en ? 'Reset password' : '重置密码'}
      </button>
    </form>
  )
}
