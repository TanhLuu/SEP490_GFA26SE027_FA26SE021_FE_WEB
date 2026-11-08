import { useCallback, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { EntityName } from '@/features/directory';
import { useCommunityAuthority, When } from '@/features/community';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  DataTable,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Pagination,
  Panel,
  SelectField,
  StatusBadge,
} from '@/shared/ui';
import { StatusTabs } from '@/shared/ui/SectionTabs';
import { insightsApi } from '../api/insightsApi';
import {
  ENGAGEMENT_CLASSIFICATIONS,
  type EngagementClassification,
  type EngagementDashboardRow,
  type EngagementModel,
  type EngagementSort,
  type EngagementSummary,
} from '../model/contracts';
import {
  ACTIVITY_LABELS,
  ALGORITHM_LABELS,
  CLASSIFICATION_LABELS,
  SORT_LABELS,
  activityTrend,
  classificationLabel,
  delta,
  percent,
} from '../model/engagementFlags';
import { insightsErrorMessage } from '../model/insightsModel';
import { MemberSupportActions } from '../components/MemberSupportActions';
import { EngagementSettingsPanel } from '../components/EngagementSettingsPanel';

type Filter = EngagementClassification | 'ALL';

function SummaryTiles({ summary }: { summary: EngagementSummary }) {
  const tiles = [
    {
      label: 'Cần quan tâm',
      value: summary.needsAttention,
      note: delta(summary.needsAttention, summary.needsAttentionPrevious, 'tháng trước'),
    },
    {
      label: 'Hết hạn trong 30 ngày',
      value: summary.expiringSoon,
      note: 'Chưa gia hạn kỳ tiếp theo',
    },
    {
      label: 'Có hoạt động trong 30 ngày',
      value: summary.activeMembers,
      note: delta(summary.activeMembers, summary.activeMembersPrevious, '30 ngày trước'),
    },
    {
      label: 'Chưa đủ dữ liệu / chưa phân loại',
      value: summary.insufficientData + summary.notEvaluated,
      note: `Trên tổng ${summary.members} hội viên`,
    },
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {tiles.map((tile) => (
        <div key={tile.label} className="rounded-xl border border-border bg-surface p-4">
          <p className="text-caption text-fg-secondary">{tile.label}</p>
          <p className="mt-1 text-2xl font-semibold text-fg">
            {tile.value.toLocaleString('vi-VN')}
          </p>
          {tile.note ? <p className="mt-1 text-caption text-fg-muted">{tile.note}</p> : null}
        </div>
      ))}
    </div>
  );
}

function ModelDetails({ model }: { model: EngagementModel }) {
  const metrics = model.testMetrics;
  return (
    <details className="rounded-lg border border-border bg-subtle/40 p-4 text-body">
      <summary className="cursor-pointer font-medium text-fg">
        Mô hình phân loại: {ALGORITHM_LABELS[model.algorithm]} · AUC{' '}
        {metrics.auc?.toFixed(2) ?? '—'}
      </summary>
      <dl className="mt-3 grid gap-2 text-caption text-fg-secondary sm:grid-cols-2">
        <div>Phiên bản: {model.modelVersion}</div>
        <div>
          Huấn luyện lúc <When value={model.trainedAt} /> trên{' '}
          {model.trainingRows.toLocaleString('vi-VN')} quan sát
        </div>
        <div>
          Trên tập kiểm tra: F1 {metrics.f1?.toFixed(2) ?? '—'}, độ chính xác{' '}
          {percent(metrics.precision)}, độ phủ {percent(metrics.recall)}
        </div>
        <div>
          Ngưỡng gắn cờ: xác suất không gia hạn từ{' '}
          {percent(model.appliedThreshold ?? model.threshold)}
          {model.appliedThreshold !== undefined &&
          model.appliedThreshold !== null &&
          Math.abs(model.appliedThreshold - model.threshold) > 0.001
            ? ` (ngưỡng riêng của hiệp hội; mô hình chung ${percent(model.threshold)})`
            : ''}
        </div>
      </dl>
      {model.synthetic ? (
        <Alert tone="warning">
          Mô hình đang huấn luyện trên dữ liệu mô phỏng. Kết quả chỉ để minh họa cách phân loại, cần
          huấn luyện lại khi có lịch sử gia hạn thực tế.
        </Alert>
      ) : null}
    </details>
  );
}

