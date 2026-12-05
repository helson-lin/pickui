// 提交截图的处理：解码 → 统一裁成卡片比例 → WebP。
// 不接受任何原样转发的字节：只存 sharp 重新编码后的图片，扩展名和 Content-Type 由我们决定。
import sharp from 'sharp'

import { SCREENSHOT_MAX_BYTES } from '#/lib/screenshot'

/** 卡片预览区的宽高比与宽度，和 scripts/capture-previews.ts 保持一致 */
const CARD_WIDTH = 1200
const CARD_HEIGHT = 714

export class ScreenshotError extends Error {}

/** 把任意受支持的图片转成 1200×714 的 WebP；失败抛 ScreenshotError */
export async function toCardWebp(input: Buffer) {
  if (input.byteLength === 0) throw new ScreenshotError('图片是空的')
  if (input.byteLength > SCREENSHOT_MAX_BYTES) throw new ScreenshotError('图片不能超过 8 MB')
  try {
    return await sharp(input, { limitInputPixels: 40_000_000, animated: false })
      .rotate()
      .resize(CARD_WIDTH, CARD_HEIGHT, { fit: 'cover', position: 'top' })
      .webp({ quality: 82 })
      .toBuffer()
  } catch {
    throw new ScreenshotError('无法识别这张图片，请上传 PNG / JPEG / WebP 截图')
  }
}

/** 解析 base64（允许带 data:image/...;base64, 前缀） */
export function fromBase64(raw: string) {
  const body = raw.startsWith('data:') && raw.includes(',') ? raw.slice(raw.indexOf(',') + 1) : raw
  const buf = Buffer.from(body, 'base64')
  if (buf.byteLength === 0) throw new ScreenshotError('base64 解码后是空的')
  return buf
}
