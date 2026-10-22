import { useState } from 'react';
import { Link } from 'react-router';
import { Button, Icon, buttonClassName, type IconName } from '@/shared/ui';
import { platformPaths } from '../platformPaths';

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
      {
        to: '/admin/finance/transactions',
        title: 'Nhật ký giao dịch',
        description: 'Tra cứu giao dịch của toàn hệ thống.',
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
  const [activeCategory, setActiveCategory] = useState<number | 'all'>('all');
  const visibleGroups =
    activeCategory === 'all'
      ? WORKSPACES
      : WORKSPACES.filter((_, index) => index === activeCategory);

  return (
    <div className="flex flex-col gap-7 pb-6">
      <header className="sa-welcome grid gap-6 overflow-hidden rounded-2xl border border-border bg-surface p-6 shadow-card md:p-8 lg:grid-cols-[1fr_auto] lg:items-center">
        <div>
          <p className="mb-3 flex items-center gap-2 text-caption font-semibold uppercase tracking-widest text-primary">
            <span className="h-1.5 w-5 rounded-pill bg-primary" aria-hidden="true" />
            Không gian quản trị
          </p>
          <h1 className="text-h1 font-semibold tracking-tight text-fg">Tổng quan nền tảng</h1>
          <p className="mt-3 max-w-2xl text-body-lg leading-relaxed text-fg-secondary">
            Chào mừng bạn trở lại. Quản lý hiệp hội, theo dõi thanh toán và tìm nhanh công việc cần
            thực hiện.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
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

      <PlatformOverviewPanel />

      <section aria-labelledby="workspace-heading" className="space-y-5">
        <div className="flex flex-col gap-4">
          <div>
            <h2 id="workspace-heading" className="text-title font-semibold text-fg">
              Bạn muốn làm gì?
            </h2>
            <p className="mt-1 text-body text-fg-secondary">
              Chọn nhóm công việc để đi đến đúng chức năng.
            </p>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Nhóm công việc">
            <Button
              variant={activeCategory === 'all' ? 'primary' : 'outline'}
              aria-pressed={activeCategory === 'all'}
              onClick={() => setActiveCategory('all')}
            >
              Tất cả
            </Button>
            {WORKSPACES.map((group, index) => (
              <Button
                key={group.title}
                variant={activeCategory === index ? 'primary' : 'outline'}
                aria-pressed={activeCategory === index}
                onClick={() => setActiveCategory(index)}
              >
                {group.title}
              </Button>
            ))}
          </div>
        </div>

        <div className="grid items-start gap-5 lg:grid-cols-2">
          {visibleGroups.map((group) => (
            <section
              key={group.title}
              className="overflow-hidden rounded-xl border border-border bg-surface shadow-card"
            >
              <div className="flex items-start gap-3 border-b border-border p-5">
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
                      <p className="mt-1 text-body text-fg-muted">{item.description}</p>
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
