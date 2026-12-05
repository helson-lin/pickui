// 评论的自动审核规则。命中的评论先隐藏，进审核队列（第三阶段的审核后台）。

/** 敏感词。按需补充，命中即转为待审核 */
export const BLOCKED_WORDS: string[] = []

const LINK = /(https?:\/\/|www\.|\.(com|cn|net|io|dev|app)\b)/i

export function needsReview(body: string) {
  if (LINK.test(body)) return true
  const lower = body.toLowerCase()
  return BLOCKED_WORDS.some((w) => w && lower.includes(w.toLowerCase()))
}

export const COMMENT_MAX = 500
/** 注册不满 24 小时的账号每小时最多发几条 */
export const NEW_ACCOUNT_HOURLY_LIMIT = 5
