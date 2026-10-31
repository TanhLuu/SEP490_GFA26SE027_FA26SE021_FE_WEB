import { useCallback } from 'react';
import { platformErrorMessage } from '@/features/platform';
import { LegalDossierPanel } from '@/features/platform/components/LegalDossierPanel';
import { legalApi } from '@/features/platform/model/legalVerification';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { ErrorBlock, LoadingBlock, PageHeader } from '@/shared/ui';
import { WithTenant } from '../components/WorkspaceStates';
import { useTenantPermission } from '../model/useTenantPermission';

function LegalDocuments({ tenantId }: { tenantId: string }) {
  const canWrite = useTenantPermission('TENANT_PROFILE_UPDATE');
  const loader = useCallback(
    (signal: AbortSignal) => legalApi.get({ kind: 'tenant', tenantId }, signal),
    [tenantId],
  );
  const legal = useAsyncResource(loader);
  if (legal.status === 'error' && !legal.data)
    return (
      <ErrorBlock
        error={legal.error}
        message={platformErrorMessage(legal.error)}
        onRetry={legal.reload}
      />
    );
  if (!legal.data) return <LoadingBlock label="Đang tải hồ sơ pháp lý…" />;
  return (
    <LegalDossierPanel
      scope={{ kind: 'tenant', tenantId }}
      view={legal.data}
      reload={legal.reload}
      canWrite={canWrite}
    />
  );
}

/** `/association/legal-documents`: verified status, reverification requests and every document sent. */
export function LegalDocumentsPage() {
  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        title="Hồ sơ pháp lý"
        description="Trạng thái xác minh pháp lý của hiệp hội, các yêu cầu nộp lại giấy tờ và toàn bộ giấy tờ hiệp hội đã gửi cho nền tảng."
      />
      <WithTenant>{(tenantId) => <LegalDocuments tenantId={tenantId} />}</WithTenant>
    </div>
  );
}
