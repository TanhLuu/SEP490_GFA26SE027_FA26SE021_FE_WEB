import { useState } from 'react';
import { Link } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Icon, type IconName } from '@/shared/ui';
import { platformApi } from '../api/platformApi';
import { platformPaths } from '../platformPaths';

const loadProvisioning = (signal: AbortSignal) =>
  platformApi.adminTenants({ page: 1, pageSize: 1, status: 'PROVISIONING' }, signal);

interface ShortcutItem {
  to: string;
  icon: IconName;
  title: string;
  description: string;
  badge?: string;
  count?: number;
  countLabel?: string;
}

interface SectionGroup {
  title: string;
  description: string;
  items: ShortcutItem[];
}

export function AdminHomePage() {
  const provisioning = useAsyncResource(loadProvisioning);

  const groups: SectionGroup[] = [
    {
      title: 'Quản lý Hiệp hội & Khách hàng',
      description: 'Khởi tạo hiệp hội, tiếp nhận yêu cầu hỗ trợ và xét duyệt hồ sơ doanh nghiệp',
      items: [
        {
          to: platformPaths.tenants,
          icon: 'association',
          title: 'Hiệp hội',
          description: 'Tạo hiệp hội, theo dõi chu kỳ gói và trạng thái hoạt động.',
          count: provisioning.data?.totalCount,
          countLabel: 'đang khởi tạo',
        },
        {
          to: platformPaths.support,
          icon: 'help',
          title: 'Yêu cầu hỗ trợ',
          description: 'Tiếp nhận và giải quyết phản hồi từ các hiệp hội thành viên.',
        },
        {
          to: '/admin/companies',
          icon: 'business',
          title: 'Doanh nghiệp',
          description: 'Xét duyệt hồ sơ đăng ký và quản lý danh sách doanh nghiệp.',
        },
      ],
    },
    {
      title: 'Gói dịch vụ & Quyền lợi',
      description: 'Thiết lập biểu phí nền tảng và danh mục quyền lợi cho toàn hệ thống',
      items: [
        {
          to: platformPaths.plans,
          icon: 'payments',
          title: 'Gói nền tảng',
          description: 'Cấu hình giá, chu kỳ, tính năng và hạn mức gói cho Hiệp hội.',
        },
        {
          to: '/admin/membership-benefits',
          icon: 'shield',
          title: 'Quyền lợi gói hội viên',
          description: 'Định nghĩa các quyền lợi hệ thống có thể giới hạn theo gói hội viên.',
        },
        {
          to: '/admin/industries',
          icon: 'platform',
          title: 'Danh mục ngành nghề',
          description: 'Quản lý mã ngành và cấu trúc phân cấp ngành nghề chuẩn hóa.',
        },
      ],
    },
    {
      title: 'Tài khoản & Phân quyền',
      description: 'Quản lý danh tính người dùng và kiểm soát phân quyền cấp nền tảng',
      items: [
        {
          to: '/admin/accounts',
          icon: 'user',
          title: 'Tài khoản người dùng',
          description: 'Quản trị trạng thái tài khoản, xác minh email và bảo mật MFA.',
        },
        {
          to: '/admin/access/roles',
          icon: 'shield',
          title: 'Vai trò & Quyền hạn',
          description: 'Xem các vai trò hệ thống và nhóm quyền hạn được thiết lập.',
        },
        {
          to: '/admin/finance/invoices',
          icon: 'payments',
          title: 'Hóa đơn & Thanh toán',
          description: 'Theo dõi hóa đơn phí nền tảng và quản lý kênh thanh toán PayOS.',
        },
      ],
    },
    {
      title: 'Hạ tầng, AI & Giám sát',
      description: 'Cấu hình kênh truyền tin, mô hình trí tuệ nhân tạo và giám sát hoạt động',
      items: [
        {
          to: '/admin/notifications/firebase',
          icon: 'mail',
          title: 'Cấu hình thông báo',
          description: 'Cấu hình Firebase FCM, máy chủ SMTP email và mẫu thông báo.',
        },
        {
          to: '/admin/ai/providers',
          icon: 'platform',
          title: 'Quản trị AI & Models',
          description: 'Kết nối nhà cung cấp AI, mô hình ngôn ngữ và theo dõi sử dụng.',
        },
        {
          to: '/admin/insights',
          icon: 'compass',
          title: 'Thống kê & Nhật ký',
          description: 'Báo cáo số liệu toàn sàn và tra cứu nhật ký kiểm toán hệ thống.',
        },
      ],
    },
  ];

  const [activeCategory, setActiveCategory] = useState<number | 'all'>('all');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<number, boolean>>({});

  const toggleGroup = (idx: number) => {
    setCollapsedGroups((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const visibleGroups = activeCategory === 'all' 
    ? groups 
    : groups.filter((_, idx) => idx === activeCategory);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 pb-12">
      {/* Hero Welcome Banner - Clean, Light Modern SaaS */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-xs">
        {/* Ambient subtle glow background */}
        <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-blue-50/70 blur-3xl pointer-events-none" />
        <div className="absolute right-1/4 -bottom-16 h-48 w-48 rounded-full bg-sky-50/60 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50/80 px-3 py-1 text-xs font-semibold text-blue-700">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Trung tâm Điều hành Nền tảng · Super Admin Cockpit
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-slate-900">
              Bảng điều khiển Quản trị Toàn sàn
            </h1>
            <p className="text-sm sm:text-base text-slate-500 leading-relaxed">
              Giám sát sức khỏe hạ tầng, khởi tạo hiệp hội, phê duyệt hồ sơ doanh nghiệp và kiểm soát luồng tài chính tập trung.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to={platformPaths.tenants}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <Icon name="association" className="h-4 w-4" />
              <span>Quản lý Hiệp hội</span>
            </Link>
            <Link
              to="/admin/companies"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <Icon name="business" className="h-4 w-4 text-slate-500" />
              <span>Duyệt Doanh nghiệp</span>
            </Link>
            <Link
              to="/admin/insights"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-600 shadow-xs transition hover:bg-slate-50 hover:text-slate-900"
            >
              <Icon name="compass" className="h-4 w-4 text-slate-400" />
              <span>Thống kê</span>
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Stats Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-xs transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Hiệp hội</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Icon name="association" className="h-4.5 w-4.5" />
            </span>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-bold text-slate-900">
              {provisioning.data ? `${provisioning.data.totalCount} Tổ chức` : 'Đang tải...'}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {provisioning.data?.totalCount ? 'Đang hoạt động và khởi tạo' : 'Hệ thống quản lý hiệp hội'}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-xs transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Doanh nghiệp</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Icon name="business" className="h-4.5 w-4.5" />
            </span>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-bold text-slate-900">Doanh nghiệp B2B</div>
            <p className="mt-1 text-xs text-slate-500">Xét duyệt hồ sơ & hồ sơ thuế</p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-xs transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Cổng PayOS</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Icon name="payments" className="h-4.5 w-4.5" />
            </span>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-bold text-emerald-600">Sẵn sàng</div>
            <p className="mt-1 text-xs text-slate-500">Webhook & kênh thanh toán số</p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-xs transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Hạ tầng dịch vụ</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
              <Icon name="platform" className="h-4.5 w-4.5" />
            </span>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-bold text-slate-900">10 / 10 Online</div>
            <p className="mt-1 text-xs text-emerald-600 font-medium">Hoạt động ổn định 99.9%</p>
          </div>
        </div>
      </div>

      {/* Category Filter Pills Bar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200/80 pb-3">
        <span className="text-xs font-semibold uppercase text-slate-500 mr-1">Danh mục:</span>
        <button
          type="button"
          onClick={() => setActiveCategory('all')}
          className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition shadow-xs ${
            activeCategory === 'all'
              ? 'bg-blue-600 text-white'
              : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          Tất cả (12)
        </button>
        {groups.map((group, idx) => {
          const originalIdx = idx;
          const isActive = activeCategory === originalIdx;
          return (
            <button
              key={group.title}
              type="button"
              onClick={() => setActiveCategory(isActive ? 'all' : originalIdx)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition shadow-xs ${
                isActive
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              {group.title} ({group.items.length})
            </button>
          );
        })}
      </div>

      {/* Grouped Section Grids */}
      <div className="space-y-6">
        {visibleGroups.map((group) => {
          const originalIdx = groups.findIndex((g) => g.title === group.title);
          const isCollapsed = Boolean(collapsedGroups[originalIdx]);

          const groupBadgeStyles = [
            'border-blue-100 bg-blue-50 text-blue-700',
            'border-indigo-100 bg-indigo-50 text-indigo-700',
            'border-purple-100 bg-purple-50 text-purple-700',
            'border-sky-100 bg-sky-50 text-sky-700',
          ][originalIdx % 4];

          const groupIconStyles = [
            'bg-blue-50 text-blue-600 group-hover:bg-blue-100/80 group-hover:text-blue-700',
            'bg-indigo-50 text-indigo-600 group-hover:bg-indigo-100/80 group-hover:text-indigo-700',
            'bg-purple-50 text-purple-600 group-hover:bg-purple-100/80 group-hover:text-purple-700',
            'bg-sky-50 text-sky-600 group-hover:bg-sky-100/80 group-hover:text-sky-700',
          ][originalIdx % 4];

          return (
            <div key={group.title} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className={`inline-flex rounded-lg border px-2.5 py-0.5 text-xs font-bold ${groupBadgeStyles}`}>
                    Mục 0{originalIdx + 1}
                  </span>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900">{group.title}</h2>
                  <span className="text-xs text-slate-500 hidden sm:inline">· {group.description}</span>
                </div>
                <button
                  type="button"
                  onClick={() => toggleGroup(originalIdx)}
                  className="self-start sm:self-auto inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-blue-600 cursor-pointer select-none"
                >
                  <span>{isCollapsed ? 'Mở rộng' : 'Thu gọn'}</span>
                  <span className="text-[10px]">{isCollapsed ? '▼' : '▲'}</span>
                </button>
              </div>

              {!isCollapsed && (
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {group.items.map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      className="group relative flex flex-col justify-between rounded-xl border border-slate-200/60 bg-slate-50/40 p-4 shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:border-blue-200 hover:bg-white hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span
                            className={`inline-flex h-10 w-10 items-center justify-center rounded-xl transition-all duration-200 shadow-xs ${groupIconStyles}`}
                          >
                            <Icon name={item.icon} className="h-5 w-5" />
                          </span>
                          <span className="flex h-7 w-7 items-center justify-center rounded-full text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-blue-600 group-hover:bg-blue-50">
                            <Icon name="arrowRight" className="h-3.5 w-3.5" />
                          </span>
                        </div>
                        <div>
                          <h3 className="font-semibold text-slate-900 group-hover:text-blue-600 transition-colors text-sm sm:text-base">
                            {item.title}
                          </h3>
                          <p className="mt-1 text-xs leading-relaxed text-slate-500 line-clamp-2">
                            {item.description}
                          </p>
                        </div>
                      </div>

                      {item.count !== undefined ? (
                        <div className="mt-3 pt-2.5 border-t border-slate-200/50">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                            <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
                            {item.count} {item.countLabel}
                          </span>
                        </div>
                      ) : null}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
