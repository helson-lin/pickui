import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { emailOTP } from 'better-auth/plugins'
import { tanstackStartCookies } from 'better-auth/tanstack-start'
import { eq } from 'drizzle-orm'

import { db } from '#/db/index'
import * as schema from '#/db/schema'
import { sendOtpMail } from '#/server/mail'

const google =
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ? { clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET }
    : undefined

const github =
  process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET
    ? { clientId: process.env.GITHUB_CLIENT_ID, clientSecret: process.env.GITHUB_CLIENT_SECRET }
    : undefined

export const enabledProviders = { google: !!google, github: !!github }

/** 环境变量 ADMIN_EMAILS 里的邮箱注册后自动成为站长（博主） */
const adminEmails = (process.env.ADMIN_EMAILS ?? '')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean)

async function uniqueHandle(name: string, email: string) {
  const fromName = name.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 16)
  const fromEmail = email.split('@')[0]!.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 16)
  const base = fromName.length >= 3 ? fromName : fromEmail.length >= 3 ? fromEmail : 'user'
  for (let i = 0; i < 5; i++) {
    const candidate = i === 0 ? base : `${base}${Math.floor(1000 + Math.random() * 9000)}`
    const taken = await db.query.user.findFirst({ where: eq(schema.user.handle, candidate), columns: { id: true } })
    if (!taken) return candidate
  }
  return `${base}${crypto.randomUUID().slice(0, 8)}`
}

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema: { user: schema.user, session: schema.session, account: schema.account, verification: schema.verification },
  }),
  trustedOrigins: process.env.TRUSTED_ORIGINS?.split(',').map((s) => s.trim()),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
  },
  emailVerification: { autoSignInAfterVerification: true },
  socialProviders: { ...(google && { google }), ...(github && { github }) },
  account: {
    // 同一个已验证邮箱用不同方式登录，归到同一个账号
    accountLinking: { enabled: true, trustedProviders: ['google', 'github', 'email-password'] },
  },
  session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
  rateLimit: {
    customRules: {
      '/sign-in/email': { window: 15 * 60, max: 5 },
      '/sign-up/email': { window: 60 * 60, max: 5 },
    },
  },
  advanced: {
    // 只信任本机反代写入的 IP 头。不配的话取不到客户端 IP，
    // Better Auth 会把所有请求算进同一个桶，一个人就能打满全站额度。
    ipAddress: {
      trustedProxies: ['127.0.0.1', '::1'],
      ipAddressHeaders: ['x-real-ip', 'x-forwarded-for'],
    },
  },
  user: {
    additionalFields: {
      handle: { type: 'string', required: false, input: false },
      bio: { type: 'string', required: false, input: false },
      website: { type: 'string', required: false, input: false },
      role: { type: 'string', required: false, input: false, defaultValue: 'user' },
      favoritesPublic: { type: 'boolean', required: false, input: false, defaultValue: true },
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (u) => ({
          data: {
            ...u,
            name: (u.name || u.email.split('@')[0] || '新用户').slice(0, 20),
            handle: await uniqueHandle(u.name ?? '', u.email),
            role: adminEmails.includes(u.email.toLowerCase()) ? 'admin' : 'user',
          },
        }),
      },
    },
  },
  plugins: [
    emailOTP({
      overrideDefaultEmailVerification: true,
      sendVerificationOnSignUp: true,
      otpLength: 6,
      expiresIn: 10 * 60,
      allowedAttempts: 5,
      storeOTP: 'hashed',
      // 不 await：避免通过响应时间判断邮箱是否已注册
      sendVerificationOTP: async ({ email, otp, type }) => {
        void sendOtpMail(email, otp, type)
      },
    }),
    tanstackStartCookies(),
  ],
})
