import { Link } from '@tanstack/react-router'

import { useLocale } from '#/lib/i18n'
import { topicName } from '#/lib/topics'
import type { Topic } from '#/lib/topics'

/** 一排专题链接：首页底部、专题页「其他专题」都用它 */
export function TopicLinks({
  title,
  topics,
  className = '',
}: {
  title: string
  topics: Array<{ topic: Topic; n: number }>
  className?: string
}) {
  const { locale } = useLocale()
  return (
    <nav aria-label={title} className={className}>
      <h2 className="m-0 mb-4 text-[18px] font-semibold tracking-[-0.015em]">{title}</h2>
      <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
        {topics.map(({ topic, n }) => (
          <li key={topic.slug}>
            <Link
              to="/topics/$topic"
              params={{ topic: topic.slug }}
              className="press inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-[13.5px] font-medium text-ink-2 no-underline transition-colors hover:border-line-strong hover:bg-chip hover:text-ink"
            >
              {topicName(topic, locale)}
              <span className="font-mono text-[11.5px] text-subtle tabular-nums">{n}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
