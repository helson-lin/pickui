import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'

import { episodeInput } from '#/lib/episode-input'
import { getCurrentEpisode, issueCounts, setCurrentEpisode } from './episode.server'
import { requireAdmin } from './session'

const fetchCurrentEpisode = createServerFn({ method: 'GET' }).handler(() => getCurrentEpisode())

export const updateCurrentEpisode = createServerFn({ method: 'POST' })
  .middleware([requireAdmin])
  .validator(episodeInput)
  .handler(({ data }) => setCurrentEpisode(data))

const fetchIssueCounts = createServerFn({ method: 'GET' })
  .middleware([requireAdmin])
  .handler(() => issueCounts())

export const currentEpisodeQuery = () =>
  queryOptions({ queryKey: ['episode'], queryFn: () => fetchCurrentEpisode(), staleTime: 60_000 })

export const issueCountsQuery = () =>
  queryOptions({ queryKey: ['admin', 'issues'], queryFn: () => fetchIssueCounts() })
