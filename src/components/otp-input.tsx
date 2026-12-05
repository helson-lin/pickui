import { useRef } from 'react'

/** 6 格验证码输入：支持粘贴整串、退格回到上一格 */
export function OtpInput({ value, onChange, length = 6 }: { value: string; onChange: (v: string) => void; length?: number }) {
  const refs = useRef<Array<HTMLInputElement | null>>([])
  const digits = Array.from({ length }, (_, i) => value[i] ?? '')

  const setAt = (i: number, d: string) => {
    const next = digits.slice()
    next[i] = d
    onChange(next.join('').replace(/\s/g, '').slice(0, length))
  }

  return (
    <div className="grid grid-cols-6 gap-2" role="group" aria-label={`${length} 位验证码`}>
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el
          }}
          value={d}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`第 ${i + 1} 位`}
          maxLength={1}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, '')
            if (!v) return setAt(i, '')
            setAt(i, v.at(-1)!)
            refs.current[i + 1]?.focus()
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !d && i > 0) refs.current[i - 1]?.focus()
          }}
          onPaste={(e) => {
            const v = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length)
            if (!v) return
            e.preventDefault()
            onChange(v)
            refs.current[Math.min(v.length, length - 1)]?.focus()
          }}
          className="h-14 w-full rounded-xl border border-control bg-surface text-center text-[22px] font-semibold outline-none focus:border-ink focus:shadow-[0_0_0_4px_rgba(24,24,27,.08)]"
        />
      ))}
    </div>
  )
}
