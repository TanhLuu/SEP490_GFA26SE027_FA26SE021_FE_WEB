import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { platformApi, platformErrorMessage } from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  buttonClassName,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Pagination,
  Panel,
  StatusBadge,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { onboardingPaths } from '../onboardingPaths';
import { associationProgress } from '../model/associationProgress';
import { ManagedAssociationContent } from '../components/ManagedAssociationContent';

const PAGE_SIZE = 10;

/**
 * `/association-registration`: associations assigned to the signed-in administrator by Super Admin.
 * Initial plan selection/payment requires ownership, without active tenant workspace access.
 */
export function MyRegistrationsPage() {
  const [page, setPage] = useState(1);
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.myRegistrations({ page, pageSize: PAGE_SIZE }, signal),
    [page],
  );
  const registrations = useAsyncResource(loader);
  const data = registrations.data;

  // A single assigned association opens directly, with its inline plan choices.
  // Multiple assignments stay explicit so the user never buys for an inferred tenant.
  const soleAssociation = data?.totalCount === 1 ? data.items[0] : undefined;
  if (soleAssociation && data?.items.length === 1) {
    return (
      <ManagedAssociationContent
        key={soleAssociation.associationRegistrationId}
        registrationId={soleAssociation.associationRegistrationId}
      />
    );
  }

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        title="Hiệp hội được cấp"
        description="Hiệp hội do quản trị nền tảng tạo và cấp tài khoản quản trị. Nộp hồ sơ pháp lý, sau khi được duyệt thì chọn gói và thanh toán để bắt đầu hoạt động."
        actions={
          <Link to={onboardingPaths.plans} className={buttonClassName('outline')}>
            Xem gói dịch vụ
          </Link>
        }
      />
      <Alert tone="info">
        Mỗi hiệp hội bên dưới cho biết đang ở bước nào. Sau khi thanh toán, hệ thống tự kích hoạt
        hiệp hội và cấp quyền quản trị cho bạn.
      </Alert>
      <Panel title="Hiệp hội của tôi" flush>
        {registrations.status === 'error' && !data ? (
          <ErrorBlock
            error={registrations.error}
            message={platformErrorMessage(registrations.error)}
            onRetry={registrations.reload}
          />
        ) : !data ? (
          <LoadingBlock label="Đang tải hiệp hội…" />
        ) : data.items.length === 0 ? (
          <EmptyBlock
            icon="association"
            title="Bạn chưa được cấp hiệp hội"
            description="Liên hệ quản trị nền tảng để được tạo hiệp hội và cấp tài khoản quản trị."
          />
        ) : (
          <>
            <ul className="divide-y divide-border">
              {data.items.map((item) => {
                const status = associationProgress(item);
                return (
                  <li key={item.associationRegistrationId}>
                    <Link
                      to={onboardingPaths.registration(item.associationRegistrationId)}
                      className="flex flex-col gap-2 px-5 py-4 transition-colors hover:bg-subtle sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-body font-semibold text-fg">{item.legalName}</p>
                        <p className="text-caption text-fg-secondary">
                          {item.requestedPlanVersion
                            ? `${item.requestedPlanVersion.planName} · phiên bản ${item.requestedPlanVersion.versionNo}`
                            : 'Chưa chọn gói'}
                          {' · '}
                          {`Tạo ${formatDateTime(item.createdAt)}`}
                        </p>
                      </div>
                      <StatusBadge label={status.label} tone={status.tone} />
                    </Link>
                  </li>
                );
              })}
            </ul>
            {data.totalPages > 1 ? (
              <Pagination
                page={data.page}
                totalPages={data.totalPages}
                totalCount={data.totalCount}
                disabled={registrations.status === 'loading'}
                onPageChange={setPage}
              />
            ) : null}
          </>
        )}
      </Panel>
    </div>
  );
}
