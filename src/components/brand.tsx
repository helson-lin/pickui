import { site } from '#/config/site'
import { Avatar } from './avatar'

/** 博主头像：配置了 site.creatorAvatar 就用照片，否则用生成头像 */
export function CreatorAvatar({ size = 32, ring = false }: { size?: number; ring?: boolean }) {
  return <Avatar name={site.accountName} image={site.creatorAvatar} seed={`creator-${site.accountName}`} size={size} ring={ring} />
}

/** 网站标志。深色背景上用 light（深色部分换成白色） */
export function BrandMark({ size = 36, light = false }: { size?: number; light?: boolean }) {
  if (light) {
    return <img src="/brand/pickui-icon-light.svg" alt="" width={size} height={size} className="flex-none" style={{ width: size, height: size }} />
  }
  return (
    <>
      <img src="/brand/pickui-icon.svg" alt="" width={size} height={size} className="flex-none dark:hidden" style={{ width: size, height: size }} />
      <img src="/brand/pickui-icon-light.svg" alt="" width={size} height={size} className="hidden flex-none dark:block" style={{ width: size, height: size }} />
    </>
  )
}
