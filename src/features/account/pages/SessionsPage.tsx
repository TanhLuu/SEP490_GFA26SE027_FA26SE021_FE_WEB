import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { useAuthSession } from '@/core/auth';
import { normalizeError, type AppError } from '@/core/errors';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, ConfirmDialog, Icon, Spinner } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { accountApi } from '../api/accountApi';
import { SettingsCard } from '../components/SettingsCard';
import { getAccountErrorMessage } from '../model/accountErrorMessages';
import { activeDevices, activeSessions, describeClient } from '../model/sessions';
import type { DeviceDto, SessionDto } from '../model/types';

const PAGE_SIZE = 100;
/** Upper bound of pages read in one visit; IAM also returns ended sessions/devices. */
const MAX_PAGES = 5;

/** IAM lists are bare arrays without a total: keep reading while a full page comes back. */
async function readAllPages<T>(
  fetchPage: (page: number, pageSize: number, signal: AbortSignal) => Promise<T[]>,
  signal: AbortSignal,
): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const batch = await fetchPage(page, PAGE_SIZE, signal);
    items.push(...batch);
    if (batch.length < PAGE_SIZE) break;
  }
  return items;
}

function loadSessions(signal: AbortSignal) {
  return readAllPages<SessionDto>(accountApi.listSessions, signal);
}

function loadDevices(signal: AbortSignal) {
  return readAllPages<DeviceDto>(accountApi.listDevices, signal);
}

function LoadingRow({ label }: { label: string }) {
  return (
    <div role="status" className="flex items-center gap-2 text-body text-fg-secondary">
      <Spinner size="sm" /> {label}
    </div>
  );
}

function LoadError({ error, onRetry }: { error: AppError; onRetry: () => void }) {
  return (
    <Alert
      tone="danger"
      action={
        <Button variant="outline" onClick={onRetry}>
          Thử lại
        </Button>
      }
    >
      {getAccountErrorMessage(error)}
    </Alert>
  );
}

type PendingRevoke =
  | { kind: 'session'; item: SessionDto }
  | { kind: 'device'; item: DeviceDto; isCurrentDevice: boolean };