function FlagCell({ item }: { item: EngagementDashboardRow }) {
  const flag = item.flag;
  const status = classificationLabel(flag);
  return (
    <div className="min-w-56 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge {...status} />
        {flag?.probability !== null && flag?.probability !== undefined ? (
          <span className="text-caption text-fg-secondary">
            Khả năng không gia hạn {percent(flag.probability)}
          </span>
        ) : null}
      </div>
      {flag ? (
        <>
          {flag.reasons.length ? (
            <ul className="list-disc space-y-1 pl-4 text-caption text-fg-secondary">
              {flag.reasons.map((reason) => (
                <li key={reason.code}>{reason.text}</li>
              ))}
            </ul>
          ) : null}
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-caption text-fg-muted">
            {flag.activities.map((activity) => (
              <div key={activity.code} className="contents">
                <dt>{ACTIVITY_LABELS[activity.code] ?? activity.code}</dt>
                <dd>{activityTrend(activity.current, activity.previous)}</dd>
              </div>
            ))}
          </dl>
          <p className="text-caption text-fg-muted">
            Đánh giá lúc <When value={flag.evaluatedAt} />
          </p>
        </>
      ) : (
        <p className="text-caption text-fg-muted">Chưa có lần đánh giá nào cho hội viên này.</p>
      )}
    </div>
  );
}

