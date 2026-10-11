import { useCallback } from 'react';
import { Link, useParams } from 'react-router';
import { useCommunityAuthority } from '@/features/community/model/scopeContext';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  Button,
  buttonClassName,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Panel,
  StatusPanel,
} from '@/shared/ui';
import { insightsApi } from '../api/insightsApi';
import {
  AvailabilityNote,
  PeriodControls,
  ReportExportPanel,
  ReportTable,
} from '../components/InsightsUi';
import { INSIGHTS_PERMISSIONS, type InsightsScope, type ReportCode } from '../model/contracts';
import { insightsErrorMessage, REPORT_LABELS } from '../model/insightsModel';
import { insightsPaths } from '../insightsPaths';
import { usePeriod } from '../model/usePeriod';

const TENANT_REPORTS: readonly ReportCode[] = [
  'MEMBERSHIP',
  'EVENT_AND_COMMUNICATION',
  'TRADE_PROMOTION',
  'PAYMENT',
  'ENGAGEMENT',
];

/** One report for one scope and period; loads independently so a forbidden family does not block others. */
export function ReportBlock({
  tenantId,
  code,
  period,
  compact,
}: {
  /** The IAM-resolved tenant, or null for the SUPER_ADMIN reporting scope. */
  tenantId: string | null;
  code: ReportCode;
  period: { start: string; end: string };
  compact?: boolean;
}) {
  const { start, end } = period;
  const loader = useCallback(
    (signal: AbortSignal) =>
      insightsApi.report(
        tenantId ? { type: 'tenant', tenantId } : { type: 'admin' },
        code,
        { start, end },
        signal,
      ),
    [tenantId, code, start, end],
  );
  const report = useAsyncResource(loader);
  if (report.status === 'error' && !report.data) {
    return (
      <ErrorBlock
        error={report.error}
        message={insightsErrorMessage(report.error)}
        onRetry={report.reload}
      />
    );
  }
  if (!report.data) return <LoadingBlock label="Đang tải báo cáo…" />;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-end">
        <Button
          type="button"
          variant="outline"
          disabled={report.status === 'loading'}
          onClick={report.reload}
        >
          {report.status === 'loading' ? 'Đang tải số liệu…' : 'Tải lại số liệu'}
        </Button>
      </div>
      {report.status === 'error' ? (
        <Alert tone="danger">{insightsErrorMessage(report.error)}</Alert>
      ) : null}
      <AvailabilityNote report={report.data} />
      <ReportTable report={report.data} compact={compact} />
    </div>
  );
}

/** `/association/insights`: dashboard composed of the report families this account may read. */
export function InsightsDashboardPage() {
  const { tenantId, allows } = useCommunityAuthority();
  const { range, period, apply } = usePeriod();
  const families: ReportCode[] = allows(INSIGHTS_PERMISSIONS.report)
    ? ['MEMBERSHIP', 'EVENT_AND_COMMUNICATION', 'TRADE_PROMOTION']
    : [];
  if (allows(INSIGHTS_PERMISSIONS.financial)) families.push('PAYMENT');
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Báo cáo & phân tích"
        description="Số liệu do hệ thống ghi nhận cho hiệp hội; kỳ trước là khoảng thời gian liền trước có cùng độ dài."
        breadcrumbs={[{ label: 'Báo cáo' }]}
        actions={
          <div className="flex flex-wrap gap-2">
            {allows(INSIGHTS_PERMISSIONS.report) ? (
              <Link className={buttonClassName('outline')} to={insightsPaths.engagement}>
                Mức độ gắn kết
              </Link>
            ) : null}
            {allows(INSIGHTS_PERMISSIONS.audit) ? (
              <Link className={buttonClassName('outline')} to={insightsPaths.audit}>
                Nhật ký kiểm toán
              </Link>
            ) : null}
          </div>
        }
      />
      <Panel>
        <PeriodControls from={range.from} to={range.to} onApply={apply} />
      </Panel>
      {families.length === 0 ? (
        <StatusPanel
          icon="lock"
          eyebrow="403"
          title="Tài khoản chưa được cấp quyền xem báo cáo."
          description="Quyền báo cáo (INSIGHTS_REPORT_READ / INSIGHTS_FINANCIAL_READ) do quản trị hiệp hội cấp qua vai trò."
        />
      ) : (
        families.map((code) => (
          <Panel
            key={code}
            title={REPORT_LABELS[code]}
            actions={
              <Link className="text-primary underline" to={insightsPaths.report(code)}>
                Chi tiết & xuất
              </Link>
            }
          >
            <ReportBlock tenantId={tenantId} code={code} period={period} compact />
          </Panel>
        ))
      )}
    </div>
  );
}

/** `/association/insights/reports/:code`: one report with period comparison and export. */
export function InsightsReportPage() {
  const { code = '' } = useParams();
  const { tenantId, allows } = useCommunityAuthority();
  const { range, period, apply } = usePeriod();
  const reportCode = TENANT_REPORTS.find((item) => item === code);
  if (!reportCode) {
    return <StatusPanel icon="compass" eyebrow="404" title="Không có loại báo cáo này." />;
  }
  const readPermission =
    reportCode === 'PAYMENT' ? INSIGHTS_PERMISSIONS.financial : INSIGHTS_PERMISSIONS.report;
  if (!allows(readPermission)) {
    return (
      <StatusPanel
        icon="lock"
        eyebrow="403"
        title="Bạn chưa được cấp quyền xem báo cáo này."
        description={`Cần quyền ${readPermission}.`}
      />
    );
  }
  const scope: InsightsScope = { type: 'tenant', tenantId };
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={REPORT_LABELS[reportCode]}
        breadcrumbs={[
          { label: 'Báo cáo', to: insightsPaths.dashboard },
          { label: REPORT_LABELS[reportCode] },
        ]}
      />
      <Panel>
        <PeriodControls from={range.from} to={range.to} onApply={apply} />
      </Panel>
      {reportCode === 'PAYMENT' ? (
        <Alert tone="info">
          Tổng thu là các khoản thanh toán thành công, chưa trừ hoàn tiền và điều chỉnh; không phải
          doanh thu thuần.
        </Alert>
      ) : null}
      {reportCode === 'ENGAGEMENT' ? (
        <Alert tone="info">
          Điểm gắn kết là kết quả tính gần nhất của từng doanh nghiệp trong kỳ, không cộng dồn và
          không có kỳ trước để so sánh.
        </Alert>
      ) : null}
      <Panel title="Số liệu">
        <ReportBlock tenantId={tenantId} code={reportCode} period={period} />
      </Panel>
      {allows(INSIGHTS_PERMISSIONS.export) ? (
        <Panel
          title="Xuất báo cáo"
          description="Tệp được tạo nền; theo dõi trạng thái và tải về khi sẵn sàng."
        >
          <ReportExportPanel scope={scope} reportCode={reportCode} period={period} />
        </Panel>
      ) : null}
    </div>
  );
}
