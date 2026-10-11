import { Link, useLocation } from 'react-router';
import { Icon } from '@/shared/ui';

export function AiAdminNav() {
  const location = useLocation();
  const path = location.pathname;

  const tabs = [
    {
      to: '/admin/ai/providers',
      label: 'Nhà cung cấp (Provider)',
      icon: 'platform' as const,
      active: path.startsWith('/admin/ai/providers'),
    },
    {
      to: '/admin/ai/statistics',
      label: 'Thống kê & Token',
      icon: 'compass' as const,
      active: path.startsWith('/admin/ai/statistics') || path.startsWith('/admin/ai/tenants'),
    },
  ];

  return (
    <div className="border-b border-border bg-surface/50">
      <nav className="flex space-x-1 p-1">
        {tabs.map((tab) => (
          <Link
            key={tab.to}
            to={tab.to}
            className={`flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-all ${
              tab.active
                ? 'bg-primary text-white shadow-xs'
                : 'text-fg-secondary hover:bg-subtle hover:text-fg'
            }`}
          >
            <Icon name={tab.icon} className="h-4 w-4" />
            <span>{tab.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