function EngagementWorkspace({ tenantId }: { tenantId: string }) {
  const [params] = useSearchParams();
  const requested = params.get('classification');
  const [filter, setFilter] = useState<Filter>(
    ENGAGEMENT_CLASSIFICATIONS.includes(requested as EngagementClassification)
      ? (requested as EngagementClassification)
      : 'ALL',
  );
  const [sort, setSort] = useState<EngagementSort>(requested ? 'attention' : 'name');
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const resource = useAsyncResource(
    useCallback(
      (signal: AbortSignal) =>
        insightsApi.engagement(
          tenantId,
          { page, size: 20, classification: filter === 'ALL' ? null : filter, sort },
          signal,
        ),
      [tenantId, page, filter, sort],
    ),
  );
  const evaluate = useSubmitAction((signal) => insightsApi.evaluateEngagement(tenantId, signal));

  async function runEvaluation() {
    setNotice(null);
    const outcome = await evaluate.run();
    if (outcome.status === 'success') {
      const result = outcome.value;
      setNotice({
        tone: 'success',
        text: `Đã đánh giá ${result.members} hội viên: ${result.needsAttention} cần quan tâm${
          result.skipped ? `, ${result.skipped} chưa đọc được số liệu` : ''
        }.`,
      });
      resource.reload();
    } else if (outcome.status === 'error') {
      setNotice({ tone: 'danger', text: insightsErrorMessage(outcome.error) });
    }
  }

  const data = resource.data;
  return (
    <div className="flex w-full flex-col gap-5">
      <PageHeader
        title="Gợi ý chăm sóc hội viên"
        description="Mô hình học máy phân loại hội viên có khả năng không gia hạn từ số liệu hoạt động; AI gợi ý cách chăm sóc từng doanh nghiệp."
        actions={
          <Button variant="outline" loading={evaluate.pending} onClick={() => void runEvaluation()}>
            Đánh giá lại
          </Button>
        }
      />
      {notice ? <Alert tone={notice.tone}>{notice.text}</Alert> : null}
      {resource.status === 'error' ? (
        <ErrorBlock
          error={resource.error}
          message={insightsErrorMessage(resource.error)}
          onRetry={resource.reload}
        />
      ) : null}
      {!data && resource.status !== 'error' ? <LoadingBlock rows={3} /> : null}
      {data?.summary ? (
        <>
          <SummaryTiles summary={data.summary} />
          <p className="text-caption text-fg-muted">
            {data.summary.lastEvaluatedAt ? (
              <>
                Lần đánh giá gần nhất: <When value={data.summary.lastEvaluatedAt} />. Hệ thống tự
                đánh giá mỗi ngày.
              </>
            ) : (
              'Chưa có lần đánh giá nào. Bấm “Đánh giá lại” để phân loại hội viên.'
            )}
          </p>
        </>
      ) : null}
      {data?.model ? <ModelDetails model={data.model} /> : null}
      {data ? (
        <EngagementSettingsPanel
          tenantId={tenantId}
          sharedThreshold={data.model?.threshold ?? null}
          onSaved={resource.reload}
        />
      ) : null}
      {data ? (
        <Panel flush>
          <div className="flex flex-wrap items-end justify-between gap-3 p-4">
            <StatusTabs<Filter>
              label="Lọc theo phân loại"
              value={filter}
              options={[
                { value: 'ALL', label: 'Tất cả' },
                ...ENGAGEMENT_CLASSIFICATIONS.map((value) => ({
                  value,
                  label: CLASSIFICATION_LABELS[value].label,
                })),
              ]}
              onChange={(value) => {
                setPage(1);
                setFilter(value);
              }}
            />
            <div className="w-56">
              <SelectField
                label="Sắp xếp"
                value={sort}
                options={(Object.keys(SORT_LABELS) as EngagementSort[]).map((value) => ({
                  value,
                  label: SORT_LABELS[value],
                }))}
                onChange={(event) => {
                  setPage(1);
                  setSort(event.target.value as EngagementSort);
                }}
              />
            </div>
          </div>
          {data.items.length === 0 ? (
            <p role="status" className="p-8 text-center text-fg-secondary">
              {filter === 'ALL'
                ? 'Chưa có hội viên để tổng hợp hoạt động.'
                : 'Không có hội viên nào thuộc phân loại này.'}
            </p>
          ) : (
            <DataTable
              caption="Phân loại và gợi ý chăm sóc hội viên"
              rows={data.items}
              rowKey={(item) => item.companyId}
              columns={[
                {
                  header: 'Hội viên và tình hình tham gia',
                  cell: (item) => (
                    <div className="min-w-64 space-y-3">
                      <div className="space-y-1">
                        {item.membershipId ? (
                          <Link
                            className="font-semibold text-primary hover:underline"
                            to={`/association/memberships/${encodeURIComponent(item.membershipId)}`}
                          >
                            <EntityName
                              kind="membership"
                              id={item.membershipId}
                              name={item.companyName}
                            />
                          </Link>
                        ) : (
                          <EntityName kind="company" id={item.companyId} name={item.companyName} />
                        )}
                        {item.industries.length ? (
                          <p className="text-caption text-fg-muted">{item.industries.join(', ')}</p>
                        ) : null}
                        {item.flag?.daysToTermEnd !== null &&
                        item.flag?.daysToTermEnd !== undefined ? (
                          <p className="text-caption text-fg-muted">
                            {item.flag.alreadyRenewed
                              ? 'Đã gia hạn kỳ tiếp theo'
                              : `Kỳ hội viên kết thúc sau ${item.flag.daysToTermEnd} ngày`}
                          </p>
                        ) : null}
                      </div>
                      {item.observations.length ? (
                        <ul className="list-disc space-y-2 pl-4 text-fg-secondary">
                          {item.observations.map((text) => (
                            <li key={text}>{text}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-fg-muted">
                          Chưa có bản tổng hợp AI. Chọn “AI phân tích” để xem hoạt động đã ghi nhận.
                        </p>
                      )}
                      {item.analyzedAt && item.facts ? (
                        <p className="text-caption text-fg-muted">
                          Kỳ số liệu: <When value={item.facts.windowStart} /> –{' '}
                          <When value={item.facts.windowEnd} />. Phân tích lúc{' '}
                          <When value={item.analyzedAt} />.
                        </p>
                      ) : null}
                    </div>
                  ),
                },
                { header: 'Phân loại', cell: (item) => <FlagCell item={item} /> },
                {
                  header: 'Gợi ý chăm sóc hội viên',
                  cell: (item) => (
                    <MemberSupportActions
                      tenantId={tenantId}
                      item={item}
                      onUpdated={resource.reload}
                    />
                  ),
                },
              ]}
            />
          )}
          {data.total > data.size ? (
            <Pagination
              page={data.page}
              totalPages={Math.ceil(data.total / data.size)}
              totalCount={data.total}
              disabled={resource.status === 'loading'}
              onPageChange={setPage}
            />
          ) : null}
        </Panel>
      ) : null}
      <p className="text-caption text-fg-muted">
        Phân loại giúp hiệp hội ưu tiên chăm sóc, không phải kết luận về ý định của doanh nghiệp. Lý
        do hiển thị là các yếu tố tác động mạnh nhất trong mô hình, kèm đúng số liệu của hội viên.
      </p>
    </div>
  );
}

export function EngagementPage() {
  const { tenantId } = useCommunityAuthority();
  return <EngagementWorkspace key={tenantId} tenantId={tenantId} />;
}
