import type { SVGProps } from 'react'

type P = SVGProps<SVGSVGElement> & { size?: number }

const base = ({ size = 16, ...rest }: P) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  'aria-hidden': true as const,
  ...rest,
})

const stroke = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
}

export const HeartIcon = ({ filled, ...p }: P & { filled?: boolean }) => (
  <svg {...base(p)} fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2} strokeLinejoin="round">
    <path d="M12 20.5s-7.5-4.6-9.5-9.3C1.2 7.9 3.3 4.5 6.8 4.5c2 0 3.6 1.1 5.2 3 1.6-1.9 3.2-3 5.2-3 3.5 0 5.6 3.4 4.3 6.7-2 4.7-9.5 9.3-9.5 9.3Z" />
  </svg>
)

export const SearchIcon = (p: P) => (
  <svg {...base(p)} {...stroke}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
)

export const ArrowUpRightIcon = (p: P) => (
  <svg {...base(p)} {...stroke}>
    <path d="M7 17 17 7M8 7h9v9" />
  </svg>
)

export const ChevronLeftIcon = (p: P) => (
  <svg {...base(p)} {...stroke}>
    <path d="M15 6l-6 6 6 6" />
  </svg>
)

export const PlayIcon = (p: P) => (
  <svg {...base(p)} fill="currentColor">
    <path d="M8 5.5v13l11-6.5z" />
  </svg>
)

export const PlusIcon = (p: P) => (
  <svg {...base(p)} {...stroke} strokeWidth={2.6}>
    <path d="M12 5v14M5 12h14" />
  </svg>
)

export const UserIcon = (p: P) => (
  <svg {...base(p)} {...stroke}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
  </svg>
)

export const SlidersIcon = (p: P) => (
  <svg {...base(p)} {...stroke}>
    <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
    <circle cx="16" cy="7" r="2" />
    <circle cx="10" cy="17" r="2" />
  </svg>
)

export const CheckIcon = (p: P) => (
  <svg {...base(p)} {...stroke} strokeWidth={2.4}>
    <path d="M5 12.5 10 17 19 7" />
  </svg>
)

export const XIcon = (p: P) => (
  <svg {...base(p)} {...stroke} strokeWidth={2.4}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
)

export const MailIcon = (p: P) => (
  <svg {...base(p)} {...stroke}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m3 7 9 6 9-6" />
  </svg>
)

export const GithubIcon = (p: P) => (
  <svg {...base(p)} fill="currentColor">
    <path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.7 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
  </svg>
)

export const SunIcon = (p: P) => (
  <svg {...base(p)} {...stroke}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.66 6.34l1.41-1.41" />
  </svg>
)

export const MoonIcon = (p: P) => (
  <svg {...base(p)} {...stroke}>
    <path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7Z" />
  </svg>
)

export const ChatIcon = (p: P) => (
  <svg {...base(p)} {...stroke}>
    <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />
  </svg>
)

export const GlobeIcon = (p: P) => (
  <svg {...base(p)} {...stroke}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18" />
  </svg>
)

export const SortIcon = (p: P) => (
  <svg {...base(p)} {...stroke}>
    <path d="M3 7h14M3 12h10M3 17h6" />
    <path d="m17 14 3 3 3-3M20 9v8" />
  </svg>
)

export const PlayCircleIcon = (p: P) => (
  <svg {...base(p)} {...stroke}>
    <circle cx="12" cy="12" r="9" />
    <path d="M10 8.5 16 12l-6 3.5Z" fill="currentColor" stroke="none" />
  </svg>
)

export const CopyIcon = (p: P) => (
  <svg {...base(p)} {...stroke}>
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
)

export const ArrowRightIcon = (p: P) => (
  <svg {...base(p)} {...stroke}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
)

export const SparklesIcon = (p: P) => (
  <svg {...base(p)} {...stroke}>
    <path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z" />
    <path d="M19 16v4M17 18h4" />
  </svg>
)

export const AlertTriangleIcon = (p: P) => (
  <svg {...base(p)} {...stroke}>
    <path d="M10.3 3.9 2.2 18a2 2 0 0 0 1.7 3h16.2a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
    <path d="M12 9v4M12 17h.01" />
  </svg>
)

export const TerminalIcon = (p: P) => (
  <svg {...base(p)} {...stroke}>
    <path d="m5 7 5 5-5 5M12 17h7" />
  </svg>
)

export const FileTextIcon = (p: P) => (
  <svg {...base(p)} {...stroke}>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" />
    <path d="M14 3v5h5M9 13h6M9 17h4" />
  </svg>
)
