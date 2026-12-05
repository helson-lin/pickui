import { useSuspenseQuery } from '@tanstack/react-query'

import { currentEpisodeQuery } from '#/server/episode'

/** 当前展示的「本期」。_site 和 admin 布局的 loader 已预取 */
export function useCurrentEpisode() {
  return useSuspenseQuery(currentEpisodeQuery()).data
}
