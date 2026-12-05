import { useMutation } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'

import { useRefreshAuth } from '#/hooks/use-viewer'
import { AVATAR_ACCEPT, AVATAR_MAX_INPUT_BYTES, presetIndex } from '#/lib/avatar'
import { errorText } from '#/lib/errors'
import { setAvatarPreset, uploadAvatar } from '#/server/avatar'
import { Avatar, GeneratedAvatar, PRESETS, PresetAvatar } from './avatar'

/** 编辑资料里的头像区：上传图片（可裁剪）、选预设、恢复默认。改动立即保存。 */
export function AvatarPicker({ name, seed, image }: { name: string; seed: string; image: string | null }) {
  const refresh = useRefreshAuth()
  const fileRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [localError, setLocalError] = useState<string | null>(null)

  const upload = useMutation({
    mutationFn: (blob: Blob) => {
      const fd = new FormData()
      fd.append('file', blob, 'avatar.jpg')
      return uploadAvatar({ data: fd })
    },
    onSuccess: async () => {
      setFile(null)
      await refresh()
    },
  })
  const preset = useMutation({
    mutationFn: (n: number) => setAvatarPreset({ data: { preset: n } }),
    onSuccess: refresh,
  })

  const current = presetIndex(image)
  const isUploaded = !!image && !current
  const error = localError ?? (upload.error ? errorText(upload.error) : preset.error ? errorText(preset.error) : null)

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    setLocalError(null)
    if (!f) return
    if (!f.type.startsWith('image/')) return setLocalError('请选择图片文件')
    if (f.size > AVATAR_MAX_INPUT_BYTES) return setLocalError('图片不能超过 10 MB')
    setFile(f)
  }

  const optionCls = (on: boolean) =>
    `grid cursor-pointer place-items-center rounded-full border-0 bg-transparent p-0.5 ${on ? 'shadow-[0_0_0_2px_var(--color-ink)]' : 'hover:shadow-[0_0_0_2px_rgba(24,24,27,.2)]'}`

  return (
    <div className="flex w-full max-w-[220px] flex-col items-center gap-3">
      <Avatar name={name} image={image} seed={seed} size={104} />
      <input ref={fileRef} type="file" accept={AVATAR_ACCEPT} onChange={onPick} className="sr-only" aria-label="选择头像图片" tabIndex={-1} />
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        disabled={upload.isPending}
        className="h-9 cursor-pointer rounded-[10px] border border-line-strong bg-surface px-3.5 text-[13px] font-medium hover:bg-chip disabled:opacity-60"
      >
        {upload.isPending ? '上传中…' : isUploaded ? '换一张图片' : '上传图片'}
      </button>

      <fieldset className="m-0 w-full border-0 p-0">
        <legend className="mb-2 w-full p-0 text-center text-[12px] text-muted">或者选一个</legend>
        <div className="grid grid-cols-5 justify-items-center gap-1.5">
          <button type="button" aria-label="默认头像" aria-pressed={!image} title="默认头像" onClick={() => preset.mutate(0)} className={optionCls(!image)}>
            <GeneratedAvatar seed={seed} size={32} />
          </button>
          {PRESETS.map((n) => (
            <button key={n} type="button" aria-label={`预设头像 ${n}`} aria-pressed={current === n} onClick={() => preset.mutate(n)} className={optionCls(current === n)}>
              <PresetAvatar index={n} size={32} />
            </button>
          ))}
        </div>
      </fieldset>

      {error && <p role="alert" className="m-0 text-center text-[13px] text-bad">{error}</p>}
      {file && <AvatarCropper file={file} busy={upload.isPending} onCancel={() => setFile(null)} onDone={(blob) => upload.mutate(blob)} />}
    </div>
  )
}

const VIEW = 280
const OUT = 512

