import { Link, Navigate } from 'react-router';
import { platformApi, platformErrorMessage, type PageQuery } from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { buttonClassName, ErrorBlock, LoadingBlock, PageHeader, Panel } from '@/shared/ui';
import { onboardingPaths } from '../onboardingPaths';

const FIRST_PAGE: PageQuery = { page: 1, pageSize: 50 };
const loadRegistrations = (signal: AbortSignal) => platformApi.myRegistrations(FIRST_PAGE, signal);

/**
 * Generic landing after the payment provider redirect. The redirect carries no authority: this page
 * only routes back to the registration whose payment page reloads the authoritative invoice.
 * Query parameters added by the provider are ignored.
 */
export function PaymentReturnPage() {
  const registrations = useAsyncResource(loadRegistrations);
  const assigned =
    registrations.data?.items.filter(
      (item) => item.status === 'ESTABLISHED' && item.requestedPlanVersion !== null,
    ) ?? [];

  if (registrations.data && assigned.length === 1 && assigned[0]) {
    return <Navigate to={onboardingPaths.payment(assigned[0].associationRegistrationId)} replace />;
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader
        title="Kiểm tra thanh toán"
        description="Kết quả thanh toán được xác nhận bởi hệ thống thanh toán, không phải bởi việc quay lại từ trang nhà cung cấp."
      />
      <Panel flush>
        {registrations.status === 'error' && !registrations.data ? (
          <ErrorBlock
            error={registrations.error}
            message={platformErrorMessage(registrations.error)}
            onRetry={registrations.reload}
          />
        ) : !registrations.data ? (
          <LoadingBlock />
        ) : assigned.length === 0 ? (
          <div className="flex flex-col items-start gap-3 p-5">
            <p className="text-body text-fg-secondary">
              Chưa có hiệp hội đã chọn gói để kiểm tra thanh toán kỳ đầu.
            </p>
            <Link to={onboardingPaths.registrations} className={buttonClassName('outline')}>
              Về hiệp hội được cấp
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {assigned.map((item) => (
              <li
                key={item.associationRegistrationId}
                className="flex items-center justify-between gap-3 px-5 py-4"
              >
                <span className="text-body font-medium text-fg">{item.legalName}</span>
                <Link
                  to={onboardingPaths.payment(item.associationRegistrationId)}
                  className={buttonClassName('outline')}
                >
                  Xem thanh toán
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
