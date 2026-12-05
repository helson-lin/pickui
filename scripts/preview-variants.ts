// 给 public/previews 里的卡片截图生成小尺寸版本（<slug>-480.webp、<slug>-800.webp），生成后提交到仓库。
//
// 用法：pnpm preview-variants           补齐缺的
//       pnpm preview-variants --force   全部重新生成
// capture-previews 截完图会自动生成，一般不用手动跑。
import { existsSync } from 'node:fs'
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'

import { VARIANT_WIDTHS } from '../src/lib/image-variants'
import { writeVariants } from '../src/server/image-variants.server'

const DIR = 'public/previews'
const force = process.argv.includes('--force')
const isVariant = (f: string) => VARIANT_WIDTHS.some((w) => f.endsWith(`-${w}.webp`))

const files = (await readdir(DIR)).filter((f) => f.endsWith('.webp') && !isVariant(f))
let made = 0
for (const f of files) {
  const full = join(DIR, f)
  const missing = VARIANT_WIDTHS.some((w) => !existsSync(full.replace(/\.webp$/, `-${w}.webp`)))
  if (!force && !missing) continue
  await writeVariants(full, await readFile(full))
  made++
}
console.log(`${files.length} 张预览图，生成了 ${made} 张的小图`)
