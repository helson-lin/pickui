import { z } from 'zod'

/** 后台和 MCP 共用的「本期」校验 */
export const episodeInput = z.object({
  issue: z.number().int().min(1, '期数从 1 开始').max(100000),
  title: z.string().trim().min(1, '请填这一期的标题').max(80, '标题最多 80 个字'),
  titleEn: z.string().trim().max(120, '英文标题最多 120 个字符').optional(),
})
