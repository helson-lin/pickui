// 响应式截图：每张 1200 宽的卡片截图旁边另存 480 / 800 宽的小图（<名字>-480.webp），
// 页面用 srcset + sizes 让浏览器按实际显示宽度挑，手机上的小缩略图不用再下 1200 宽的原图。
// 小图由 src/server/image-variants.server.ts 生成。

export const VARIANT_WIDTHS = [480, 800] as const
export type VariantWidth = (typeof VARIANT_WIDTHS)[number]

/** 原图宽度，和 screenshot.server.ts / capture-previews.ts 一致 */
const FULL_WIDTH = 1200

/** 只有本站生成的截图才有小图；外链图片原样使用 */
const HAS_VARIANTS = /^\/(?:previews|uploads\/submissions)\/[A-Za-z0-9_-]+\.webp$/

export const variantUrl = (url: string, w: VariantWidth) => url.replace(/\.webp$/, `-${w}.webp`)

export function srcSetOf(url: string) {
  if (!HAS_VARIANTS.test(url)) return undefined
  return [...VARIANT_WIDTHS.map((w) => `${variantUrl(url, w)} ${w}w`), `${url} ${FULL_WIDTH}w`].join(', ')
}

/** 列表卡片截图的显示宽度：手机一列铺满；平板两列约 460px；桌面三列约 365px（实测） */
export const CARD_SIZES = '(max-width: 640px) calc(100vw - 64px), (max-width: 1100px) 460px, 370px'
