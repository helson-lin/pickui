export const PRESET_COUNT = 8

/** user.image 存成 "preset:3" 表示选了第 3 个预设头像 */
export function presetIndex(image?: string | null) {
  const m = image?.match(/^preset:(\d+)$/)
  const n = m ? Number(m[1]) : 0
  return n >= 1 && n <= PRESET_COUNT ? n : 0
}

export const AVATAR_MAX_INPUT_BYTES = 10 * 1024 * 1024
export const AVATAR_ACCEPT = 'image/png,image/jpeg,image/webp,image/gif'
