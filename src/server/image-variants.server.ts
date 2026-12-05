// 生成截图的小尺寸版本（见 src/lib/image-variants.ts）。
// 上传时直接生成；仓库里的预览图由 scripts/preview-variants.ts 生成后提交。
import { writeFile } from 'node:fs/promises'

import sharp from 'sharp'

import { VARIANT_WIDTHS } from '#/lib/image-variants'
import type { VariantWidth } from '#/lib/image-variants'

export async function resizeVariant(full: Buffer, w: VariantWidth) {
  return sharp(full).resize({ width: w }).webp({ quality: 78 }).toBuffer()
}

/** 在 <名字>.webp 旁边写出 <名字>-480.webp、<名字>-800.webp */
export async function writeVariants(fullPath: string, full: Buffer) {
  await Promise.all(
    VARIANT_WIDTHS.map(async (w) => writeFile(fullPath.replace(/\.webp$/, `-${w}.webp`), await resizeVariant(full, w))),
  )
}
