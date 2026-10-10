import { createWebStore, type KeyValueStore } from '@/core/storage';
import type { LoginDeviceDto } from './types';

const DEVICE_KEY = 'bizconnect.iam.browser-device';
const browserStore = createWebStore(() => window.localStorage);
let volatileIdentifier: string | undefined;

/** Random browser-profile identifier, not a fingerprint or a credential. Clearing site data
 * creates a new identity. Storage failure keeps one identifier for this page's lifetime. */
export function browserDevice(
  store: KeyValueStore = browserStore,
  userAgent: string = navigator.userAgent,
): LoginDeviceDto {
  const saved = store.get(DEVICE_KEY);
  const identifier =
    saved && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(saved)
      ? saved
      : (volatileIdentifier ??= crypto.randomUUID());
  if (saved !== identifier) store.set(DEVICE_KEY, identifier);

  // Best-effort labels only; UA strings cannot identify a physical device reliably.
  const browser = /Edg/i.test(userAgent)
    ? 'Edge'
    : /OPR/i.test(userAgent)
      ? 'Opera'
      : /Firefox|FxiOS/i.test(userAgent)
        ? 'Firefox'
        : /Chrome|CriOS/i.test(userAgent)
          ? 'Chrome'
          : /Safari/i.test(userAgent)
            ? 'Safari'
            : 'Trình duyệt Web';
  const platform = /Android/i.test(userAgent)
    ? 'Android'
    : /iPhone|iPad|iPod/i.test(userAgent)
      ? 'iOS'
      : /Windows/i.test(userAgent)
        ? 'Windows'
        : /Macintosh|Mac OS/i.test(userAgent)
          ? 'macOS'
          : /Linux/i.test(userAgent)
            ? 'Linux'
            : 'Không xác định';
  return { identifier, name: `${browser} · ${platform}`, browser, platform };
}
