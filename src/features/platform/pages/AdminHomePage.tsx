import { useState } from 'react';
import { Link } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Button,
  ErrorBlock,
  Icon,
  LoadingBlock,
  Panel,
  buttonClassName,
  type IconName,
} from '@/shared/ui';
import { platformApi } from '../api/platformApi';
import { platformErrorMessage } from '../model/platformErrors';
import { platformPaths } from '../platformPaths';

const loadProvisioning = (signal: AbortSignal) =>
  platformApi.adminTenants({ page: 1, pageSize: 1, status: 'PROVISIONING' }, signal);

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
        to: '/admin/membership-benefits',
        title: 'Quyền lợi gói hội viên',
        description: 'Danh mục quyền lợi dùng chung.',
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
        to: '/admin/insights',
        title: 'Thống kê nền tảng',
        description: 'Các báo cáo tổng hợp toàn hệ thống.',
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

export function AdminHomePage() {
  const provisioning = useAsyncResource(loadProvisioning);
  const [activeCategory, setActiveCategory] = useState<number | 'all'>('all');
  const visibleGroups =
    activeCategory === 'all'
      ? WORKSPACES
      : WORKSPACES.filter((_, index) => index === activeCategory);

  return (
    <div className="sa-dashboard">
      <header className="sa-dashboard-header">
        <div>
          <p className="sa-dashboard-eyebrow">
            <Icon name="layout" className="h-4 w-4" />
            Không gian Super Admin
          </p>
          <h1 className="text-h1 font-semibold tracking-tight text-fg">
            Tổng quan <span className="sa-dashboard-title-accent">nền tảng</span>
          </h1>
          <p className="sa-dashboard-description">
            Theo dõi hiệp hội đang khởi tạo và truy cập nhanh các công việc quản trị.
          </p>
        </div>
        <div className="sa-dashboard-header-actions">
          <Link to={platformPaths.tenants} className={buttonClassName('primary')}>
            <Icon name="association" className="h-4 w-4" />
            Quản lý hiệp hội
          </Link>
          <Link to="/admin/companies" className={buttonClassName('outline')}>
            <Icon name="business" className="h-4 w-4" />
            Xem doanh nghiệp
          </Link>
        </div>
      </header>

      <div className="sa-dashboard-top">
        <Panel title="Cần theo dõi" description="Tiến trình khởi tạo hiệp hội trên toàn nền tảng.">
          {provisioning.status === 'error' ? (
            <ErrorBlock
              error={provisioning.error}
              message={platformErrorMessage(provisioning.error)}
              onRetry={provisioning.reload}
            />
          ) : !provisioning.data ? (
            <LoadingBlock rows={1} />
          ) : (
            <div className="sa-dashboard-metric" aria-live="polite">
              <div className="flex items-center gap-4">
                <span className="sa-dashboard-metric-value">
                  {provisioning.data.totalCount}
                  <span>hiệp hội</span>
                </span>
                <div>
                  <p className="text-body font-semibold text-fg">Hiệp hội đang khởi tạo</p>
                  <p className="mt-1 text-body text-fg-secondary">
                    {provisioning.data.totalCount > 0
                      ? 'Mở danh sách hiệp hội để kiểm tra tiến trình khởi tạo.'
                      : 'Không có hiệp hội đang khởi tạo trong lần tải dữ liệu này.'}
                  </p>
                </div>
              </div>
              <Link to={platformPaths.tenants} className={buttonClassName('outline')}>
                Xem danh sách <Icon name="arrowRight" className="h-4 w-4" />
              </Link>
            </div>
          )}
          <div className="sa-dashboard-data-note">
            <Icon name="help" className="h-4 w-4 shrink-0" />
            <p>
              Chỉ tính trạng thái <strong>Đang khởi tạo</strong>, không phải tổng số hiệp hội. Số
              liệu từ lần tải gần nhất; trạng thái này không đồng nghĩa với lỗi.
            </p>
          </div>
        </Panel>
        <Panel title="Truy cập nhanh" description="Đi thẳng đến công việc bạn cần thực hiện.">
          <div className="sa-dashboard-shortcuts">
            <Link to={platformPaths.support} className="sa-dashboard-shortcut">
              <Icon name="help" className="h-4 w-4" />
              <span>Yêu cầu hỗ trợ</span>
              <Icon name="arrowRight" className="h-4 w-4" />
            </Link>
            <Link to="/admin/accounts" className="sa-dashboard-shortcut">
              <Icon name="members" className="h-4 w-4" />
              <span>Quản lý tài khoản</span>
              <Icon name="arrowRight" className="h-4 w-4" />
            </Link>
            <Link to="/admin/insights/audit" className="sa-dashboard-shortcut">
              <Icon name="compass" className="h-4 w-4" />
              <span>Nhật ký hoạt động</span>
              <Icon name="arrowRight" className="h-4 w-4" />
            </Link>
            <Link to="/admin/ai/providers" className="sa-dashboard-shortcut">
              <Icon name="ai" className="h-4 w-4" />
              <span>Cấu hình AI</span>
              <Icon name="arrowRight" className="h-4 w-4" />
            </Link>
          </div>
        </Panel>
      </div>

      <section aria-labelledby="workspace-heading" className="space-y-5">
        <div className="sa-dashboard-directory-heading">
          <div>
            <h2 id="workspace-heading" className="text-title font-semibold text-fg">
              Danh mục quản trị
            </h2>
            <p className="mt-1 text-body text-fg-secondary">
              Chọn nhóm để thu gọn các lối tắt bên dưới. Dữ liệu trong các trang không bị lọc.
            </p>
          </div>
          <div className="sa-dashboard-categories" role="group" aria-label="Nhóm công việc">
            <Button
              variant={activeCategory === 'all' ? 'primary' : 'outline'}
              aria-pressed={activeCategory === 'all'}
              aria-controls="sa-workspace-groups"
              onClick={() => setActiveCategory('all')}
            >
              Tất cả
            </Button>
            {WORKSPACES.map((group, index) => (
              <Button
                key={group.title}
                variant={activeCategory === index ? 'primary' : 'outline'}
                aria-pressed={activeCategory === index}
                aria-controls="sa-workspace-groups"
                onClick={() => setActiveCategory(index)}
              >
                {group.title}
              </Button>
            ))}
          </div>
        </div>

        <div className="sa-dashboard-groups" id="sa-workspace-groups">
          {visibleGroups.map((group) => (
            <section key={group.title} className="sa-dashboard-group">
              <div className="sa-dashboard-group-heading">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-subtle text-primary">
                  <Icon name={group.icon} className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-title font-semibold text-fg">{group.title}</h3>
                  <p className="mt-1 text-body text-fg-secondary">{group.description}</p>
                </div>
              </div>
              <div className="divide-y divide-border px-2 py-2">
                {group.items.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="group flex items-center justify-between gap-4 rounded-lg px-3 py-3 transition-colors hover:bg-primary-subtle/60"
                  >
                    <div className="min-w-0">
                      <p className="text-body font-semibold text-fg transition-colors group-hover:text-primary">
                        {item.title}
                      </p>
                      <p className="mt-1 text-body text-fg-secondary">{item.description}</p>
                    </div>
                    <Icon
                      name="arrowRight"
                      className="h-4 w-4 shrink-0 text-fg-muted transition-transform group-hover:translate-x-1 group-hover:text-primary"
                    />
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      </section>
    </div>
  );
}
