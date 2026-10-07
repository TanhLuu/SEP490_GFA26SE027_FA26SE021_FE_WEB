import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { platformApi, platformErrorMessage, registrationStatus } from '@/features/platform';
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

const PAGE_SIZE = 10;

/**
 * `/association-registration`: the signed-in account's own association registrations. Registering
 * an association does not need (or grant) any SYSTEM role until Platform activates the tenant.
 */
export function MyRegistrationsPage() {
  const [page, setPage] = useState(1);
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.myRegistrations({ page, pageSize: PAGE_SIZE }, signal),
    [page],
  );
  const registrations = useAsyncResource(loader);
  const data = registrations.data;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <PageHeader
        title="Đăng ký hiệp hội"
        description="Đưa hiệp hội của bạn lên BizConnect: chọn gói dịch vụ, gửi hồ sơ để Quản trị nền tảng xét duyệt, sau đó thanh toán kỳ đầu để khởi tạo không gian hiệp hội."
        actions={
          <>
            <Link to={onboardingPaths.plans} className={buttonClassName('outline')}>
              Xem gói dịch vụ
            </Link>
            <Link to={onboardingPaths.newRegistration} className={buttonClassName('primary')}>
              Tạo hồ sơ mới
            </Link>
          </>
        }
      />
      <Alert tone="info">
        Tài khoản của bạn chỉ trở thành Quản trị hiệp hội sau khi hồ sơ được duyệt, thanh toán kỳ
        đầu được xác nhận và hệ thống khởi tạo xong hiệp hội.
      </Alert>
      <Panel title="Hồ sơ của tôi" flush>
        {registrations.status === 'error' && !data ? (
          <ErrorBlock
            error={registrations.error}
            message={platformErrorMessage(registrations.error)}
            onRetry={registrations.reload}
          />
        ) : !data ? (
          <LoadingBlock label="Đang tải hồ sơ…" />
        ) : data.items.length === 0 ? (
          <EmptyBlock
            icon="association"
            title="Bạn chưa có hồ sơ đăng ký hiệp hội"
            description="Tạo hồ sơ nháp, bạn có thể lưu và hoàn thiện trước khi gửi xét duyệt."
            action={
              <Link to={onboardingPaths.newRegistration} className={buttonClassName('primary')}>
                Tạo hồ sơ mới
              </Link>
            }
          />
        ) : (
          <>
            <ul className="divide-y divide-border">
              {data.items.map((item) => {
                const status = registrationStatus(item.status);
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
                          {item.submittedAt
                            ? `Nộp ${formatDateTime(item.submittedAt)}`
                            : `Tạo ${formatDateTime(item.createdAt)}`}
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