function AvatarCropper({ file, busy, onCancel, onDone }: { file: File; busy: boolean; onCancel: () => void; onDone: (b: Blob) => void }) {
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [failed, setFailed] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null)
  const dialogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const url = URL.createObjectURL(file)
    const el = new Image()
    el.onload = () => setImg(el)
    el.onerror = () => setFailed(true)
    el.src = url
    return () => {
      el.onload = null
      el.onerror = null
      URL.revokeObjectURL(url)
    }
  }, [file])

  useEffect(() => {
    dialogRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])

  const base = img ? Math.max(VIEW / img.naturalWidth, VIEW / img.naturalHeight) : 1
  const scale = base * zoom
  const w = (img?.naturalWidth ?? 0) * scale
  const h = (img?.naturalHeight ?? 0) * scale
  // 图片必须始终盖满取景框
  const clamp = (p: { x: number; y: number }) => ({
    x: Math.min((w - VIEW) / 2, Math.max(-(w - VIEW) / 2, p.x)),
    y: Math.min((h - VIEW) / 2, Math.max(-(h - VIEW) / 2, p.y)),
  })
  const p = clamp(pos)

  const exportBlob = () => {
    if (!img) return
    const left = VIEW / 2 - w / 2 + p.x
    const top = VIEW / 2 - h / 2 + p.y
    const canvas = document.createElement('canvas')
    canvas.width = OUT
    canvas.height = OUT
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, -left / scale, -top / scale, VIEW / scale, VIEW / scale, 0, 0, OUT, OUT)
    canvas.toBlob((b) => b && onDone(b), 'image/jpeg', 0.92)
  }

  const nudge = (dx: number, dy: number) => setPos((cur) => clamp({ x: clamp(cur).x + dx, y: clamp(cur).y + dy }))

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={onCancel}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="crop-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 20 : 5
          if (e.key === 'ArrowLeft') nudge(step, 0)
          else if (e.key === 'ArrowRight') nudge(-step, 0)
          else if (e.key === 'ArrowUp') nudge(0, step)
          else if (e.key === 'ArrowDown') nudge(0, -step)
          else return
          e.preventDefault()
        }}
        className="w-full max-w-[360px] rounded-3xl bg-surface p-6 shadow-lift outline-none"
      >
        <h2 id="crop-title" className="m-0 text-[18px] font-bold">调整头像</h2>
        <p className="mt-1 mb-4 text-[13px] text-muted">拖动图片调整位置，用滑块缩放。</p>
        {failed ? (
          <p role="alert" className="text-[14px] text-bad">无法读取这张图片，换 JPG 或 PNG 试试。</p>
        ) : (
          <div
            className="relative mx-auto touch-none overflow-hidden rounded-2xl bg-chip select-none"
            style={{ width: VIEW, height: VIEW, cursor: drag.current ? 'grabbing' : 'grab' }}
            onPointerDown={(e) => {
              ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
              drag.current = { x: e.clientX, y: e.clientY, px: p.x, py: p.y }
            }}
            onPointerMove={(e) => {
              const d = drag.current
              if (d) setPos({ x: d.px + e.clientX - d.x, y: d.py + e.clientY - d.y })
            }}
            onPointerUp={() => {
              drag.current = null
              setPos(p)
            }}
          >
            {img && (
              <img
                src={img.src}
                alt=""
                draggable={false}
                className="pointer-events-none absolute max-w-none"
                style={{ width: w, height: h, left: VIEW / 2 - w / 2 + p.x, top: VIEW / 2 - h / 2 + p.y }}
              />
            )}
            {/* 圆形取景框外面压暗 */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_200px_rgba(255,255,255,.72)]" />
          </div>
        )}
        <label className="mt-5 flex items-center gap-3 text-[13px] text-muted">
          缩放
          <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="flex-1 accent-ink" />
        </label>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="h-10 cursor-pointer rounded-xl border border-line-strong bg-surface px-4 text-[14px]">取消</button>
          <button type="button" onClick={exportBlob} disabled={!img || busy} className="h-10 cursor-pointer rounded-xl border-0 bg-primary px-5 text-[14px] font-semibold text-on-primary disabled:opacity-50">
            {busy ? '上传中…' : '使用这张'}
          </button>
        </div>
      </div>
    </div>
  )
}
