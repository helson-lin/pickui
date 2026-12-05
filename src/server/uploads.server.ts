// 上传文件的存储。默认存在本地目录（UPLOAD_DIR，默认 ./uploads），通过 /uploads/* 访问。
// 部署时这个目录要放在持久化存储上；以后需要可以换成 S3 / R2，只改这个文件。
import { randomUUID } from 'node:crypto'
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

import { resizeVariant, writeVariants } from './image-variants.server'

export const UPLOAD_DIR = resolve(process.env.UPLOAD_DIR ?? 'uploads')

/** 头像：avatars/<用户>-<时间>.webp */
const AVATAR_FILE = /^avatars\/[A-Za-z0-9_-]{1,80}\.webp$/
/** 提交时附的截图：submissions/<用户>-<随机>.webp */
const SCREENSHOT_FILE = /^submissions\/[A-Za-z0-9_-]{1,80}\.webp$/
/** 截图的小尺寸版本：submissions/<用户>-<随机>-480.webp */
const SCREENSHOT_VARIANT = /^(submissions\/[A-Za-z0-9_-]{1,80})-(480|800)\.webp$/

const safeId = (userId: string) => userId.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40)

export async function saveAvatar(userId: string, data: Buffer) {
  const name = `avatars/${safeId(userId)}-${Date.now().toString(36)}.webp`
  await mkdir(join(UPLOAD_DIR, 'avatars'), { recursive: true })
  await writeFile(join(UPLOAD_DIR, name), data)
  return `/uploads/${name}`
}

export async function saveScreenshot(userId: string, data: Buffer) {
  const name = `submissions/${safeId(userId)}-${randomUUID().slice(0, 16)}.webp`
  await mkdir(join(UPLOAD_DIR, 'submissions'), { recursive: true })
  await writeFile(join(UPLOAD_DIR, name), data)
  await writeVariants(join(UPLOAD_DIR, name), data)
  return `/uploads/${name}`
}

/** 截图路径必须是本站 /uploads/submissions/ 下、且由这个用户上传的文件 */
export function isOwnScreenshot(url: string | null | undefined, userId: string) {
  if (!url || !url.startsWith('/uploads/')) return false
  const rel = url.slice('/uploads/'.length)
  if (!SCREENSHOT_FILE.test(rel) || SCREENSHOT_VARIANT.test(rel)) return false
  return rel.startsWith(`submissions/${safeId(userId)}-`)
}

/** 删除之前上传的头像（只处理本站 /uploads/avatars/ 下的文件） */
export async function removeUploaded(url: string | null | undefined) {
  const rel = url?.startsWith('/uploads/') ? url.slice('/uploads/'.length) : null
  if (!rel || !AVATAR_FILE.test(rel)) return
  await unlink(join(UPLOAD_DIR, rel)).catch(() => {})
}

export async function readUpload(rel: string) {
  if (!AVATAR_FILE.test(rel) && !SCREENSHOT_FILE.test(rel)) return null
  const data = await readFile(join(UPLOAD_DIR, rel)).catch(() => null)
  return data ?? (await makeMissingVariant(rel))
}

/** 早于小图功能上传的截图没有小图：第一次被请求时从原图生成并存下来 */
async function makeMissingVariant(rel: string) {
  const m = rel.match(SCREENSHOT_VARIANT)
  // 只从原图生成，不给小图再生成小图（否则 a-480-480-480.webp 这类请求能一直往磁盘写文件）
  if (!m || SCREENSHOT_VARIANT.test(`${m[1]}.webp`)) return null
  const full = await readFile(join(UPLOAD_DIR, `${m[1]}.webp`)).catch(() => null)
  if (!full) return null
  const data = await resizeVariant(full, Number(m[2]) as 480 | 800)
  await writeFile(join(UPLOAD_DIR, rel), data).catch(() => {})
  return data
}
