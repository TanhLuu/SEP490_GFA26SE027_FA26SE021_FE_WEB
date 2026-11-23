/**
 * A link typed by another user (event join link, meeting link) is opened only when it is an absolute
 * http(s) URL without embedded credentials; anything else (`javascript:`, `data:`, …) is shown as text.
 */
export function safeExternalUrl(value: string | null | undefined): string | null {
  if (!value?.trim()) return null;
  try {
    const url = new URL(value.trim());
    const web = url.protocol === 'https:' || url.protocol === 'http:';
    return web && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}
