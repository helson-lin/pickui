import type { InspectResult, SubmissionSource } from '#/db/schema'
import { FetchBlocked, safeFetch } from './safe-fetch.server'

const decode = (s: string) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))

const clip = (s: string | null | undefined, n: number) => (s ? decode(s).replace(/\s+/g, ' ').trim().slice(0, n) : null)

function meta(html: string, names: string[]) {
  for (const name of names) {
    const re = new RegExp(`<meta[^>]+(?:name|property)=["']${name}["'][^>]*>`, 'i')
    const tag = html.match(re)?.[0]
    const content = tag?.match(/content=["']([^"']*)["']/i)?.[1]
    if (content) return content
  }
  return null
}

/** 网页正文的纯文本，用来核对摘录 */
export function pageText(html: string) {
  // 标题和 meta 描述也算页面内容（很多站点的简介只写在这里）
  const metaText = [...html.matchAll(/<meta[^>]+content=["']([^"']*)["'][^>]*>/gi)].map((m) => m[1]).join(' ')
  return unquote(decode(metaText + ' ' +
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/\s+/g, ' ')
    .toLowerCase())
}

/** 统一弯引号、全角空格等，避免摘录因为标点不同对不上 */
const unquote = (s: string) => s.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\u00A0|\u3000/g, ' ')

const norm = (s: string) => unquote(decode(s)).replace(/\s+/g, ' ').trim().toLowerCase()

export function parseGithubRepo(url?: string | null) {
  if (!url) return null
  const m = url.match(/^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:[/?#]|$)/i)
  return m ? `${m[1]}/${m[2]}` : null
}

async function github(repo: string): Promise<InspectResult['github']> {
  const headers: Record<string, string> = { Accept: 'application/vnd.github+json' }
  if (process.env.GITHUB_API_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_API_TOKEN}`
  const res = await safeFetch(`https://api.github.com/repos/${repo}`, { headers })
  if (res.status !== 200) return null
  const j = JSON.parse(res.text) as {
    full_name: string
    stargazers_count: number
    license: { spdx_id: string | null } | null
    pushed_at: string | null
    archived: boolean
  }
  return {
    repo: j.full_name,
    stars: j.stargazers_count,
    license: j.license?.spdx_id && j.license.spdx_id !== 'NOASSERTION' ? j.license.spdx_id : null,
    pushedAt: j.pushed_at,
    archived: j.archived,
  }
}

export async function inspectUrl(url: string, repoUrl?: string | null): Promise<InspectResult> {
  const repo = parseGithubRepo(repoUrl) ?? parseGithubRepo(url)
  const [page, gh] = await Promise.allSettled([safeFetch(url), repo ? github(repo) : Promise.resolve(null)])
  const githubInfo = gh.status === 'fulfilled' ? gh.value : null
  if (page.status === 'rejected') {
    const e = page.reason
    return { url, reachable: false, error: e instanceof FetchBlocked ? e.message : '无法打开页面', github: githubInfo }
  }
  const { status, text, contentType } = page.value
  const html = contentType.includes('html') ? text : ''
  return {
    url,
    reachable: status >= 200 && status < 400,
    status,
    title: clip(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1], 200),
    description: clip(meta(html, ['description', 'og:description']), 400),
    image: clip(meta(html, ['og:image', 'twitter:image']), 500),
    github: githubInfo,
  }
}

/** 到每个来源页面里核对摘录；同一页面只抓一次，最多抓 6 个页面 */
export async function verifySources(sources: SubmissionSource[]): Promise<SubmissionSource[]> {
  const urls = [...new Set(sources.map((s) => s.url))].slice(0, 6)
  const texts = new Map<string, string | null>()
  await Promise.all(
    urls.map(async (u) => {
      try {
        const r = await safeFetch(u)
        texts.set(u, r.status < 400 ? pageText(r.text) : null)
      } catch {
        texts.set(u, null)
      }
    }),
  )
  return sources.map((s) => {
    const text = texts.get(s.url)
    if (text == null) return { ...s, verified: null }
    return { ...s, verified: text.includes(norm(s.quote)) }
  })
}
