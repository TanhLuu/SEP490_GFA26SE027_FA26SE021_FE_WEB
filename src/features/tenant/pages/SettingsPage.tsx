import { lazy, Suspense, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { useTenantPermission } from '../model/useTenantPermission';
import {
  ActionFeedbackAlert,
  entitlementSourceLabel,
  platformApi,
  useResourceAction,
  type EffectiveFeature,
} from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  Button,
  DataTable,
  LoadingBlock,
  PageHeader,
  Panel,
  StatusBadge,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { WithTenant, WorkspaceError } from '../components/WorkspaceStates';
import { tenantPaths } from '../tenantPaths';

const KnowledgeDocumentsPanel = lazy(async () => ({
  default: (await import('@/features/aiAssistant/components/KnowledgeDocumentsPanel'))
    .KnowledgeDocumentsPanel,
}));

function FeaturePreferences({ tenantId }: { tenantId: string }) {
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.featureSettings(tenantId, signal),
    [tenantId],
  );
  const settings = useAsyncResource(loader);
  const action = useResourceAction(settings.reload);

  async function toggle(feature: EffectiveFeature) {
    const enabled = !feature.tenantEnabled;
    await action.execute(
      (signal) => platformApi.setFeaturePreference(tenantId, feature.code, enabled, signal),
      {
        success: enabled ? `Đã bật “${feature.name}”.` : `Đã tắt “${feature.name}”.`,
        errors: {
          conflict:
            'Không thể đổi: hiệp hội chưa hoạt động, không có kỳ đăng ký hiệu lực hoặc gói không bao gồm tính năng này.',
        },
      },
    );
  }

  if (settings.status === 'error' && !settings.data) {
    return <WorkspaceError error={settings.error} onRetry={settings.reload} />;
  }
  if (!settings.data) return <LoadingBlock rows={3} />;

  return (
    <div className="flex flex-col gap-4">
      <ActionFeedbackAlert feedback={action.feedback} />
      {!settings.data.tenantOperational ? (
        <Alert tone="warning">
          Hiệp hội hiện không hoạt động nên mọi tính năng đều tạm ngừng, dù gói có bao gồm.
        </Alert>
      ) : null}
      {settings.data.features.length === 0 ? (
        <p className="text-body text-fg-secondary">Gói hiện tại không khai báo tính năng nào.</p>
      ) : (
        <DataTable<EffectiveFeature>
          caption="Tính năng của hiệp hội"
          rows={settings.data.features}
          rowKey={(row) => row.featureId}
          columns={[
            {
              header: 'Tính năng',
              cell: (row) => (
                <div>
                  <p className="font-medium">{row.name}</p>
                  <p className="text-caption text-fg-muted">{entitlementSourceLabel(row.source)}</p>
                </div>
              ),
            },
            {
              header: 'Gói cho phép',
              hideOnMobile: true,
              cell: (row) => (
                <StatusBadge
                  label={row.platformEnabled ? 'Có' : 'Không'}
                  tone={row.platformEnabled ? 'success' : 'neutral'}
                />
              ),
            },
            {
              header: 'Đang dùng',
              cell: (row) => (
                <StatusBadge
                  label={
                    row.operationalEnabled
                      ? 'Đang hoạt động'
                      : row.tenantEnabled
                        ? 'Chưa hoạt động'
                        : 'Đã tắt'
                  }
                  tone={
                    row.operationalEnabled ? 'success' : row.tenantEnabled ? 'warning' : 'neutral'
                  }
                />
              ),
            },
            {
              header: 'Thao tác',
              align: 'right',
              cell: (row) =>
                row.source === 'BASIC' ? (
                  <span className="text-caption text-fg-muted">Có sẵn</span>
                ) : row.tenantEnabled ? (
                  <Button
                    variant="ghost"
                    disabled={action.pending}
                    onClick={() => void toggle(row)}
                  >
                    Tắt
                  </Button>
                ) : (
                  <Button
                    variant="ghost"
                    disabled={action.pending || !row.platformEnabled}
                    title={
                      row.platformEnabled ? undefined : 'Gói hiện tại không bao gồm tính năng này'
                    }
                    onClick={() => void toggle(row)}
                  >
                    Bật
                  </Button>
                ),
            },
          ]}
        />
      )}
      <p className="text-caption text-fg-muted">
        Đánh giá lúc {formatDateTime(settings.data.evaluatedAt)}
      </p>
    </div>
  );
}

/** Association settings; document management remains exclusive to the association admin. */
export function TenantSettingsPage() {
  const canConfigure = useTenantPermission('TENANT_FEATURE_CONFIGURE');
  const { accessContext } = useAuth();
  const [params] = useSearchParams();
  const canManageDocuments =
    accessContext.status === 'resolved' &&
    accessContext.role === 'ASSOCIATION_ADMIN' &&
    accessContext.scopeType === 'TENANT';
  const documents = canManageDocuments && params.get('tab') === 'documents';
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5">
      <PageHeader
        title="Cấu hình hiệp hội"
        description="Quản lý tính năng và tài liệu dùng để trợ lý AI giải đáp cho hội viên."
      />
      {canManageDocuments ? (
        <nav aria-label="Cấu hình hiệp hội" className="flex gap-1 border-b border-border">
          {[
            { to: tenantPaths.settings, label: 'Tính năng', active: !documents },
            { to: tenantPaths.aiDocuments, label: 'Tài liệu cho AI', active: documents },
          ].map((item) => (
            <Link
              key={item.to}
              to={item.to}
              aria-current={item.active ? 'page' : undefined}
              className={`border-b-2 px-4 py-3 text-body font-medium ${
                item.active
                  ? 'border-primary text-primary'
                  : 'border-transparent text-fg-secondary hover:text-fg'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      ) : null}
      {documents ? (
        <Suspense fallback={<LoadingBlock rows={2} />}>
          <KnowledgeDocumentsPanel />
        </Suspense>
      ) : canConfigure ? (
        <WithTenant>
          {(tenantId) => (
            <Panel title="Tính năng">
              <p className="mb-4 text-body text-fg-secondary">
                Bật hoặc tắt tính năng trong phạm vi gói nền tảng cho phép. Thao tác này không thay
                đổi gói.
              </p>
              <FeaturePreferences tenantId={tenantId} />
            </Panel>
          )}
        </WithTenant>
      ) : (
        <Alert>Tài khoản chưa được cấp quyền cấu hình tính năng của hiệp hội.</Alert>
      )}
    </div>
  );
}
