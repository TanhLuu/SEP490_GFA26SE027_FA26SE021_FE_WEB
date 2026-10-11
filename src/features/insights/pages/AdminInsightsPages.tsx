import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { usePlatformAuthority } from '@/features/accessControl/hooks/authorityContext';
import { buttonClassName, PageHeader, Panel, SelectField, StatusPanel } from '@/shared/ui';
import { AuditView } from '../components/AuditView';
import { PeriodControls, ReportExportPanel } from '../components/InsightsUi';
import { INSIGHTS_PERMISSIONS, type InsightsScope, type ReportCode } from '../model/contracts';
import { REPORT_LABELS } from '../model/insightsModel';
import { adminInsightsPaths } from '../insightsPaths';
import { usePeriod } from '../model/usePeriod';
import { AdminReportDashboard } from '../components/AdminReportDashboard';

const ADMIN_SCOPE: InsightsScope = { type: 'admin' };

/** PLATFORM uses source platform totals; other families aggregate synchronized tenant snapshots. */
const ADMIN_REPORTS: readonly ReportCode[] = [
  'PLATFORM',
  'MEMBERSHIP',
  'EVENT_AND_COMMUNICATION',
  'TRADE_PROMOTION',
];

function usePermissions() {
  const authority = usePlatformAuthority();
  const permissions = authority?.scopeType === 'PLATFORM' ? authority.permissions : [];
  return (code: string) => permissions.includes(code);
}

/** `/admin/insights`: SUPER_ADMIN platform reports (live PLATFORM authority from GovernanceLayout). */
export function AdminInsightsPage() {
  const allows = usePermissions();
  const { range, period, apply } = usePeriod();
  const [code, setCode] = useState<ReportCode>('PLATFORM');
  const [exportState, setExportState] = useState<{
    key: string;
    state: 'loading' | 'empty' | 'error' | 'ready';
  } | null>(null);
  const updateExportState = useCallback(
    (key: string, state: 'loading' | 'empty' | 'error' | 'ready') => {
      setExportState({ key, state });
    },
    [],
  );
  const reportKey = `${code}:${period.start}:${period.end}`;
  const currentExportState = exportState?.key === reportKey ? exportState.state : 'loading';

  const readPermission = INSIGHTS_PERMISSIONS.report;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Thống kê nền tảng"
        description="Tổng quan hiệp hội và hoạt động trên BizConnect."
        breadcrumbs={[{ label: 'Thống kê nền tảng' }]}
        actions={
          allows(INSIGHTS_PERMISSIONS.audit) ? (
            <Link className={buttonClassName('outline')} to={adminInsightsPaths.audit}>
              Nhật ký hoạt động
            </Link>
          ) : undefined
        }
      />
      <Panel title="Xem báo cáo">
        <div className="flex flex-col gap-4">
          <div className="max-w-sm">
            <SelectField
              label="Nội dung báo cáo"
              value={code}
              options={ADMIN_REPORTS.map((value) => ({
                value,
                label: value === 'PLATFORM' ? 'Tổng quan nền tảng' : REPORT_LABELS[value],
              }))}
              onChange={(event) => setCode(event.target.value as ReportCode)}
            />
          </div>
          <PeriodControls from={range.from} to={range.to} onApply={apply} compact />
        </div>
      </Panel>
      {allows(readPermission) ? (
        <AdminReportDashboard
          key={reportKey}
          code={code}
          period={period}
          onExportState={updateExportState}
        />
      ) : (
        <StatusPanel
          icon="lock"
          eyebrow="403"
          title="Tài khoản chưa được cấp quyền xem báo cáo này."
          description="Liên hệ người quản lý để được cấp quyền xem báo cáo nền tảng."
        />
      )}
      {allows(INSIGHTS_PERMISSIONS.export) && allows(readPermission) ? (
        <Panel title="Tải báo cáo" description="Xuất số liệu của báo cáo và khoảng ngày đã chọn.">
          <ReportExportPanel
            key={code}
            scope={ADMIN_SCOPE}
            reportCode={code}
            period={period}
            label="Xuất báo cáo"
            disabled={currentExportState !== 'ready'}
            note={
              currentExportState === 'empty'
                ? 'Chưa có số liệu để xuất. Chọn khoảng ngày khác hoặc tải lại.'
                : currentExportState === 'error'
                  ? 'Chưa tải được số liệu. Tải lại trước khi xuất.'
                  : undefined
            }
          />
        </Panel>
      ) : null}
    </div>
  );
}

/** SUPER_ADMIN oversight includes platform and tenant evidence; tenant users remain scoped. */
export function AdminAuditPage() {
  const allows = usePermissions();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Nhật ký hoạt động"
        description="Theo dõi người thực hiện, thời điểm và kết quả hoạt động."
        breadcrumbs={[
          { label: 'Thống kê nền tảng', to: adminInsightsPaths.home },
          { label: 'Nhật ký hoạt động' },
        ]}
      />
      {allows(INSIGHTS_PERMISSIONS.audit) ? (
        <AuditView scope={ADMIN_SCOPE} canExport={allows(INSIGHTS_PERMISSIONS.export)} />
      ) : (
        <StatusPanel
          icon="lock"
          eyebrow="403"
          title="Tài khoản chưa được cấp quyền xem nhật ký hoạt động."
          description="Liên hệ người quản lý để được cấp quyền xem nhật ký nền tảng."
        />
      )}
    </div>
  );
}
