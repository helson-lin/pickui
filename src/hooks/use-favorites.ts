import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react'

import { mergeFavorites, myFavoritesQuery, setFavorite } from '#/server/favorites'
import { useViewer } from './use-viewer'

// 未登录：收藏存在浏览器本地。登录后：存在账号里，并把本地的合并进去。

const KEY = 'pickui:favorites'
const EMPTY: string[] = []
let cache: string[] | null = null
const listeners = new Set<() => void>()

function readLocal(): string[] {
  if (cache) return cache
  try {
    const raw = window.localStorage.getItem(KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    cache = Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []
  } catch {
    cache = []
  }
  return cache
}

function writeLocal(next: string[]) {
  cache = next
  try {
    if (next.length) window.localStorage.setItem(KEY, JSON.stringify(next))
    else window.localStorage.removeItem(KEY)
  } catch {
    // 隐私模式下写不进去，只保留在内存里
  }
  listeners.forEach((l) => l())
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null
      cb()
    }
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(cb)
    window.removeEventListener('storage', onStorage)
  }
}

function useLocalFavorites() {
  return useSyncExternalStore(subscribe, readLocal, () => EMPTY)
}

export function useFavorites() {
  const viewer = useViewer()
  const qc = useQueryClient()
  const local = useLocalFavorites()
  const key = myFavoritesQuery(viewer?.id ?? '').queryKey
  const server = useQuery({ ...myFavoritesQuery(viewer?.id ?? ''), enabled: !!viewer })

  const mutation = useMutation({
    mutationFn: (v: { slug: string; on: boolean }) => setFavorite({ data: v }),
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: key })
      const prev = qc.getQueryData<string[]>(key)
      qc.setQueryData<string[]>(key, (cur = []) => (v.on ? [...new Set([...cur, v.slug])] : cur.filter((s) => s !== v.slug)))
      return { prev }
    },
    onError: (_e, _v, ctx) => qc.setQueryData(key, ctx?.prev),
    onSettled: () => qc.invalidateQueries({ queryKey: ['profile'] }),
  })

  const favorites = viewer ? (server.data ?? EMPTY) : local

  const toggle = useCallback(
    (slug: string) => {
      const on = !favorites.includes(slug)
      if (viewer) mutation.mutate({ slug, on })
      else writeLocal(on ? [...favorites, slug] : favorites.filter((s) => s !== slug))
    },
    [favorites, viewer, mutation],
  )
  const has = useCallback((slug: string) => favorites.includes(slug), [favorites])
  return { favorites, toggle, has }
}

/** 放在根组件里一次：登录后把本地收藏合并进账号 */
export function FavoritesSync() {
  const viewer = useViewer()
  const qc = useQueryClient()
  const done = useRef<string | null>(null)
  useEffect(() => {
    if (!viewer || done.current === viewer.id) return
    done.current = viewer.id
    const slugs = readLocal()
    if (slugs.length === 0) return
    mergeFavorites({ data: { slugs } })
      .then(() => {
        writeLocal([])
        return qc.invalidateQueries({ queryKey: ['favorites'] })
      })
      .catch(() => {
        done.current = null
      })
  }, [viewer, qc])
  return null
}
