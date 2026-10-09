import { useState } from 'react';
import { Link } from 'react-router';
import { usePlatformAuthority } from '@/features/accessControl/hooks/authorityContext';
import { buttonClassName, PageHeader, Panel, SelectField, StatusPanel } from '@/shared/ui';
import { AuditView } from '../components/AuditView';
import { PeriodControls, ReportExportPanel } from '../components/InsightsUi';
import { INSIGHTS_PERMISSIONS, type InsightsScope, type ReportCode } from '../model/contracts';
import { REPORT_LABELS } from '../model/insightsModel';
import { adminInsightsPaths } from '../insightsPaths';
import { usePeriod } from '../model/usePeriod';
import { ReportBlock } from './ReportPages';

const ADMIN_SCOPE: InsightsScope = { type: 'admin' };

/** Admin routes read only platform-level (null-tenant) data; ENGAGEMENT needs a tenant. */
const ADMIN_REPORTS: readonly ReportCode[] = [
  'PLATFORM',
  'MEMBERSHIP',
  'EVENT_AND_COMMUNICATION',
  'TRADE_PROMOTION',
  'PAYMENT',
];

function usePermissions() {
  const authority = usePlatformAuthority();
  const permissions = authority?.scopeType === 'PLATFORM' ? authority.permissions : [];
  return (code: string) => permissions.includes(code);
}

function PlatformGap() {
  return (
    <div className="rounded-md border border-dashed border-border-strong bg-subtle p-4 text-body text-fg-secondary">
      <p className="font-semibold text-fg">PLATFORM AGGREGATION CONTRACT GAP</p>
      <p className="mt-1">
        Báo cáo quản trị nền tảng chỉ đọc số liệu cấp nền tảng (không thuộc hiệp hội nào). Hệ thống
        chưa có báo cáo tổng hợp số liệu riêng của mọi hiệp hội, nên trang này không cộng gộp dữ
        liệu từng hiệp hội trên trình duyệt. Mức độ gắn kết chỉ xem được trong phạm vi một hiệp hội.
      </p>
    </div>
  );
}

/** `/admin/insights`: SUPER_ADMIN platform reports (live PLATFORM authority from GovernanceLayout). */
export function AdminInsightsPage() {
  const allows = usePermissions();
  const { range, period, apply } = usePeriod();
  const [code, setCode] = useState<ReportCode>('PLATFORM');
  const readPermission =
    code === 'PAYMENT' ? INSIGHTS_PERMISSIONS.financial : INSIGHTS_PERMISSIONS.report;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Báo cáo nền tảng"
        description="Số liệu cấp nền tảng: hiệp hội đang hoạt động, gói đăng ký và các chỉ số không thuộc riêng hiệp hội nào."
        breadcrumbs={[{ label: 'Báo cáo nền tảng' }]}
        actions={
          allows(INSIGHTS_PERMISSIONS.audit) ? (
            <Link className={buttonClassName('outline')} to={adminInsightsPaths.audit}>
              Nhật ký kiểm toán nền tảng
            </Link>
          ) : undefined
        }
      />
      <PlatformGap />
      <Panel>
        <div className="flex flex-col gap-4">
          <div className="max-w-sm">
            <SelectField
              label="Báo cáo"
              value={code}
              options={ADMIN_REPORTS.map((value) => ({ value, label: REPORT_LABELS[value] }))}
              onChange={(event) => setCode(event.target.value as ReportCode)}
            />
          </div>
          <PeriodControls from={range.from} to={range.to} onApply={apply} />
        </div>
      </Panel>
      {allows(readPermission) ? (
        <Panel title={REPORT_LABELS[code]}>
          <ReportBlock tenantId={null} code={code} period={period} />
        </Panel>
      ) : (
        <StatusPanel
          icon="lock"
          eyebrow="403"
          title="Tài khoản chưa được cấp quyền xem báo cáo này."
          description={`Cần quyền ${readPermission} ở phạm vi nền tảng.`}
        />
      )}
      {allows(INSIGHTS_PERMISSIONS.export) && allows(readPermission) ? (
        <Panel title="Xuất báo cáo">
          <ReportExportPanel key={code} scope={ADMIN_SCOPE} reportCode={code} period={period} />
        </Panel>
      ) : null}
    </div>
  );
}

/** `/admin/insights/audit`: platform-level (null-tenant) audit evidence. */
export function AdminAuditPage() {
  const allows = usePermissions();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Nhật ký kiểm toán nền tảng"
        description="Sự kiện cấp nền tảng. Nhật ký của một hiệp hội cụ thể chỉ xem được trong phạm vi hiệp hội đó."
        breadcrumbs={[
          { label: 'Báo cáo nền tảng', to: adminInsightsPaths.home },
          { label: 'Nhật ký kiểm toán' },
        ]}
      />
      {allows(INSIGHTS_PERMISSIONS.audit) ? (
        <AuditView scope={ADMIN_SCOPE} canExport={allows(INSIGHTS_PERMISSIONS.export)} />
      ) : (
        <StatusPanel
          icon="lock"
          eyebrow="403"
          title="Tài khoản chưa được cấp quyền xem nhật ký kiểm toán."
          description="Cần quyền INSIGHTS_AUDIT_READ ở phạm vi nền tảng."
        />
      )}
    </div>
  );
}
