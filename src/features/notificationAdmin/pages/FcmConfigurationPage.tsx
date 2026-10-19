import { ManagementWorkspace, ManagementGuide } from '@/shared/ui/ManagementWorkspace';
import { useState, useRef } from 'react';
import { apiRequest } from '@/core/api';
import { Alert, Button, PageHeader, TextField } from '@/shared/ui';
import { Panel, ResourceStatus } from '@/shared/ui/ManagementControls';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import {
  FCM_CONFIGURATION,
  fcmError,
  fcmResultMessage,
  importFirebaseAccount,
  type FcmConfiguration,
  type FcmConnectionResult,
  type ImportedFirebaseAccount,
} from '../model/fcmContracts';

export function FcmConfigurationPage() {
  const resource = useManagedResource((signal) =>
    apiRequest<FcmConfiguration>(FCM_CONFIGURATION, { authenticated: true, signal }),
  );
  const [test, setTest] = useState<FcmConnectionResult>();
  const configuration = resource.data;

  return (
    <ManagementWorkspace
      category="Thông báo ứng dụng"
      icon="mail"
      header={
        <>
          <PageHeader
            title="Cấu hình Firebase (FCM)"
            description="Quản lý chứng chỉ Google Service Account để kích hoạt kênh đẩy thông báo (Push Notifications) đến ứng dụng di động BizConnect."
          />
        </>
      }
      feedback={
        <>
          <ResourceStatus {...resource} errorMessage={fcmError} />
          {test ? (
            <Alert tone={test.connectionVerified ? 'success' : 'danger'}>
              {test.connectionVerified
                ? 'Google đã xác nhận kết nối và quyền gửi FCM. Chưa gửi thông báo thật đến thiết bị.'
                : fcmResultMessage(test.code)}
            </Alert>
          ) : null}
        </>
      }
      summary={
        <>
          {configuration && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
                <p className="text-xs font-medium text-fg-muted uppercase tracking-wider">
                  Trạng thái gửi
                </p>
                <p
                  className={`mt-2 text-xl font-bold ${configuration.enabled ? 'text-emerald-600' : 'text-fg-secondary'}`}
                >
                  {configuration.enabled ? 'Đang bật' : 'Đang tắt'}
                </p>
                <span className="text-xs text-fg-muted">Thông báo di động</span>
              </div>
              <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
                <p className="text-xs font-medium text-fg-muted uppercase tracking-wider">
                  Project ID
                </p>
                <p className="mt-2 text-sm font-semibold text-fg truncate">
                  {configuration.projectId || 'Chưa cấu hình'}
                </p>
                <span className="text-xs text-fg-muted">Firebase Cloud</span>
              </div>
              <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
                <p className="text-xs font-medium text-fg-muted uppercase tracking-wider">
                  Tài khoản dịch vụ
                </p>
                <p className="mt-2 text-sm font-semibold text-fg truncate">
                  {configuration.clientEmail || 'Chưa thiết lập'}
                </p>
                <span className="text-xs text-fg-muted">Service Account</span>
              </div>
              <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
                <p className="text-xs font-medium text-fg-muted uppercase tracking-wider">
                  Khóa bí mật
                </p>
                <p
                  className={`mt-2 text-sm font-semibold ${configuration.credentialConfigured ? 'text-emerald-600' : 'text-amber-600'}`}
                >
                  {configuration.credentialConfigured ? '✓ Đã mã hóa lưu' : 'Chưa nhập khóa'}
                </p>
                <span className="text-xs text-fg-muted">Private Key</span>
              </div>
            </div>
          )}
        </>
      }
      aside={
        <>
          <ManagementGuide title="Thiết lập Firebase">
            Nhập file tài khoản dịch vụ, kiểm tra project và lưu trước khi thử kết nối. Khóa riêng
            được mã hóa và không hiển thị lại.
          </ManagementGuide>
        </>
      }
    >
      {configuration ? (
        <FirebaseForm
          key={`${configuration.source}:${configuration.version ?? 'new'}`}
          configuration={configuration}
          busy={resource.busy}
          writable={resource.writable}
          onChange={() => setTest(undefined)}
          onSave={async (account, enabled) => {
            setTest(undefined);
            return (
              (
                await resource.mutate(
                  FCM_CONFIGURATION,
                  {
                    method: 'PUT',
                    body: {
                      version: configuration.version,
                      projectId: account?.projectId ?? configuration.projectId,
                      clientEmail: account?.clientEmail ?? configuration.clientEmail,
                      privateKey: account?.privateKey ?? null,
                      enabled,
                    },
                  },
                  'Đã lưu cấu hình Firebase.',
                )
              ).status === 'success'
            );
          }}
          onTest={async () => {
            setTest(undefined);
            const result = await resource.mutate(
              `${FCM_CONFIGURATION}/test`,
              { method: 'POST', body: { version: configuration.version } },
              '',
            );
            if (result.status === 'success') setTest(result.value as FcmConnectionResult);
          }}
        />
      ) : null}
    </ManagementWorkspace>
  );
}

