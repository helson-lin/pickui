import type { Library } from '#/db/schema'
import { FRAMEWORKS, PRICES, STYLING, USES } from './taxonomy'

export const domainOf = (url: string) =>
  url.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, '')

export const frameworksText = (lib: Pick<Library, 'frameworks'>) =>
  lib.frameworks.map((f) => FRAMEWORKS[f]).join(' / ')

export const stackText = (lib: Pick<Library, 'primitives' | 'styling'>) => {
  const parts = [lib.primitives, ...lib.styling.map((s) => STYLING[s])].filter(Boolean)
  return parts.length ? parts.join(' · ') : '待确认'
}

export const usesText = (lib: Pick<Library, 'uses'>) =>
  lib.uses.map((u) => USES[u]).join(' / ')

export const priceText = (lib: Pick<Library, 'price'>) => PRICES[lib.price]
