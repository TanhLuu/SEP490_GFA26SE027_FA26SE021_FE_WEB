import { useCallback, useEffect, useState, type ReactNode } from 'react';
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
  type EngagementSort,
} from '../model/contracts';
import {
  ACTIVITY_LABELS,
  CLASSIFICATION_LABELS,
  SORT_LABELS,
  classificationLabel,
  careLabel,
  membershipTermLabel,
  percent,
} from '../model/engagementFlags';
import { insightsErrorMessage } from '../model/insightsModel';
import { MemberSupportActions } from '../components/MemberSupportActions';

type Filter = EngagementClassification | 'ALL';
type Notice = { tone: 'success' | 'warning' | 'danger'; text: string };
const RISK_LABEL = 'Ước tính khả năng không gia hạn';
const PURPOSE = 'Dùng kết quả phân loại để ưu tiên chăm sóc hội viên.';
/** The server answers "not refreshed" when this member was updated under 30 seconds ago. */
const ALREADY_FRESH =
  'Số liệu vừa được làm mới cách đây chưa tới 30 giây. Trang đang hiển thị số liệu mới nhất.';
const STALE_NOTICE: Notice = {
  tone: 'warning',
  text: 'Chưa lấy được số liệu mới. Đang hiển thị số liệu của lần đánh giá trước.',
};
const LOOKUP_SIZE = 100;

/** A refreshed member can leave the filtered page; its row is then read from the unfiltered list. */
async function findMember(tenantId: string, companyId: string, signal: AbortSignal) {
  for (let page = 1; ; page += 1) {
    const result = await insightsApi.engagement(tenantId, { page, size: LOOKUP_SIZE }, signal);
    const row = result.items.find((item) => item.companyId === companyId);
    if (row || page * LOOKUP_SIZE >= result.total) return row ?? null;
  }
}

/**
 * Reclassifies this one member from its current activity (no AI text, no quota); the rest of the list is untouched.
 * Runs once when the member is opened, showing the stored figures meanwhile, and again on demand.
 */
function MemberRefresh({
  tenantId,
  companyId,
  evaluated,
  outdated,
  onUpdated,
}: {
  tenantId: string;
  companyId: string;
  evaluated: boolean;
  /** The refreshed figures could not be read back, so the sheet still shows the earlier ones. */
  outdated: boolean;
  onUpdated: () => void;
}) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [evaluatedOnOpen] = useState(evaluated);
  const { run: refresh, pending } = useSubmitAction((signal) =>
    insightsApi.refreshMemberEngagement(tenantId, companyId, signal),
  );

  useEffect(() => {
    let closed = false;
    async function refreshOnOpen() {
      // StrictMode can clean up the first effect before any IO needs to start.
      await Promise.resolve();
      if (closed) return;
      const outcome = await refresh();
      if (closed) return;
      if (outcome.status === 'success') onUpdated();
      else if (outcome.status === 'error')
        setNotice(
          evaluatedOnOpen
            ? STALE_NOTICE
            : { tone: 'warning', text: insightsErrorMessage(outcome.error) },
        );
    }
    void refreshOnOpen();
    return () => {
      closed = true;
    };
  }, [refresh, onUpdated, evaluatedOnOpen]);

  async function run() {
    setNotice(null);
    const outcome = await refresh();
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

  const shown = outdated && !pending ? STALE_NOTICE : notice;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border px-3.5 py-3">
        <p className="text-xs text-fg-secondary">
          Cập nhật hoạt động mới nhất của hội viên này. Không dùng AI.
        </p>
        <Button variant="outline" loading={pending} onClick={() => void run()}>
          <Icon name="refresh" className="h-4 w-4" />
          Làm mới dữ liệu
        </Button>
      </div>
      {shown ? <Alert tone={shown.tone}>{shown.text}</Alert> : null}
    </div>
  );
}