function FirebaseForm({
  configuration,
  busy,
  writable,
  onSave,
  onTest,
  onChange,
}: {
  configuration: FcmConfiguration;
  busy: boolean;
  writable: boolean;
  onSave: (account: ImportedFirebaseAccount | undefined, enabled: boolean) => Promise<boolean>;
  onTest: () => Promise<void>;
  onChange: () => void;
}) {
  const [account, setAccount] = useState<ImportedFirebaseAccount>();
  const [enabled, setEnabled] = useState(configuration.enabled);
  const [importError, setImportError] = useState<string>();
  const [reading, setReading] = useState(false);
  const importRevision = useRef(0);
  const dirty = Boolean(account) || enabled !== configuration.enabled;
  return (
    <Panel title="Thông tin Firebase">
      <p className="text-body">
        Trạng thái đã lưu: <strong>{configuration.enabled ? 'Đang bật' : 'Đang tắt'}</strong>
      </p>
      {configuration.source === 'SERVER' && configuration.configured ? (
        <Alert>Cấu hình đang lấy từ máy chủ. Lưu tại đây để quản lý trên Web.</Alert>
      ) : null}
      <div>
        <label className="block text-xs font-semibold text-slate-700" htmlFor="firebase-json">
          Nhập file JSON tài khoản dịch vụ
        </label>
        <input
          id="firebase-json"
          type="file"
          accept=".json,application/json"
          disabled={busy || !writable}
          className="mt-2 block w-full text-sm text-slate-700 file:mr-4 file:cursor-pointer file:rounded-xl file:border-0 file:bg-blue-600 file:px-4 file:py-2.5 file:text-xs file:font-semibold file:text-white file:shadow-xs hover:file:bg-blue-700 disabled:file:cursor-not-allowed disabled:file:opacity-60 transition"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            const revision = ++importRevision.current;
            setReading(true);
            setImportError(undefined);
            setAccount(undefined);
            onChange();
            try {
              const imported = await importFirebaseAccount(file);
              if (revision === importRevision.current) setAccount(imported);
            } catch (error) {
              if (revision === importRevision.current)
                setImportError(
                  error instanceof Error ? error.message : 'Không đọc được file JSON.',
                );
            } finally {
              if (revision === importRevision.current) setReading(false);
            }
          }}
        />
        <p className="mt-2 text-xs text-slate-500">
          Firebase → Project settings → Service accounts → Generate new private key. Tối đa 64 KB.
        </p>
      </div>
      {reading ? (
        <p role="status" className="text-xs text-blue-600 font-medium">
          Đang đọc file…
        </p>
      ) : null}
      {importError ? <Alert tone="danger">{importError}</Alert> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Project ID"
          readOnly
          value={account?.projectId ?? configuration.projectId ?? ''}
        />
        <TextField
          label="Email tài khoản dịch vụ"
          readOnly
          value={account?.clientEmail ?? configuration.clientEmail ?? ''}
        />
        <TextField
          label="Khóa riêng"
          readOnly
          value={
            account
              ? 'Đã đọc từ file JSON'
              : configuration.credentialConfigured
                ? 'Đã cấu hình'
                : 'Chưa có'
          }
        />
      </div>
      <p className="text-xs text-slate-500">
        Khóa riêng được mã hóa trên Backend và không hiển thị lại trên Web. Chọn JSON mới để thay
        khóa.
      </p>
      <fieldset disabled={busy || !writable} className="space-y-2">
        <legend className="text-xs font-semibold text-slate-700">Gửi thông báo Android</legend>
        <div className="flex gap-6">
          {[
            { value: true, label: 'Bật' },
            { value: false, label: 'Tắt' },
          ].map((option) => (
            <label
              key={option.label}
              className="flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer"
            >
              <input
                type="radio"
                name="firebase-enabled"
                aria-label={`${option.label} gửi thông báo Android`}
                checked={enabled === option.value}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 accent-blue-600 cursor-pointer"
                onChange={() => {
                  setEnabled(option.value);
                  onChange();
                }}
              />
              {option.label}
            </label>
          ))}
        </div>
        <p className="text-caption text-fg-muted">Chọn Bật hoặc Tắt, rồi bấm Lưu cấu hình.</p>
      </fieldset>
      {account && configuration.projectId && account.projectId !== configuration.projectId ? (
        <Alert>
          Bạn đang đổi Firebase project. Ứng dụng Android phải có google-services.json cùng project,
          build lại và bật nhận thông báo lại.
        </Alert>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Button
          loading={busy}
          disabled={
            !writable ||
            reading ||
            !!importError ||
            (!account && !configuration.credentialConfigured)
          }
          onClick={async () => {
            if (await onSave(account, enabled)) setAccount(undefined);
          }}
        >
          Lưu cấu hình
        </Button>
        <Button
          variant="outline"
          disabled={!writable || busy || reading || dirty || !configuration.configured}
          onClick={() => void onTest()}
        >
          Kiểm tra kết nối
        </Button>
      </div>
      {dirty ? (
        <p className="text-caption text-fg-muted">Lưu thay đổi trước khi kiểm tra kết nối.</p>
      ) : null}
    </Panel>
  );
}
