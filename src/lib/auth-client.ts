import { emailOTPClient } from 'better-auth/client/plugins'
import { createAuthClient } from 'better-auth/react'

export const authClient = createAuthClient({
  plugins: [emailOTPClient()],
})

/** Better Auth 的错误码翻成中文 */
export function authErrorText(code?: string, fallback?: string) {
  switch (code) {
    case 'INVALID_EMAIL_OR_PASSWORD':
      return '邮箱或密码不正确'
    case 'USER_ALREADY_EXISTS':
    case 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL':
      return '这个邮箱已经注册过了，直接登录吧'
    case 'EMAIL_NOT_VERIFIED':
      return '邮箱还没有验证'
    case 'PASSWORD_TOO_SHORT':
      return '密码至少 8 位'
    case 'PASSWORD_TOO_LONG':
      return '密码太长了'
    case 'INVALID_EMAIL':
      return '邮箱格式不正确'
    case 'INVALID_OTP':
      return '验证码不正确'
    case 'OTP_EXPIRED':
      return '验证码已过期，请重新发送'
    case 'TOO_MANY_ATTEMPTS':
      return '尝试次数太多，请重新发送验证码'
    default:
      return fallback || '出错了，请稍后再试'
  }
}