/** Non-renewal probability as a bar, with the flag threshold marked. */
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
  const needsAttention = flag.classification === 'NEEDS_ATTENTION';
  return (
    <div className={`flex items-center gap-2.5 ${size === 'lg' ? 'w-full' : 'w-36'}`}>
      <div
        className={`relative flex-1 overflow-visible rounded-full bg-subtle ${size === 'lg' ? 'h-2.5' : 'h-1.5'}`}
        aria-hidden="true"
      >
        <div
          className={`h-full rounded-full ${needsAttention ? 'bg-danger' : 'bg-success'}`}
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
        className={`shrink-0 font-semibold tabular-nums ${needsAttention ? 'text-danger' : 'text-fg'} ${size === 'lg' ? 'text-lg' : 'text-[13px]'}`}
      >
        {percent(probability)}
      </span>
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

/** Everything known about one member: classification and reasons, activity, AI notes, care actions. */
function MemberSheet({
  tenantId,
  item,
  threshold,
  previousResult,
  outdated,
  onUpdated,
  onClose,
}: {
  tenantId: string;
  item: EngagementDashboardRow | null;
  threshold: number | null;
  previousResult: boolean;
  outdated: boolean;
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
            evaluated={flag != null}
            outdated={outdated}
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
              {careLabel(flag) && (
                <p className="mt-2 text-sm text-fg-secondary">
                  {careLabel(flag)} ·{' '}
                  {flag.carePriority === 3
                    ? 'Liên hệ ngay để tìm hiểu nhu cầu gia hạn.'
                    : flag.carePriority === 2
                      ? 'Trao đổi với hội viên trước khi hết kỳ.'
                      : 'Theo dõi hoạt động và tìm hiểu nhu cầu hỗ trợ.'}
                </p>
              )}
              {threshold !== null && hasScore ? (
                <p className="text-xs text-fg-secondary">
                  Vạch đen là ngưỡng gắn cờ {percent(threshold)}. Tỷ lệ hiển thị đã được làm tròn.
                </p>
              ) : null}
              {flag.reasons.length > 0 && hasScore ? (
                <p className="text-xs text-fg-secondary">Các yếu tố ảnh hưởng đến dự báo</p>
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
                        <p className="mt-1 flex flex-wrap items-baseline gap-2">
                          <span className="text-lg font-semibold text-fg tabular-nums">
                            {now}
                            {activity.opportunities != null && activity.opportunities > 0
                              ? `/${activity.opportunities} (${Math.round((now * 100) / activity.opportunities)}%)`
                              : ''}
                          </span>
                          {activity.previous != null && (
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
                          )}
                        </p>
                      )}
                      {activity.older != null && activity.previous != null && now != null && (
                        <p className="mt-1 text-xs text-fg-muted">
                          3 kỳ 30 ngày, từ cũ đến mới
                          <br />
                          {activity.older} → {activity.previous} → {now} lượt
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </SheetSection>
          ) : null}

          <SheetSection title="Nhận xét AI">
            {item.observations.length ? (
              <ul className="list-disc space-y-1.5 pl-4 text-sm text-fg">
                {item.observations.map((text) => (
                  <li key={text}>{text}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-fg-secondary">
                Chưa có bản tổng hợp AI. Chọn “AI phân tích” bên dưới để tạo.
              </p>
            )}
            {item.analyzedAt && item.facts ? (
              <p className="text-xs text-fg-muted">
                Kỳ số liệu: <When value={item.facts.windowStart} /> –{' '}
                <When value={item.facts.windowEnd} />. Phân tích lúc{' '}
                <When value={item.analyzedAt} />.
              </p>
            ) : null}
          </SheetSection>

          <SheetSection title="Gợi ý chăm sóc">
            <MemberSupportActions tenantId={tenantId} item={item} onUpdated={onUpdated} />
          </SheetSection>

          <p className="text-xs text-fg-muted">{PURPOSE}</p>
        </div>
      ) : null}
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
  /** The member shown in the sheet, kept as last read so the sheet stays open when its row leaves the list. */
  const [opened, setOpened] = useState<EngagementDashboardRow | null>(null);
  const [lookupFailed, setLookupFailed] = useState(false);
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

  function open(item: EngagementDashboardRow | null) {
    setLookupFailed(false);
    setOpened(item);
  }

  function changeFilter(next: Filter) {
    setPage(1);
    setFilter(next);
  }

  const data = resource.data;
  const summary = data?.summary ?? null;
  const threshold = data?.model?.appliedThreshold ?? data?.model?.threshold ?? null;
  const selected = opened?.companyId ?? null;
  const listed = data?.items.find((item) => item.companyId === selected) ?? null;
  if (listed && listed !== opened) setOpened(listed);
  const current = listed ?? opened;
  const leftList = selected !== null && data !== null && listed === null;
  useEffect(() => {
    if (!leftList || !selected) return;
    const controller = new AbortController();
    async function lookUp(companyId: string) {
      try {
        const row = await findMember(tenantId, companyId, controller.signal);
        if (controller.signal.aborted) return;
        if (row) setOpened(row);
        setLookupFailed(row === null);
      } catch {
        if (!controller.signal.aborted) setLookupFailed(true);
      }
    }
    void lookUp(selected);
    return () => controller.abort();
    // `data` changes on every reload: the member is read again even while it stays outside the list.
  }, [tenantId, selected, leftList, data]);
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
            </div>
          </ListToolbar>
          {data.model?.synthetic ? (
            <p className="border-b border-border px-4 py-2 text-xs text-fg-muted">
              Mô hình học từ dữ liệu mô phỏng, kết quả chỉ để tham khảo khi chăm sóc hội viên.
            </p>
          ) : null}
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
              onRowClick={(item) => open(item)}
              columns={[
                {
                  header: 'Hội viên',
                  cell: (item) => (
                    <button
                      type="button"
                      className="line-clamp-1 text-left font-medium text-fg hover:text-primary"
                      onClick={() => open(item)}
                    >
                      <EntityName kind="company" id={item.companyId} name={item.companyName} />
                    </button>
                  ),
                },
                {
                  header: 'Phân loại',
                  cell: (item) => (
                    <div>
                      <StatusBadge {...classificationLabel(item.flag)} />
                      {careLabel(item.flag) && (
                        <p className="mt-1 text-xs text-fg-secondary">{careLabel(item.flag)}</p>
                      )}
                    </div>
                  ),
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
        previousResult={currentIsPrevious}
        outdated={resource.status === 'error' || (leftList && lookupFailed)}
        onUpdated={resource.reload}
        onClose={() => open(null)}
      />
    </ManagementWorkspace>
  );
}

export function EngagementPage() {
  const { tenantId } = useCommunityAuthority();
  return <EngagementWorkspace key={tenantId} tenantId={tenantId} />;
}
