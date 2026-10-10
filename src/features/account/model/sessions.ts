import type { DeviceDto, SessionDto } from './types';

/** IAM returns ended sessions too; only sessions that can still be used are listed. */
export function isSessionActive(session: SessionDto, now = Date.now()): boolean {
  return (
    session.revokedAt === null &&
    Date.parse(session.idleExpiresAt) > now &&
    Date.parse(session.absoluteExpiresAt) > now
  );
}

/** Current session first, then most recently seen. */
export function activeSessions(sessions: readonly SessionDto[], now = Date.now()): SessionDto[] {
  return sessions
    .filter((session) => isSessionActive(session, now))
    .sort(
      (a, b) =>
        Number(b.isCurrent) - Number(a.isCurrent) ||
        Date.parse(b.lastSeenAt) - Date.parse(a.lastSeenAt),
    );
}

export function activeDevices(devices: readonly DeviceDto[]): DeviceDto[] {
  return devices.filter((device) => device.revokedAt === null);
}

/** Human label from the client-supplied device metadata (not proof of a physical device). */
export function describeClient(item: {
  deviceName: string | null;
  browser: string | null;
  platform: string | null;
}): string {
  const parts = [item.browser, item.platform].filter(Boolean);
  return (
    item.deviceName?.trim() || (parts.length > 0 ? parts.join(' · ') : 'Thiết bị không xác định')
  );
}
