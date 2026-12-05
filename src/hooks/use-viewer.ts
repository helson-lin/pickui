import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { useCallback } from 'react'

import { authStateQuery } from '#/server/session'

export function useAuthState() {
  return useSuspenseQuery(authStateQuery()).data
}

export function useViewer() {
  return useAuthState().viewer
}

/** 登录、登出、改资料之后调用：刷新登录状态和依赖它的数据 */
export function useRefreshAuth() {
  const qc = useQueryClient()
  const router = useRouter()
  return useCallback(async () => {
    await qc.invalidateQueries({ queryKey: ['auth'] })
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['favorites'] }),
      qc.invalidateQueries({ queryKey: ['comments'] }),
      qc.invalidateQueries({ queryKey: ['profile'] }),
    ])
    await router.invalidate()
  }, [qc, router])
}
