import { createServerFn } from '@tanstack/react-start'
import { eq } from 'drizzle-orm'
import { z } from 'zod'

import { db } from '#/db/index'
import { user } from '#/db/schema'
import { AVATAR_MAX_INPUT_BYTES, PRESET_COUNT } from '#/lib/avatar'
import { requireViewer } from './session'
import { removeUploaded, saveAvatar } from './uploads.server'

const recent = new Map<string, number[]>()
function tooFrequent(userId: string) {
  const now = Date.now()
  const hits = (recent.get(userId) ?? []).filter((t) => now - t < 3600_000)
  hits.push(now)
  recent.set(userId, hits)
  return hits.length > 10
}

async function currentImage(userId: string) {
  const u = await db.query.user.findFirst({ where: eq(user.id, userId), columns: { image: true } })
  return u?.image ?? null
}

/** 上传头像：服务端重新编码成 256×256 WebP，去掉 EXIF（含拍摄地点）等元数据 */
export const uploadAvatar = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator((data: FormData) => {
    if (!(data instanceof FormData)) throw new Error('请选择一张图片')
    const file = data.get('file')
    if (!(file instanceof File)) throw new Error('请选择一张图片')
    if (file.size > AVATAR_MAX_INPUT_BYTES) throw new Error('图片不能超过 10 MB')
    return file
  })
  .handler(async ({ data: file, context }) => {
    if (tooFrequent(context.viewer.id)) throw new Error('换头像太频繁了，过一会儿再试')
    const { default: sharp } = await import('sharp')
    let out: Buffer
    try {
      out = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 40_000_000, animated: false })
        .rotate()
        .resize(256, 256, { fit: 'cover', position: 'attention' })
        .webp({ quality: 86 })
        .toBuffer()
    } catch {
      throw new Error('无法识别这张图片，换一张 JPG 或 PNG 试试')
    }
    const old = await currentImage(context.viewer.id)
    const url = await saveAvatar(context.viewer.id, out)
    await db.update(user).set({ image: url, updatedAt: new Date() }).where(eq(user.id, context.viewer.id))
    await removeUploaded(old)
    return { image: url }
  })

/** 选预设头像，或恢复默认（按账号生成的头像） */
export const setAvatarPreset = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(z.object({ preset: z.number().int().min(0).max(PRESET_COUNT) }))
  .handler(async ({ data, context }) => {
    const old = await currentImage(context.viewer.id)
    const image = data.preset === 0 ? null : `preset:${data.preset}`
    await db.update(user).set({ image, updatedAt: new Date() }).where(eq(user.id, context.viewer.id))
    await removeUploaded(old)
    return { image }
  })
