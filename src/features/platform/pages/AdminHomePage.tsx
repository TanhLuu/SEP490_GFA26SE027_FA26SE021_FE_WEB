import { Link } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Icon, PageHeader, type IconName } from '@/shared/ui';
import { platformApi } from '../api/platformApi';
import { platformPaths } from '../platformPaths';

const loadSubmitted = (signal: AbortSignal) =>
  platformApi.adminRegistrations({ page: 1, pageSize: 1, status: 'SUBMITTED' }, signal);
const loadProvisioning = (signal: AbortSignal) =>
  platformApi.adminTenants({ page: 1, pageSize: 1, status: 'PROVISIONING' }, signal);

interface ShortcutProps {
  to: string;
  icon: IconName;
  title: string;
  description: string;
  /** Live count from the backend; omitted while loading or on failure (never estimated). */
  count?: number;
  countLabel?: string;
}

function Shortcut({ to, icon, title, description, count, countLabel }: ShortcutProps) {
  return (
    <Link
      to={to}
      className="bizconnect-card flex flex-col gap-3 rounded-xl border border-border bg-surface p-5 shadow-card transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
    >
      <span className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-primary-subtle text-primary">
        <Icon name={icon} className="h-5 w-5" />
      </span>
      <div>
        <p className="text-title text-fg">{title}</p>
        <p className="mt-1 text-body text-fg-secondary">{description}</p>
      </div>
      {count !== undefined && countLabel ? (
        <p className="text-body font-semibold text-fg">
          {count} {countLabel}
        </p>
      ) : null}
    </Link>
  );
}

/** `/admin`: entry to platform administration tasks (counts come straight from the backend). */
export function AdminHomePage() {
  const submitted = useAsyncResource(loadSubmitted);
  const provisioning = useAsyncResource(loadProvisioning);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <PageHeader
        title="Quản trị nền tảng"
        description="Xét duyệt hiệp hội, quản lý gói dịch vụ và vòng đời hiệp hội trên BizConnect."
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Shortcut
          to={platformPaths.registrations}
          icon="association"
          title="Hồ sơ hiệp hội"
          description="Xét duyệt hồ sơ đăng ký mới và yêu cầu bổ sung thông tin."
          count={submitted.data?.totalCount}
          countLabel="hồ sơ chờ bắt đầu xét duyệt"
        />
        <Shortcut
          to={platformPaths.tenants}
          icon="platform"
          title="Hiệp hội"
          description="Vòng đời, kỳ đăng ký, điều chỉnh quyền lợi và hóa đơn phí nền tảng."
          count={provisioning.data?.totalCount}
          countLabel="hiệp hội đang khởi tạo"
        />
        <Shortcut
          to={platformPaths.plans}
          icon="payments"
          title="Gói dịch vụ"
          description="Danh mục gói và phát hành phiên bản giá mới."
        />
        <Shortcut
          to={platformPaths.features}
          icon="layout"
          title="Tính năng"
          description="Định nghĩa tính năng dùng trong phiên bản gói."
        />
        <Shortcut
          to={platformPaths.quotas}
          icon="shield"
          title="Hạn mức"
          description="Định nghĩa loại hạn mức và đơn vị đo."
        />
        <Shortcut
          to={platformPaths.support}
          icon="help"
          title="Yêu cầu hỗ trợ"
          description="Xử lý yêu cầu hỗ trợ từ các hiệp hội."
        />
        <Shortcut
          to="/admin/company-registrations"
          icon="business"
          title="Hồ sơ doanh nghiệp"
          description="Xét duyệt đăng ký doanh nghiệp."
        />
        <Shortcut
          to="/admin/accounts"
          icon="user"
          title="Tài khoản & quyền"
          description="Tài khoản, vai trò tùy chỉnh, gán quyền và lời mời nhân sự."
        />
        <Shortcut
          to="/admin/notifications/email"
          icon="mail"
          title="Thông báo"
          description="Cấu hình email và mẫu email của nền tảng."
        />
        <Shortcut
          to="/admin/finance/reconciliation"
          icon="payments"
          title="Tài chính"
          description="Đối soát giao dịch và khôi phục sự kiện thanh toán."
        />
      </div>
    </div>
  );
}
