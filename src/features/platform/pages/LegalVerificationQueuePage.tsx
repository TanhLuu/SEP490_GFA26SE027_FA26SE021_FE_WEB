import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  DataTable,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Panel,
  SelectField,
  StatusBadge,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import {
  legalApi,
  legalKind,
  legalStatus,
  type LegalQueueItem,
  type LegalVerificationStatus,
} from '../model/legalVerification';
import { platformErrorMessage } from '../model/platformErrors';
import { platformPaths } from '../platformPaths';

type Filter = LegalVerificationStatus | 'OPEN';

/** `/admin/association-verifications`: legal dossiers waiting for the platform (oldest first). */
export function LegalVerificationQueuePage() {
  const [filter, setFilter] = useState<Filter>('SUBMITTED');
  const loader = useCallback((signal: AbortSignal) => legalApi.queue(filter, signal), [filter]);
  const queue = useAsyncResource(loader);
  return (
    <div className="sa-tenant-workspace sa-tenant-legal-queue mx-auto flex w-full max-w-7xl flex-col gap-5">
      <PageHeader
        title="Hồ sơ pháp lý hiệp hội"
        description="Hồ sơ hiệp hội đã gửi, cần duyệt trước khi hiệp hội được chọn gói, và các yêu cầu xác minh lại đang mở."
      />
      <Panel flush className="sa-tenant-legal-directory">
        <div className="sa-tenant-legal-toolbar">
          <SelectField
            label="Trạng thái"
            value={filter}
            options={[
              { value: 'SUBMITTED', label: 'Chờ duyệt' },
              { value: 'OPEN', label: 'Đang mở (chờ nộp, bổ sung, duyệt)' },
              { value: 'NEED_MORE_INFO', label: 'Cần bổ sung' },
              { value: 'APPROVED', label: 'Đã duyệt' },
              { value: 'REJECTED', label: 'Bị từ chối' },
            ]}
            onChange={(event) => setFilter(event.target.value as Filter)}
          />
        </div>
        {queue.status === 'error' && !queue.data ? (
          <ErrorBlock
            error={queue.error}
            message={platformErrorMessage(queue.error)}
            onRetry={queue.reload}
          />
        ) : !queue.data ? (
          <LoadingBlock rows={3} />
        ) : queue.data.length === 0 ? (
          <p className="px-5 py-6 text-body text-fg-secondary">Không có hồ sơ nào.</p>
        ) : (
          <DataTable<LegalQueueItem>
            caption="Hồ sơ pháp lý hiệp hội"
            rows={queue.data}
            rowKey={(row) => row.verificationId}
            columns={[
              {
                header: 'Hiệp hội',
                cell: (row) => (
                  <Link
                    className="font-medium text-primary hover:underline"
                    to={`${platformPaths.tenant(row.tenantId)}?tab=legal`}
                  >
                    {row.tenantName}
                  </Link>
                ),
              },
              { header: 'Loại', hideOnMobile: true, cell: (row) => legalKind[row.kind] },
              { header: 'Trạng thái', cell: (row) => <StatusBadge {...legalStatus[row.status]} /> },
              {
                header: 'Gửi lúc / hạn',
                hideOnMobile: true,
                cell: (row) => (
                  <span className={row.overdue ? 'font-semibold text-danger' : undefined}>
                    {row.submittedAt ? formatDateTime(row.submittedAt) : '—'}
                    {row.dueAt ? ` · hạn ${formatDateTime(row.dueAt)}` : ''}
                  </span>
                ),
              },
              {
                header: 'Tệp',
                hideOnMobile: true,
                align: 'right',
                cell: (row) => row.documentCount,
              },
            ]}
          />
        )}
      </Panel>
    </div>
  );
}
