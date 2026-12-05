import { queryOptions } from '@tanstack/react-query'
import { createMiddleware, createServerFn } from '@tanstack/react-start'
import { getRequestHeaders } from '@tanstack/react-start/server'

import { auth, enabledProviders } from '#/lib/auth'

export type Viewer = {
  id: string
  name: string
  image: string | null
  handle: string
  role: 'user' | 'admin'
  createdAt: Date
}

async function readViewer(): Promise<Viewer | null> {
  const s = await auth.api.getSession({ headers: getRequestHeaders() })
  if (!s) return null
  const u = s.user
  return {
    id: u.id,
    name: u.name,
    image: u.image ?? null,
    handle: u.handle ?? u.id,
    role: u.role === 'admin' ? 'admin' : 'user',
    createdAt: u.createdAt,
  }
}

export const getAuthState = createServerFn({ method: 'GET' }).handler(async () => ({
  viewer: await readViewer(),
  providers: enabledProviders,
}))

export const authStateQuery = () =>
  queryOptions({
    queryKey: ['auth'],
    queryFn: () => getAuthState(),
    staleTime: Infinity,
  })

/** 需要登录的服务端函数用它；没登录直接报错 */
export const requireViewer = createMiddleware({ type: 'function' }).server(async ({ next }) => {
  const viewer = await readViewer()
  if (!viewer) throw new Error('请先登录')
  return next({ context: { viewer } })
})

/** 可选登录：拿得到就带上 */
export const optionalViewer = createMiddleware({ type: 'function' }).server(async ({ next }) => {
  return next({ context: { viewer: await readViewer() } })
})

/** 只有站长能调用 */
export const requireAdmin = createMiddleware({ type: 'function' }).server(async ({ next }) => {
  const viewer = await readViewer()
  if (!viewer || viewer.role !== 'admin') throw new Error('没有权限')
  return next({ context: { viewer } })
})
