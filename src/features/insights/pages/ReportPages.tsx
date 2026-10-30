import { useCallback } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { useCommunityAuthority } from '@/features/community/model/scopeContext';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  Button,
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
import { usePeriod } from '../model/usePeriod';

const TENANT_REPORTS: readonly ReportCode[] = [
  'MEMBERSHIP',
  'EVENT_AND_COMMUNICATION',
  'TRADE_PROMOTION',
  'PAYMENT',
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

/** `/association/insights/reports/:code`: one report with period comparison and export. */
export function InsightsReportPage() {
  const { code = '' } = useParams();
  const { tenantId, allows } = useCommunityAuthority();
  const [params] = useSearchParams();
  const { range, period, apply } = usePeriod(30, {
    from: params.get('from') ?? '',
    to: params.get('to') ?? '',
  });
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
        breadcrumbs={[{ label: 'Báo cáo' }, { label: REPORT_LABELS[reportCode] }]}
      />
      <Panel>
        <PeriodControls from={range.from} to={range.to} onApply={apply} />
      </Panel>
      {reportCode === 'PAYMENT' ? (
        <Alert tone="info">
          Tổng thu là các khoản thanh toán thành công, chưa tính điều chỉnh; không phải doanh thu
          thuần.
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
