import { Outlet, createFileRoute } from '@tanstack/react-router'

import { SiteFooter, SiteHeader } from '#/components/site-chrome'
import { useLocale } from '#/lib/i18n'
import { currentEpisodeQuery } from '#/server/episode'

export const Route = createFileRoute('/_site')({
  loader: ({ context }) => context.queryClient.ensureQueryData(currentEpisodeQuery()),
  component: SiteLayout,
})

function SiteLayout() {
  const { t } = useLocale()
  return (
    <>
      <a
        href="#main"
        className="sr-only z-50 rounded-[10px] bg-primary px-4 py-3 font-semibold text-on-primary focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        {t.skipToContent}
      </a>
      <SiteHeader />
      <Outlet />
      <SiteFooter />
    </>
  )
}
