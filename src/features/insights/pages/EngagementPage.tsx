import { useCallback, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { EntityName } from '@/features/directory';
import { useAuth } from '@/core/auth';
import { useCommunityAuthority, When } from '@/features/community';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  DataTable,
  ErrorBlock,
  Icon,
  LoadingBlock,
  PageHeader,
  Pagination,
  StatusBadge,
  buttonClassName,
} from '@/shared/ui';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { FilterSelect, FilterTabs, ListPanel, ListToolbar } from '@/shared/ui/ListToolbar';
import { SideSheet } from '@/shared/ui/SideSheet';
import { insightsApi } from '../api/insightsApi';
import {
  ENGAGEMENT_CLASSIFICATIONS,
  type EngagementClassification,
  type EngagementDashboardRow,
  type EngagementFlag,
  type EngagementModel,
  type EngagementSort,
} from '../model/contracts';
import {
  ACTIVITY_LABELS,
  ALGORITHM_LABELS,
  CLASSIFICATION_LABELS,
  SORT_LABELS,
  classificationLabel,
  membershipTermLabel,
  percent,
} from '../model/engagementFlags';
import { insightsErrorMessage } from '../model/insightsModel';
import { MemberCareActions } from '../components/MemberCareActions';
import { MemberSupportActions } from '../components/MemberSupportActions';
import { EngagementSettingsPanel } from '../components/EngagementSettingsPanel';

type Filter = EngagementClassification | 'ALL';
type Notice = { tone: 'success' | 'warning' | 'danger'; text: string };
const RISK_LABEL = 'Ước tính khả năng không gia hạn';
const PURPOSE = 'Dùng kết quả phân loại để ưu tiên chăm sóc hội viên.';
/** The server answers "not refreshed" when this member was updated under 30 seconds ago. */
const ALREADY_FRESH =
  'Số liệu vừa được làm mới cách đây chưa tới 30 giây. Trang đang hiển thị số liệu mới nhất.';

/** Reclassifies this one member from its current activity (no AI text, no quota); the rest of the list is untouched. */
function MemberRefresh({
  tenantId,
  companyId,
  onUpdated,
}: {
  tenantId: string;
  companyId: string;
  onUpdated: () => void;
}) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const refresh = useSubmitAction((signal) =>
    insightsApi.refreshMemberEngagement(tenantId, companyId, signal),
  );

  async function run() {
    setNotice(null);
    const outcome = await refresh.run();
    if (outcome.status === 'success') {
      setNotice({
        tone: 'success',
        text: outcome.value.refreshed
          ? 'Đã làm mới số liệu và phân loại của hội viên này.'
          : ALREADY_FRESH,
      });
      onUpdated();
    } else if (outcome.status === 'error') {
      setNotice({ tone: 'danger', text: insightsErrorMessage(outcome.error) });
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border px-3.5 py-3">
        <p className="text-xs text-fg-secondary">
          Cập nhật hoạt động mới nhất của hội viên này. Không dùng AI.
        </p>
        <Button variant="outline" loading={refresh.pending} onClick={() => void run()}>
          <Icon name="refresh" className="h-4 w-4" />
          Làm mới dữ liệu
        </Button>
      </div>
      {notice ? <Alert tone={notice.tone}>{notice.text}</Alert> : null}
    </div>
  );
}

/** How far below the threshold a member still counts as "Trung bình" (worth watching), in probability points. */
const WATCH_MARGIN = 0.1;

type RiskLevel = { label: 'Cao' | 'Trung bình' | 'Thấp'; bar: string; text: string };

/** Cao: flagged "Cần quan tâm". Trung bình: within 10 points below the threshold. Thấp: further below. */
export function riskLevel(flag: EngagementFlag, threshold: number | null): RiskLevel {
  if (flag.classification === 'NEEDS_ATTENTION')
    return { label: 'Cao', bar: 'bg-danger', text: 'text-danger' };
  if (
    flag.probability != null &&
    threshold !== null &&
    flag.probability >= threshold - WATCH_MARGIN
  )
    return { label: 'Trung bình', bar: 'bg-warning', text: 'text-warning' };
  return { label: 'Thấp', bar: 'bg-success', text: 'text-fg' };
}

