import { lazy, Suspense } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { useTenantPermission } from '../model/useTenantPermission';
import { quotaOf } from '../model/featureQuotas';
import { useTenantId } from '../model/tenantScope';
import { TenantFeatureSettingsPanel } from '@/features/platform';
import { Alert, LoadingBlock, PageHeader } from '@/shared/ui';
import { AiAccessNotice } from '../components/AiAccessNotice';
import { WithTenant } from '../components/WorkspaceStates';
import { FeatureQuotaDetail } from '../components/FeatureQuotaDetail';
import { tenantPaths } from '../tenantPaths';

const KnowledgeDocumentsPanel = lazy(async () => ({
  default: (await import('@/features/aiKnowledge')).KnowledgeDocumentsPanel,
}));

/** Association settings; document management remains exclusive to the association admin. */
export function TenantSettingsPage() {
  const canRead = useTenantPermission('TENANT_FEATURE_READ');
  const canReadPackage = useTenantPermission('TENANT_SUBSCRIPTION_READ');
  const canReadSupport = useTenantPermission('TENANT_SUPPORT_READ');
  const { accessContext } = useAuth();
  const [params] = useSearchParams();
  const tenant = useTenantId();
  const canManageDocuments =
    accessContext.status === 'resolved' &&
    accessContext.role === 'ASSOCIATION_ADMIN' &&
    accessContext.scopeType === 'TENANT';
  const documents = canManageDocuments && params.get('tab') === 'documents';
  return (
    <div className="flex w-full flex-col gap-5">
      <PageHeader
        title="Tính năng & tài liệu AI"
        description="Xem tính năng được cấp và quản lý tài liệu dùng để trợ lý AI giải đáp cho hội viên."
      />
      {canManageDocuments ? (
        <nav aria-label="Tính năng & tài liệu AI" className="flex gap-1 border-b border-border">
          {[
            { to: tenantPaths.settings, label: 'Tính năng được cấp', active: !documents },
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
        <>
          {tenant ? <AiAccessNotice key={tenant} tenantId={tenant} /> : null}
          <Suspense fallback={<LoadingBlock rows={2} />}>
            <KnowledgeDocumentsPanel tenant={tenant} />
          </Suspense>
        </>
      ) : canRead ? (
        <WithTenant>
          {(tenantId) => (
            <TenantFeatureSettingsPanel
              key={tenantId}
              tenantId={tenantId}
              detail={(feature) => {
                const code = quotaOf(feature.code);
                return code ? <FeatureQuotaDetail tenantId={tenantId} code={code} /> : null;
              }}
              packageHref={canReadPackage ? tenantPaths.subscription : undefined}
              supportHref={canReadSupport ? tenantPaths.support : undefined}
            />
          )}
        </WithTenant>
      ) : (
        <Alert>Tài khoản chưa được cấp quyền xem tính năng của hiệp hội.</Alert>
      )}
    </div>
  );
}
