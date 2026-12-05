// 发邮件。配置了 RESEND_API_KEY 和 MAIL_FROM 就通过 Resend 发送；
// 否则（本地开发）把内容打印到服务端控制台。

type Mail = { to: string; subject: string; text: string }

export async function sendMail(mail: Mail) {
  const key = process.env.RESEND_API_KEY
  const from = process.env.MAIL_FROM
  if (!key || !from) {
    console.info(`\n[邮件 · 未配置发信服务，仅打印]\n收件人：${mail.to}\n主题：${mail.subject}\n${mail.text}\n`)
    return
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [mail.to], subject: mail.subject, text: mail.text }),
  })
  if (!res.ok) {
    console.error('发送邮件失败', res.status, await res.text().catch(() => ''))
  }
}

const OTP_SUBJECT = {
  'email-verification': '你的注册验证码',
  'sign-in': '你的登录验证码',
  'forget-password': '重置密码验证码',
  'change-email': '更换邮箱验证码',
} as const

export function sendOtpMail(email: string, otp: string, type: keyof typeof OTP_SUBJECT) {
  return sendMail({
    to: email,
    subject: `${OTP_SUBJECT[type]} · 挑组件`,
    text: `你的验证码是 ${otp}，10 分钟内有效。\n\n如果这不是你本人的操作，请忽略这封邮件。\n\n—— 挑组件 PickUI`,
  })
}
