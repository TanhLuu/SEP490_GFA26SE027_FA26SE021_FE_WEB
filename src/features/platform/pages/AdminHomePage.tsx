import { Link } from 'react-router';
import { Icon, type IconName } from '@/shared/ui';
import { platformPaths } from '../platformPaths';

import { PendingApprovalsPanel } from '../components/PendingApprovalsPanel';
import { PlatformOverviewPanel } from '../components/PlatformOverviewPanel';

interface WorkspaceGroup {
  title: string;
  description: string;
  icon: IconName;
  items: { to: string; title: string; description: string }[];
}

const WORKSPACES: WorkspaceGroup[] = [
  {
    title: 'Vận hành',
    description: 'Theo dõi các tổ chức và hỗ trợ công việc hằng ngày.',
    icon: 'association',
    items: [
      {
        to: platformPaths.tenants,
        title: 'Hiệp hội',
        description: 'Thông tin, trạng thái và kỳ đăng ký.',
      },
      { to: '/admin/companies', title: 'Doanh nghiệp', description: 'Xem hồ sơ và xử lý đăng ký.' },
      {
        to: platformPaths.support,
        title: 'Yêu cầu hỗ trợ',
        description: 'Tiếp nhận và phản hồi cho hiệp hội.',
      },
    ],
  },
  {
    title: 'Gói & tài chính',
    description: 'Quản lý quyền lợi, biểu phí và các khoản thanh toán.',
    icon: 'payments',
    items: [
      {
        to: platformPaths.plans,
        title: 'Gói nền tảng',
        description: 'Giá, chu kỳ, tính năng và hạn mức.',
      },
      {
        to: '/admin/finance/invoices',
        title: 'Hóa đơn & thanh toán',
        description: 'Tra cứu hóa đơn và tình trạng thu tiền.',
      },
      {
        to: '/admin/finance/payment-channels',
        title: 'Kênh thanh toán',
        description: 'Thiết lập tài khoản nhận tiền.',
      },
    ],
  },
  {
    title: 'Quản trị & thiết lập',
    description: 'Duy trì tài khoản và cấu hình dùng chung của nền tảng.',
    icon: 'shield',
    items: [
      {
        to: '/admin/accounts',
        title: 'Tài khoản',
        description: 'Danh tính và trạng thái người dùng.',
      },
      {
        to: '/admin/access/roles',
        title: 'Vai trò & quyền',
        description: 'Tra cứu các vai trò và quyền hệ thống.',
      },
      {
        to: '/admin/industries',
        title: 'Danh mục hệ thống',
        description: 'Ngành nghề, giấy tờ và đơn vị tính.',
      },
      {
        to: '/admin/notifications/email',
        title: 'Email & thông báo',
        description: 'SMTP, mẫu email và cấu hình gửi tin.',
      },
      {
        to: '/admin/ai/providers',
        title: 'Quản trị AI',
        description: 'Nhà cung cấp và mô hình sử dụng.',
      },
    ],
  },
  {
    title: 'Giám sát',
    description: 'Xem báo cáo và tra cứu những thay đổi đã diễn ra.',
    icon: 'compass',
    items: [
      {
        to: '/admin/system-health',
        title: 'Sức khỏe hệ thống',
        description: 'Thời gian chạy, độ trễ và tỷ lệ lỗi theo dịch vụ.',
      },
      {
        to: '/admin/insights/audit',
        title: 'Nhật ký hoạt động',
        description: 'Tìm hoạt động theo người dùng và thời gian.',
      },
      {
        to: '/admin/ai/statistics',
        title: 'Thống kê sử dụng AI',
        description: 'Theo dõi mức sử dụng các mô hình.',
      },
    ],
  },
];

// Existing directory destinations, presented as four frequently used shortcuts.
const QUICK_ACCESS: Record<string, IconName> = {
  [platformPaths.support]: 'help',
  '/admin/accounts': 'members',
  '/admin/insights/audit': 'compass',
  '/admin/ai/providers': 'ai',
};

export function AdminHomePage() {
  return (
    <div className="sa-dashboard pb-6">
      <header className="sa-dashboard-header">
        <div>
          <h1 className="text-h1 font-semibold tracking-tight text-fg">Tổng quan nền tảng</h1>
          <p className="sa-dashboard-description">Theo dõi vận hành và truy cập nhanh chức năng.</p>
        </div>
      </header>

      <PendingApprovalsPanel />

      <section aria-labelledby="quick-access-heading" className="sa-dashboard-quick-access">
        <h2 id="quick-access-heading">Truy cập nhanh</h2>
        <div className="sa-dashboard-quick-grid">
          <Link to={platformPaths.tenants} className="sa-dashboard-quick-card">
            <span className="sa-dashboard-quick-icon">
              <Icon name="association" className="h-5 w-5" />
            </span>
            <div>
              <h3>Quản lý hiệp hội</h3>
              <p title="Thông tin, trạng thái và kỳ đăng ký.">
                Thông tin, trạng thái và kỳ đăng ký.
              </p>
            </div>
            <span className="sa-dashboard-open">
              Mở <Icon name="arrowRight" className="h-4 w-4" />
            </span>
          </Link>
          <Link to="/admin/companies" className="sa-dashboard-quick-card">
            <span className="sa-dashboard-quick-icon">
              <Icon name="business" className="h-5 w-5" />
            </span>
            <div>
              <h3>Xem doanh nghiệp</h3>
              <p title="Xem hồ sơ và xử lý đăng ký.">Xem hồ sơ và xử lý đăng ký.</p>
            </div>
            <span className="sa-dashboard-open">
              Mở <Icon name="arrowRight" className="h-4 w-4" />
            </span>
          </Link>
          {WORKSPACES.flatMap((group) => group.items)
            .filter((item) => QUICK_ACCESS[item.to])
            .map((item) => (
              <Link key={item.to} to={item.to} className="sa-dashboard-quick-card">
                <span className="sa-dashboard-quick-icon">
                  <Icon name={QUICK_ACCESS[item.to] ?? 'arrowRight'} className="h-5 w-5" />
                </span>
                <div>
                  <h3>{item.title}</h3>
                  <p title={item.description}>{item.description}</p>
                </div>
                <span className="sa-dashboard-open">
                  Mở <Icon name="arrowRight" className="h-4 w-4" />
                </span>
              </Link>
            ))}
        </div>
      </section>

      <section aria-labelledby="overview-heading" className="sa-dashboard-overview-section">
        <details className="sa-dashboard-directory">
          <summary className="sa-dashboard-directory-toggle">
            <div>
              <h2 id="overview-heading" className="text-title font-semibold text-fg">
                Tình hình hiệp hội
              </h2>
              <p className="mt-1 text-body text-fg-secondary">
                Toàn nền tảng · dữ liệu từ lần tải gần nhất.
              </p>
            </div>
            <Icon name="chevron" className="h-4 w-4" />
          </summary>

          <PlatformOverviewPanel />
        </details>
      </section>
    </div>
  );
}
