import { StatusBadge } from '@/shared/ui';

/** What the platform is doing with the company itself; its membership status stays as it is. */
export function CompanyStandingBadges({
  suspended,
  underReverification,
}: {
  suspended: boolean;
  underReverification: boolean;
}) {
  return (
    <>
      {suspended ? (
        <span title="Quản trị nền tảng đang đình chỉ doanh nghiệp này.">
          <StatusBadge label="Bị nền tảng đình chỉ" tone="danger" />
        </span>
      ) : null}
      {underReverification ? (
        <span title="Quản trị nền tảng đang yêu cầu doanh nghiệp nộp lại giấy tờ.">
          <StatusBadge label="Đang xác minh lại" tone="warning" />
        </span>
      ) : null}
    </>
  );
}