/** Non-renewal probability as a bar coloured by level, with the flag threshold marked. */
function RiskBar({
  flag,
  threshold,
  size = 'sm',
}: {
  flag: EngagementFlag | null | undefined;
  threshold: number | null;
  size?: 'sm' | 'lg';
}) {
  if (!flag || flag.probability == null) return <span className="text-fg-muted">—</span>;
  const { probability } = flag;
  const level = riskLevel(flag, threshold);
  return (
    <div
      className={`flex items-center gap-2.5 ${size === 'lg' ? 'w-full' : 'w-44'}`}
      title={`Mức ${level.label.toLowerCase()}`}
    >
      <div
        className={`relative flex-1 overflow-visible rounded-full bg-subtle ${size === 'lg' ? 'h-2.5' : 'h-1.5'}`}
        aria-hidden="true"
      >
        <div
          className={`h-full rounded-full ${level.bar}`}
          style={{ width: `${Math.round(probability * 100)}%` }}
        />
        {threshold !== null ? (
          <span
            className="absolute -top-1 -bottom-1 w-0.5 rounded-full bg-fg"
            style={{ left: `${Math.round(threshold * 100)}%` }}
          />
        ) : null}
      </div>
      <span
        className={`shrink-0 font-semibold tabular-nums ${level.text} ${size === 'lg' ? 'text-lg' : 'text-[13px]'}`}
      >
        {percent(probability)}
      </span>
      <span className={`shrink-0 text-xs font-medium ${level.text}`}>{level.label}</span>
    </div>
  );
}

function SheetSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-2.5">
      <h3 className="text-[12px] font-semibold! tracking-[0.06em] text-fg-muted uppercase">
        {title}
      </h3>
      {children}
    </section>
  );
}

