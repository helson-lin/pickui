/** 提交截图的限制，服务端和 MCP 工具描述共用 */
export const SCREENSHOT_MAX_BYTES = 8 * 1024 * 1024
export const SCREENSHOT_ACCEPT = 'image/png,image/jpeg,image/webp'
/** base64 会比原始字节大 4/3，留一点余量再判长度 */
export const SCREENSHOT_BASE64_MAX = Math.ceil(SCREENSHOT_MAX_BYTES / 3) * 4 + 64
