import { useId, useState } from 'react'

import { PRESET_COUNT, presetIndex } from '#/lib/avatar'

// 头像：用户上传的图片 > 选择的预设头像 > 按用户生成的默认头像（每个人不一样，刷新也不变）

const PALETTES = [
  ['#FDE68A', '#F97316', '#1E3A8A'],
  ['#BFDBFE', '#2742E8', '#F472B6'],
  ['#FBCFE8', '#BE185D', '#FDE68A'],
  ['#BBF7D0', '#15803D', '#1E1B4B'],
  ['#DDD6FE', '#6D28D9', '#FDBA74'],
  ['#FED7AA', '#C2410C', '#0F766E'],
  ['#E0E7FF', '#1E1B4B', '#F59E0B'],
  ['#CCFBF1', '#0F766E', '#E11D48'],
] as const

function hash(seed: string) {
  let h = 2166136261
  for (const ch of seed) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619) >>> 0
  return h
}

function rng(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** 生成的几何头像：背景 + 一个大圆 + 一个倾斜的圆角方块 + 一双眼睛 */
export function GeneratedAvatar({ seed, size, paletteIndex }: { seed: string; size: number; paletteIndex?: number }) {
  const clip = `av${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const r = rng(hash(seed))
  const [bg, a, b] = PALETTES[paletteIndex ?? hash(seed) % PALETTES.length]!
  const cx = 30 + r() * 40
  const cy = 30 + r() * 40
  const rad = 30 + r() * 14
  const rot = Math.round(r() * 90) - 45
  const sx = 10 + r() * 50
  const sy = 45 + r() * 30
  const eyeY = 42 + r() * 10
  const eyeGap = 12 + r() * 6
  const faceX = 50 + (r() - 0.5) * 12
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className="flex-none rounded-full" style={{ width: size, height: size }}>
      <clipPath id={clip}>
        <circle cx="50" cy="50" r="50" />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <rect width="100" height="100" fill={bg} />
        <circle cx={cx} cy={cy} r={rad} fill={a} />
        <rect x={sx} y={sy} width="44" height="44" rx="12" fill={b} opacity="0.92" transform={`rotate(${rot} ${sx + 22} ${sy + 22})`} />
        <circle cx={faceX - eyeGap / 2} cy={eyeY} r="4" fill="#fff" />
        <circle cx={faceX + eyeGap / 2} cy={eyeY} r="4" fill="#fff" />
        <circle cx={faceX - eyeGap / 2} cy={eyeY + 0.8} r="1.8" fill="#18181B" />
        <circle cx={faceX + eyeGap / 2} cy={eyeY + 0.8} r="1.8" fill="#18181B" />
      </g>
    </svg>
  )
}

export function PresetAvatar({ index, size }: { index: number; size: number }) {
  return <GeneratedAvatar seed={`preset-${index}`} paletteIndex={index % PALETTES.length} size={size} />
}

export const PRESETS = Array.from({ length: PRESET_COUNT }, (_, i) => i + 1)

export function Avatar({
  name,
  image,
  seed,
  size = 36,
  ring = false,
}: {
  name: string
  image?: string | null
  /** 生成默认头像用的种子，传用户 handle 或 id，改昵称头像不会变 */
  seed?: string | null
  size?: number
  ring?: boolean
}) {
  const [broken, setBroken] = useState(false)
  const ringCls = ring ? 'shadow-[0_0_0_3px_var(--color-surface),0_0_0_4px_var(--color-line)]' : ''
  const preset = presetIndex(image)

  let inner: React.ReactNode
  if (preset) inner = <PresetAvatar index={preset} size={size} />
  else if (image && !broken)
    inner = (
      <img
        src={image}
        alt=""
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        className="flex-none rounded-full object-cover"
        style={{ width: size, height: size }}
      />
    )
  else inner = <GeneratedAvatar seed={seed || name} size={size} />

  return (
    <span className={`inline-flex flex-none overflow-hidden rounded-full ${ringCls}`} style={{ width: size, height: size }}>
      {inner}
    </span>
  )
}
