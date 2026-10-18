import { useMemo } from 'react';
import { useParams } from 'react-router';
import { useAuth } from '@/core/auth';
import {
  SupportRequestDetail,
  SupportRequestList,
  type SupportOwner,
} from '@/features/platform/components/SupportWorkspace';
import { Alert, PageHeader } from '@/shared/ui';

const listPath = '/business/support';
const requestPath = (requestId: string) => `${listPath}/${encodeURIComponent(requestId)}`;

/** The owner's company as IAM resolved it for this session; never taken from the URL. */
function useOwnerCompany(): SupportOwner | null {
  const { accessContext } = useAuth();
  const companyId =
    accessContext.status === 'resolved' && accessContext.scopeType === 'COMPANY'
      ? accessContext.scopeId
      : null;
  return useMemo(() => (companyId ? { kind: 'company', id: companyId } : null), [companyId]);
}

/** `/business/support`: the company's support requests to Platform administration. */
export function BusinessSupportPage() {
  const owner = useOwnerCompany();
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <PageHeader
        title="Hỗ trợ"
        description="Chọn gửi BizConnect hoặc hiệp hội có liên quan. Bạn vẫn có thể liên hệ khi doanh nghiệp đang bị đình chỉ."
      />
      {owner ? (
        <SupportRequestList owner={owner} canCreate requestPath={requestPath} />
      ) : (
        <Alert>Quyền chủ doanh nghiệp chưa được xác nhận.</Alert>
      )}
    </div>
  );
}

/** `/business/support/:requestId`. */
export function BusinessSupportDetailPage() {
  const owner = useOwnerCompany();
  const { requestId = '' } = useParams();
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      {owner ? (
        <SupportRequestDetail
          owner={owner}
          requestId={requestId}
          canCancel
          canReply
          listPath={listPath}
        />
      ) : (
        <Alert>Quyền chủ doanh nghiệp chưa được xác nhận.</Alert>
      )}
    </div>
  );
}