/** `/account/sessions`: active sessions, known devices and sign-out actions. */
export function SessionsPage() {
  const session = useAuthSession();
  const navigate = useNavigate();
  const sessions = useAsyncResource(loadSessions);
  const devices = useAsyncResource(loadDevices);
  const [now, setNow] = useState(Date.now);
  const reloadSessions = sessions.reload;
  const reloadDevices = devices.reload;
  useEffect(() => {
    // Refresh when returning to this screen, without background HTTP polling that would
    // keep an otherwise idle IAM session alive. Local expiry is re-evaluated every second.
    let lastRefresh = 0;
    function refreshVisible() {
      if (document.visibilityState === 'hidden' || Date.now() - lastRefresh < 1_000) return;
      lastRefresh = Date.now();
      setNow(Date.now());
      reloadSessions();
      reloadDevices();
    }
    const timer = window.setInterval(() => setNow(Date.now()), 1_000);
    window.addEventListener('focus', refreshVisible);
    document.addEventListener('visibilitychange', refreshVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refreshVisible);
      document.removeEventListener('visibilitychange', refreshVisible);
    };
  }, [reloadSessions, reloadDevices]);
  const [pending, setPending] = useState<PendingRevoke | null>(null);
  const [actionError, setActionError] = useState<AppError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [signOutAll, setSignOutAll] = useState(false);
  const [signingOut, setSigningOut] = useState<'current' | 'all' | null>(null);

  const revoke = useSubmitAction((signal, target: PendingRevoke) =>
    target.kind === 'session'
      ? accountApi.revokeSession(target.item.sessionId, signal)
      : accountApi.revokeDevice(target.item.deviceId, signal),
  );

  const sessionList = sessions.data ? activeSessions(sessions.data, now) : [];
  const deviceList = devices.data ? activeDevices(devices.data) : [];
  const currentDeviceId = sessionList.find((item) => item.isCurrent)?.deviceId ?? null;

  async function confirmRevoke() {
    if (!pending) return;
    setActionError(null);
    const result = await revoke.run(pending);
    if (result.status === 'skipped') return;
    const target = pending;
    setPending(null);
    if (result.status === 'success') {
      if (target.kind === 'device' && target.isCurrentDevice) {
        // This browser's session used the revoked device, so IAM ended it too.
        session.endAfterSecurityChange();
        navigate('/', { replace: true });
        return;
      }
      setNotice(
        target.kind === 'session' ? 'Đã kết thúc phiên đăng nhập.' : 'Đã thu hồi thiết bị.',
      );
    } else {
      setActionError(normalizeError(result.error));
    }
    sessions.reload();
    if (target.kind === 'device') devices.reload();
  }

  async function signOut(scope: 'current' | 'all') {
    if (signingOut) return;
    setSigningOut(scope);
    await session.logout(scope);
    navigate('/', { replace: true });
  }

  return (
    <div className="management-account-sessions flex flex-col gap-6">
      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {actionError ? <Alert tone="danger">{getAccountErrorMessage(actionError)}</Alert> : null}

      <SettingsCard
        icon="device"
        title="Phiên đăng nhập đang hoạt động"
        description="Các phiên đã đăng nhập, chưa bị thu hồi và chưa hết hạn. Đây không phải trạng thái đang online; hoạt động gần nhất được IAM cập nhật theo chu kỳ."
        action={
          <Button
            variant="ghost"
            onClick={() => {
              sessions.reload();
              devices.reload();
            }}
            disabled={sessions.status === 'loading'}
          >
            <Icon name="refresh" className="h-4 w-4" />
            Tải lại
          </Button>
        }
      >
        {sessions.status === 'error' ? (
          <LoadError error={sessions.error} onRetry={sessions.reload} />
        ) : null}
        {!sessions.data && sessions.status === 'error' ? null : !sessions.data ? (
          <LoadingRow label="Đang tải phiên đăng nhập…" />
        ) : sessionList.length === 0 ? (
          <p className="text-body text-fg-secondary">
            Không có phiên đăng nhập nào đang hoạt động.
          </p>
        ) : (
          <ul aria-label="Phiên đăng nhập" className="divide-y divide-border">
            {sessionList.map((item) => (
              <li
                key={item.sessionId}
                className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-body font-medium text-fg">
                    {describeClient(item)}
                    {item.isCurrent ? (
                      <span className="rounded-pill border border-success px-2 py-0.5 text-caption font-semibold text-fg">
                        Phiên hiện tại
                      </span>
                    ) : null}
                  </p>
                  <p className="text-caption text-fg-secondary">
                    Hoạt động gần nhất: {formatDateTime(item.lastSeenAt)}
                    {item.ipAddress ? ` · IP ${item.ipAddress}` : ''}
                  </p>
                  <p className="text-caption text-fg-muted">
                    Bắt đầu: {formatDateTime(item.createdAt)}
                  </p>
                </div>
                {item.isCurrent ? null : (
                  <Button
                    variant="outline"
                    className="shrink-0"
                    aria-label={`Kết thúc phiên ${describeClient(item)}`}
                    onClick={() => {
                      setNotice(null);
                      setPending({ kind: 'session', item });
                    }}
                  >
                    Kết thúc
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </SettingsCard>

      <SettingsCard
        icon="smartphone"
        title="Thiết bị đã ghi nhận"
        description="Các trình duyệt/ứng dụng đã ghi nhận và chưa bị thu hồi, kể cả khi đã đăng xuất. Mỗi hồ sơ trình duyệt được tính riêng; đây không phải danh sách thiết bị đang online. Những lần đăng nhập Web cũ chưa gửi định danh sẽ không có thiết bị."
      >
        {devices.status === 'error' ? (
          <LoadError error={devices.error} onRetry={devices.reload} />
        ) : null}
        {!devices.data && devices.status === 'error' ? null : !devices.data ? (
          <LoadingRow label="Đang tải thiết bị…" />
        ) : deviceList.length === 0 ? (
          <p className="text-body text-fg-secondary">Chưa có thiết bị nào được ghi nhận.</p>
        ) : (
          <ul aria-label="Thiết bị" className="divide-y divide-border">
            {deviceList.map((item) => {
              const isCurrentDevice = item.deviceId === currentDeviceId;
              return (
                <li
                  key={item.deviceId}
                  className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-body font-medium text-fg">
                      {describeClient(item)}
                      {isCurrentDevice ? (
                        <span className="rounded-pill border border-success px-2 py-0.5 text-caption font-semibold text-fg">
                          Thiết bị này
                        </span>
                      ) : null}
                    </p>
                    <p className="text-caption text-fg-secondary">
                      Lần đầu: {formatDateTime(item.firstSeenAt)} · Gần nhất:{' '}
                      {formatDateTime(item.lastSeenAt)}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    className="shrink-0"
                    aria-label={`Thu hồi thiết bị ${describeClient(item)}`}
                    onClick={() => {
                      setNotice(null);
                      setPending({ kind: 'device', item, isCurrentDevice });
                    }}
                  >
                    Thu hồi
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </SettingsCard>

      <SettingsCard
        icon="logout"
        title="Đăng xuất"
        description="Đăng xuất khỏi mọi thiết bị sẽ kết thúc tất cả phiên đăng nhập của tài khoản này."
      >
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button
            variant="secondary"
            loading={signingOut === 'current'}
            disabled={signingOut !== null}
            onClick={() => void signOut('current')}
          >
            Đăng xuất
          </Button>
          <Button
            variant="outline"
            disabled={signingOut !== null}
            onClick={() => setSignOutAll(true)}
          >
            Đăng xuất khỏi mọi thiết bị
          </Button>
        </div>
      </SettingsCard>

      <ConfirmDialog
        open={pending !== null}
        title={pending?.kind === 'device' ? 'Thu hồi thiết bị?' : 'Kết thúc phiên đăng nhập?'}
        description={
          pending?.kind === 'device'
            ? pending.isCurrentDevice
              ? 'Đây là thiết bị bạn đang dùng. Bạn sẽ bị đăng xuất ngay sau khi thu hồi.'
              : `Mọi phiên trên “${describeClient(pending.item)}” sẽ kết thúc và thiết bị này không thể đăng nhập lại bằng định danh cũ.`
            : pending
              ? `Phiên trên “${describeClient(pending.item)}” sẽ bị đăng xuất.`
              : undefined
        }
        confirmLabel={pending?.kind === 'device' ? 'Thu hồi' : 'Kết thúc phiên'}
        busy={revoke.pending}
        onCancel={() => setPending(null)}
        onConfirm={() => void confirmRevoke()}
      />

      <ConfirmDialog
        open={signOutAll}
        title="Đăng xuất khỏi mọi thiết bị?"
        description="Tất cả phiên đăng nhập của tài khoản, kể cả phiên này, sẽ kết thúc."
        confirmLabel="Đăng xuất tất cả"
        busy={signingOut === 'all'}
        onCancel={() => setSignOutAll(false)}
        onConfirm={() => void signOut('all')}
      />
    </div>
  );
}