/** Everything known about one member: classification and reasons, activity, what to do, AI notes. */
function MemberSheet({
  tenantId,
  item,
  threshold,
  calibrated,
  previousResult,
  onUpdated,
  onClose,
}: {
  tenantId: string;
  item: EngagementDashboardRow | null;
  threshold: number | null;
  /** The model's probability is calibrated, so it reads as "about N in 100 similar members". */
  calibrated: boolean;
  previousResult: boolean;
  onUpdated: () => void;
  onClose: () => void;
}) {
  const flag = item?.flag;
  const hasScore = flag?.probability != null;
  return (
    <SideSheet
      open={item !== null}
      onClose={onClose}
      eyebrow="Đánh giá hội viên"
      title={item ? <EntityName kind="company" id={item.companyId} name={item.companyName} /> : ''}
      subtitle={item?.industries.length ? item.industries.join(', ') : undefined}
      footer={
        item ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-fg-muted">
              {flag ? (
                <>
                  Đánh giá lúc <When value={flag.evaluatedAt} />
                </>
              ) : (
                'Chưa có lần đánh giá nào.'
              )}
            </p>
            {item.membershipId ? (
              <Link
                className={buttonClassName('outline')}
                to={`/association/memberships/${encodeURIComponent(item.membershipId)}`}
              >
                Mở hồ sơ hội viên
                <Icon name="arrowRight" className="h-4 w-4" />
              </Link>
            ) : null}
          </div>
        ) : null
      }
    >
      {item ? (
        <div className="flex flex-col gap-6">
          <MemberRefresh
            key={item.companyId}
            tenantId={tenantId}
            companyId={item.companyId}
            onUpdated={onUpdated}
          />
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border p-3.5">
              <p className="text-xs text-fg-secondary">Phân loại</p>
              <div className="mt-2">
                <StatusBadge {...classificationLabel(flag)} />
              </div>
            </div>
            <div className="rounded-xl border border-border p-3.5">
              <p className="text-xs text-fg-secondary">Kỳ hội viên</p>
              <p className="mt-1.5 text-[15px] font-semibold text-fg">
                {membershipTermLabel(flag)}
              </p>
            </div>
          </div>

          {flag ? (
            <SheetSection title={RISK_LABEL}>
              {previousResult ? (
                <p className="text-xs text-fg-secondary">
                  Đang hiển thị kết quả từ lần đánh giá trước.
                </p>
              ) : null}
              <RiskBar flag={flag} threshold={threshold} size="lg" />
              {threshold !== null && hasScore ? (
                <p className="text-xs text-fg-secondary">
                  Vạch đen là ngưỡng gắn cờ {percent(threshold)}. Mức trung bình: từ{' '}
                  {percent(Math.max(0, threshold - WATCH_MARGIN))} đến dưới ngưỡng.
                  {calibrated && flag.probability != null
                    ? ` Tỷ lệ đã hiệu chỉnh: trong 100 hội viên có số liệu tương tự ở dữ liệu huấn luyện, khoảng ${Math.round(flag.probability * 100)} hội viên không gia hạn.`
                    : ' Tỷ lệ hiển thị đã được làm tròn.'}
                </p>
              ) : null}
              {flag.reasons.length > 0 && hasScore ? (
                <p className="text-xs text-fg-secondary">
                  Yếu tố ảnh hưởng nhiều nhất đến kết quả của mô hình
                </p>
              ) : null}
              {flag.reasons.length ? (
                <ul className="flex flex-col gap-1.5">
                  {flag.reasons.map((reason) => (
                    <li key={reason.code} className="flex gap-2 text-sm text-fg">
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 font-semibold ${
                          reason.effect === 'RAISES'
                            ? 'text-danger'
                            : reason.effect === 'LOWERS'
                              ? 'text-success'
                              : 'text-fg-muted'
                        }`}
                      >
                        {reason.effect === 'RAISES' ? '↑' : reason.effect === 'LOWERS' ? '↓' : '•'}
                      </span>
                      {reason.text}
                    </li>
                  ))}
                </ul>
              ) : null}
            </SheetSection>
          ) : null}

          {flag?.activities.length ? (
            <SheetSection title="Hoạt động 30 ngày qua">
              <div className="grid grid-cols-2 gap-2.5">
                {flag.activities.map((activity) => {
                  const before = activity.previous ?? 0;
                  const now = activity.current;
                  return (
                    <div key={activity.code} className="rounded-xl bg-subtle/60 px-3.5 py-3">
                      <p className="text-xs text-fg-secondary">
                        {ACTIVITY_LABELS[activity.code] ?? activity.code}
                      </p>
                      {now === null ? (
                        <p className="mt-1 text-sm text-fg-muted">Không áp dụng</p>
                      ) : (
                        <p className="mt-1 flex items-baseline gap-2">
                          <span className="text-lg font-semibold text-fg tabular-nums">{now}</span>
                          <span
                            className={`text-xs tabular-nums ${
                              now > before
                                ? 'text-success'
                                : now < before
                                  ? 'text-danger'
                                  : 'text-fg-muted'
                            }`}
                          >
                            {now > before ? '↑' : now < before ? '↓' : '='} trước đó {before}
                          </span>
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </SheetSection>
          ) : null}

          <SheetSection title="Việc nên làm">
            <MemberCareActions
              key={item.companyId}
              tenantId={tenantId}
              companyId={item.companyId}
              version={flag?.evaluatedAt ?? ''}
            />
          </SheetSection>

          <SheetSection title="Nhận xét AI">
            {item.observations.length ? (
              <ul className="list-disc space-y-1.5 pl-4 text-sm text-fg">
                {item.observations.map((text) => (
                  <li key={text}>{text}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-fg-secondary">
                Chưa có bản tổng hợp AI. Chọn “AI phân tích” để AI mô tả số liệu của hội viên này
                bằng lời.
              </p>
            )}
            {item.analyzedAt && item.facts ? (
              <p className="text-xs text-fg-muted">
                Kỳ số liệu: <When value={item.facts.windowStart} /> –{' '}
                <When value={item.facts.windowEnd} />. Phân tích lúc{' '}
                <When value={item.analyzedAt} />.
              </p>
            ) : null}
            <MemberSupportActions tenantId={tenantId} item={item} onUpdated={onUpdated} />
          </SheetSection>

          <p className="text-xs text-fg-muted">{PURPOSE}</p>
        </div>
      ) : null}
    </SideSheet>
  );
}

/** How members are classified (the model) and the association's own choices. */
function SettingsSheet({
  open,
  tenantId,
  model,
  onSaved,
  onClose,
}: {
  open: boolean;
  tenantId: string;
  model: EngagementModel | null;
  onSaved: () => void;
  onClose: () => void;
}) {
  const metrics = model?.testMetrics ?? {};
  const rows: [string, ReactNode][] = model
    ? [
        ['Thuật toán', ALGORITHM_LABELS[model.algorithm]],
        ['Phiên bản', model.modelVersion],
        ['Nguồn huấn luyện', model.synthetic ? 'Dữ liệu mô phỏng' : 'Dữ liệu lịch sử'],
        [
          'Huấn luyện',
          <>
            <When value={model.trainedAt} /> · {model.trainingRows.toLocaleString('vi-VN')} quan sát
          </>,
        ],
        ['Ngưỡng đang áp dụng', percent(model.appliedThreshold ?? model.threshold)],
        [
          'Hiệu chỉnh xác suất',
          model.calibrated
            ? `Có${metrics.ece != null ? ` · sai lệch trung bình ${(metrics.ece * 100).toFixed(1).replace('.', ',')} điểm %` : ''}`
            : 'Không',
        ],
      ]
    : [];
  return (
    <SideSheet
      open={open}
      onClose={onClose}
      eyebrow="Thiết lập"
      title="Phân loại hội viên"
      subtitle="Mô hình học máy đang dùng và lựa chọn riêng của hiệp hội."
    >
      <div className="flex flex-col gap-6">
        <SheetSection title="Mô hình đang dùng">
          {model ? (
            <>
              <dl className="divide-y divide-border rounded-xl border border-border">
                {rows.map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-4 px-4 py-2.5 text-sm">
                    <dt className="text-fg-secondary">{label}</dt>
                    <dd className="text-right font-medium text-fg">{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="grid grid-cols-4 gap-2">
                {(
                  [
                    ['AUC', metrics.auc?.toFixed(2) ?? '—'],
                    ['F1', metrics.f1?.toFixed(2) ?? '—'],
                    ['Cảnh báo đúng', percent(metrics.precision)],
                    ['Độ phủ', percent(metrics.recall)],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label} className="rounded-xl bg-subtle/60 px-3 py-2.5 text-center">
                    <p className="text-base font-semibold text-fg tabular-nums">{value}</p>
                    <p className="text-[11px] text-fg-secondary">{label}</p>
                  </div>
                ))}
              </div>
              <p className="text-xs text-fg-muted">Chỉ số đo trên tập kiểm tra của mô hình.</p>
              {model.synthetic ? (
                <Alert tone="warning">
                  Mô hình được huấn luyện trên dữ liệu mô phỏng. Các chỉ số kiểm tra phản ánh tập dữ
                  liệu mô phỏng.
                </Alert>
              ) : null}
            </>
          ) : (
            <p className="text-sm text-fg-secondary">Chưa có mô hình phân loại.</p>
          )}
        </SheetSection>
        <SheetSection title="Cài đặt của hiệp hội">
          <EngagementSettingsPanel
            tenantId={tenantId}
            sharedThreshold={model?.threshold ?? null}
            onSaved={onSaved}
          />
        </SheetSection>
        <p className="text-xs text-fg-muted">{PURPOSE}</p>
      </div>
    </SideSheet>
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
  const [pageSize, setPageSize] = useState(20);
  const [selected, setSelected] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { accessContext } = useAuth();
  // Sharing data with the common model and the flag threshold are decided by the Association Admin.
  const admin = accessContext.status === 'resolved' && accessContext.role === 'ASSOCIATION_ADMIN';
  const [notice, setNotice] = useState<Notice | null>(null);
  const resource = useAsyncResource(
    useCallback(
      (signal: AbortSignal) =>
        insightsApi.engagement(
          tenantId,
          { page, size: pageSize, classification: filter === 'ALL' ? null : filter, sort },
          signal,
        ),
      [tenantId, page, pageSize, filter, sort],
    ),
  );
  const evaluate = useSubmitAction((signal) => insightsApi.evaluateEngagement(tenantId, signal));

  async function runEvaluation() {
    setNotice(null);
    const outcome = await evaluate.run();
    if (outcome.status === 'success') {
      const result = outcome.value;
      setNotice({
        tone: result.skipped ? 'warning' : 'success',
        text: `Đã đánh giá ${result.members - result.skipped}/${result.members} hội viên. ${result.needsAttention} cần quan tâm, ${result.insufficientData} chưa đủ dữ liệu.${
          result.skipped ? ` ${result.skipped} chưa cập nhật được.` : ''
        }`,
      });
      resource.reload();
    } else if (outcome.status === 'error') {
      setNotice({ tone: 'danger', text: insightsErrorMessage(outcome.error) });
    }
  }

  function changeFilter(next: Filter) {
    setPage(1);
    setFilter(next);
  }

  const data = resource.data;
  const summary = data?.summary ?? null;
  const threshold = data?.model?.appliedThreshold ?? data?.model?.threshold ?? null;
  const current = data?.items.find((item) => item.companyId === selected) ?? null;
  const isPreviousResult = (flag: EngagementFlag | null | undefined) =>
    Boolean(
      flag &&
      summary?.lastEvaluatedAt &&
      Date.parse(flag.evaluatedAt) < Date.parse(summary.lastEvaluatedAt),
    );
  const currentIsPrevious = isPreviousResult(current?.flag);
  const count = (value: Filter) =>
    !summary
      ? ''
      : ` · ${
          value === 'ALL'
            ? summary.members
            : value === 'NEEDS_ATTENTION'
              ? summary.needsAttention
              : value === 'NORMAL'
                ? summary.normal
                : summary.insufficientData
        }`;

  return (
    <ManagementWorkspace
      category="Phân tích hội viên"
      icon="compass"
      header={
        <PageHeader
          title="Phân tích hội viên"
          description="Mô hình học máy phân loại hội viên có khả năng không gia hạn từ số liệu hoạt động; AI gợi ý cách chăm sóc từng doanh nghiệp."
        />
      }
    >
      {notice ? <Alert tone={notice.tone}>{notice.text}</Alert> : null}
      {resource.status === 'error' ? (
        <ErrorBlock
          error={resource.error}
          message={insightsErrorMessage(resource.error)}
          onRetry={resource.reload}
        />
      ) : null}
      {!data && resource.status !== 'error' ? <LoadingBlock rows={3} /> : null}
      {data ? (
        <ListPanel label="Phân loại và gợi ý chăm sóc hội viên">
          <FilterTabs
            label="Lọc theo phân loại"
            value={filter}
            options={[
              ['ALL', `Tất cả${count('ALL')}`],
              ...ENGAGEMENT_CLASSIFICATIONS.map(
                (value) => [value, `${CLASSIFICATION_LABELS[value].label}${count(value)}`] as const,
              ),
            ]}
            onChange={(value) => changeFilter(value as Filter)}
          />
          <ListToolbar>
            <FilterSelect
              label="Sắp xếp"
              value={sort}
              options={(Object.keys(SORT_LABELS) as EngagementSort[]).map(
                (value) => [value, SORT_LABELS[value]] as const,
              )}
              onChange={(value) => {
                setPage(1);
                setSort(value as EngagementSort);
              }}
            />
            <div className="ml-auto flex items-center gap-2">
              {summary?.lastEvaluatedAt ? (
                <span className="text-xs text-fg-muted">
                  Cập nhật <When value={summary.lastEvaluatedAt} />
                </span>
              ) : null}
              <Button
                variant="outline"
                loading={evaluate.pending}
                onClick={() => void runEvaluation()}
              >
                <Icon name="refresh" className="h-4 w-4" />
                Đánh giá lại
              </Button>
              {admin ? (
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  aria-label="Thiết lập phân loại"
                  title="Thiết lập phân loại"
                  className="inline-grid size-10 place-items-center rounded-lg border border-border text-fg-secondary transition-colors hover:bg-subtle hover:text-fg"
                >
                  <Icon name="layout" className="h-[18px] w-[18px]" />
                </button>
              ) : null}
            </div>
          </ListToolbar>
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
              selectedRowKey={selected}
              onRowClick={(item) => setSelected(item.companyId)}
              columns={[
                {
                  header: 'Hội viên',
                  cell: (item) => (
                    <button
                      type="button"
                      className="line-clamp-1 text-left font-medium text-fg hover:text-primary"
                      onClick={() => setSelected(item.companyId)}
                    >
                      <EntityName kind="company" id={item.companyId} name={item.companyName} />
                    </button>
                  ),
                },
                {
                  header: 'Phân loại',
                  cell: (item) => <StatusBadge {...classificationLabel(item.flag)} />,
                },
                {
                  header: RISK_LABEL,
                  hideOnMobile: true,
                  cell: (item) => (
                    <RiskBar
                      flag={item.flag}
                      threshold={isPreviousResult(item.flag) ? null : threshold}
                    />
                  ),
                },
                {
                  header: 'Kỳ hội viên',
                  hideOnMobile: true,
                  cell: (item) =>
                    item.flag?.alreadyRenewed || item.flag?.daysToTermEnd != null ? (
                      <span className="whitespace-nowrap text-fg-secondary tabular-nums">
                        {membershipTermLabel(item.flag)}
                      </span>
                    ) : (
                      <span className="text-fg-muted">—</span>
                    ),
                },
                {
                  header: '',
                  align: 'right',
                  cell: () => (
                    <Icon name="chevronRight" className="h-[18px] w-[18px] text-fg-muted" />
                  ),
                },
              ]}
            />
          )}
          {data.total > 0 ? (
            <div className="border-t border-border">
              <Pagination
                page={data.page}
                totalPages={Math.max(1, Math.ceil(data.total / data.size))}
                totalCount={data.total}
                pageSize={pageSize}
                onPageSizeChange={(size) => {
                  setPage(1);
                  setPageSize(size);
                }}
                disabled={resource.status === 'loading'}
                onPageChange={setPage}
              />
            </div>
          ) : null}
        </ListPanel>
      ) : null}
      <MemberSheet
        tenantId={tenantId}
        item={current}
        threshold={currentIsPrevious ? null : threshold}
        calibrated={data?.model?.calibrated === true}
        previousResult={currentIsPrevious}
        onUpdated={resource.reload}
        onClose={() => setSelected(null)}
      />
      {data && admin ? (
        <SettingsSheet
          open={settingsOpen}
          tenantId={tenantId}
          model={data.model ?? null}
          onSaved={() => void runEvaluation()}
          onClose={() => setSettingsOpen(false)}
        />
      ) : null}
    </ManagementWorkspace>
  );
}

export function EngagementPage() {
  const { tenantId } = useCommunityAuthority();
  return <EngagementWorkspace key={tenantId} tenantId={tenantId} />;
}
