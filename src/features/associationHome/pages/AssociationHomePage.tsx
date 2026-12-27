import { PageActionBar } from '@/shared/ui';
import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/core/auth';
import { normalizeError } from '@/core/errors';
import { useMutationsBlocked } from '@/core/permissions/mutationAvailabilityState';
import { eventApi, surveyApi, votingApi } from '@/features/community';
import {
  applicationApi,
  expiringMembersPath,
  expiringMembersQuery,
  membershipApi,
} from '@/features/membership';
import {
  billingApi,
  billingPeriodUnit,
  legalApi,
  openLegalRequest,
  platformApi,
  subscriptionStatus,
} from '@/features/platform';
import { invoiceApi } from '@/features/payment';
import { supportApi } from '@/features/support';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  buttonClassName,
  ChartCard,
  StackedColumnChart,
  StatTile,
  type StatDelta,
  DetailList,
  ErrorBlock,
  Icon,
  LoadingBlock,
  Panel,
  StatusBadge,
} from '@/shared/ui';
import {
  OverviewTimeline,
  OverviewTodoList,
  type OverviewDated,
  type OverviewTodo,
} from '@/shared/ui/Overview';
import { formatCompactMoney, formatMoney } from '@/shared/utils/formatMoney';
import { formatDate, formatDateTime } from '@/shared/utils/formatDateTime';
import { overviewToday } from '@/shared/utils/overviewToday';
import { staffCanOpen, tenantPaths, useTenantHomeHref, useTenantId } from '@/features/tenant';

const DAY = 86_400_000;
const pad = (n: number) => String(n).padStart(2, '0');
const clock = (value: string) => {
  const at = new Date(value);
  return `${pad(at.getHours())}:${pad(at.getMinutes())}`;
};

function periodProgress(startsAt: string | null | undefined, endsAt: string | null | undefined) {
  const start = startsAt ? Date.parse(startsAt) : NaN;
  const end = endsAt ? Date.parse(endsAt) : NaN;
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
  return Math.min(100, Math.max(0, ((Date.now() - start) / (end - start)) * 100));
}

function PeriodBar({ startsAt, endsAt }: { startsAt?: string | null; endsAt?: string | null }) {
  const used = periodProgress(startsAt, endsAt);
  if (used === null) return null;
  const pct = Math.round(used);
  return (
    <div className="mt-4 pt-3 border-t border-border/70 space-y-2">
      <div className="flex items-center justify-between text-caption font-medium">
        <span className="text-fg-secondary">Thời gian đã dùng trong kỳ</span>
        <span className="font-semibold text-primary">{pct}%</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-border/60">
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-700 ease-out"
          style={{ width: `${used}%` }}
        />
      </div>
    </div>
  );
}

/** The current platform term: status, price and how much of the period is used. */
function TermPanel({ tenantId }: { tenantId: string }) {
  const loadCurrent = useCallback(
    (signal: AbortSignal) => platformApi.currentSubscription(tenantId, signal),
    [tenantId],
  );
  const current = useAsyncResource(loadCurrent);
  const noCurrent = current.status === 'error' && normalizeError(current.error).status === 404;
  return (
    <Panel
      title="Kỳ đăng ký hiện tại"
      actions={
        <Link to={tenantPaths.subscription} className={buttonClassName('outline')}>
          Quản lý
        </Link>
      }
    >
      {noCurrent ? (
        <Alert tone="warning">
          Hiệp hội không có kỳ đăng ký đang hiệu lực.{' '}
          <Link to={tenantPaths.subscription} className="font-medium underline">
            Xem gói và đăng ký
          </Link>
        </Alert>
      ) : current.status === 'error' && !current.data ? (
        <ErrorBlock error={current.error} onRetry={current.reload} />
      ) : !current.data ? (
        <LoadingBlock rows={1} />
      ) : (
        <div>
          <DetailList
            items={[
              { label: 'Gói', value: current.data.planVersion.planName ?? 'Gói nền tảng' },
              {
                label: 'Trạng thái',
                value: (
                  <StatusBadge
                    {...subscriptionStatus(
                      current.data.status,
                      current.data.paymentVerified,
                      current.data.operation,
                    )}
                    pulse
                  />
                ),
              },
              {
                label: 'Giá',
                value: `${formatMoney(current.data.planVersion.priceAmount) ?? ''} đ / ${billingPeriodUnit(current.data.planVersion.billingPeriod)}`,
              },
              { label: 'Bắt đầu', value: formatDate(current.data.startsAt) },
              { label: 'Kết thúc', value: formatDate(current.data.endsAt) },
            ]}
          />
          <PeriodBar startsAt={current.data.startsAt} endsAt={current.data.endsAt} />
        </div>
      )}
    </Panel>
  );
}

/** Data of one overview source: null while loading, undefined when it cannot be read (left out). */
function useSource<T>(loader: (signal: AbortSignal) => Promise<T>, allowed = true) {
  const guarded = useCallback(
    (signal: AbortSignal) => (allowed ? loader(signal) : Promise.reject(new Error('not allowed'))),
    [loader, allowed],
  );
  const resource = useAsyncResource(guarded);
  if (resource.data !== null && resource.data !== undefined) return resource.data;
  return resource.status === 'error' ? undefined : null;
}
interface BillingOverview {
  months: { year: number; month: number; amount: number }[];
}

/** Change of this month against the last one; null without a base to compare. */
function monthChange(current: number, previous: number): StatDelta | null {
  if (previous <= 0) return null;
  const rounded = Math.round(((current - previous) / previous) * 100);
  return {
    value: `${rounded > 0 ? '+' : ''}${rounded}% so với tháng trước`,
    direction: rounded > 0 ? 'up' : rounded < 0 ? 'down' : 'flat',
    good: rounded >= 0,
  };
}
const shown = (value: number | null | undefined, show: (v: number) => string) =>
  value === undefined ? '—' : value === null ? '…' : show(value);

const totalOf = (page: { total?: number; totalCount?: number } | null | undefined) =>
  page === undefined ? undefined : page === null ? null : (page.total ?? page.totalCount ?? 0);

/** What needs doing today in the association; each source shows only to those who may open it. */
function AssociationOverview({
  tenantId,
  canOpen,
}: {
  tenantId: string;
  canOpen: (path: string) => boolean;
}) {
  // Fixed for the visit: the page groups dates against one moment.
  const [now] = useState(() => Date.now());
  const members = canOpen('/association/memberships');
  const events = canOpen('/association/community/events');
  const { accessContext } = useAuth();
  const admin = accessContext.status === 'resolved' && accessContext.role === 'ASSOCIATION_ADMIN';

  const expiring7 = useSource(
    useCallback(
      (signal: AbortSignal) =>
        membershipApi.memberships<{ total: number }>(
          { association: true, scopeId: tenantId },
          {
            ...expiringMembersQuery(),
            page: 1,
            pageSize: 1,
          },
          signal,
        ),
      [tenantId],
    ),
    members,
  );
  const applications = useSource(
    useCallback(
      (signal: AbortSignal) =>
        applicationApi.list<{ total: number }>(
          { association: true, scopeId: tenantId },
          { status: 'SUBMITTED', page: 1, pageSize: 1 },
          signal,
        ),
      [tenantId],
    ),
    canOpen('/association/memberships?tab=applications'),
  );
  const support = useSource(
    useCallback(
      (signal: AbortSignal) =>
        supportApi.associationSupportInbox(tenantId, { page: 1, pageSize: 50 }, signal),
      [tenantId],
    ),
    canOpen(`${tenantPaths.support}?tab=received`),
  );
  const upcoming = useSource(
    useCallback(
      (signal: AbortSignal) =>
        eventApi.list(tenantId, { upcoming: true, page: 1, pageSize: 20 }, signal),
      [tenantId],
    ),
    events,
  );
  const surveys = useSource(
    useCallback(
      (signal: AbortSignal) =>
        surveyApi.list(tenantId, { status: 'OPEN', page: 1, pageSize: 20 }, signal),
      [tenantId],
    ),
    canOpen('/association/community/surveys'),
  );
  const votes = useSource(
    useCallback(
      (signal: AbortSignal) =>
        votingApi.list(tenantId, { status: 'OPEN', page: 1, pageSize: 20 }, signal),
      [tenantId],
    ),
    canOpen('/association/community/voting'),
  );
  const invoices = useSource(
    useCallback(
      (signal: AbortSignal) =>
        billingApi.subscriptionInvoices(
          { iamScopeType: 'TENANT', iamScopeId: tenantId },
          tenantId,
          undefined,
          signal,
        ),
      [tenantId],
    ),
    // Paying the platform plan is the Association Admin's; staff only read the plan.
    admin,
  );

  // The documents the platform asked for are the Association Admin's; they matter most while suspended.
  const legal = useSource(
    useCallback(
      (signal: AbortSignal) => legalApi.get({ kind: 'tenant', tenantId }, signal),
      [tenantId],
    ),
    admin,
  );
  const legalRequest = openLegalRequest(legal);
  const legalDue = formatDateTime(legalRequest?.verification.dueAt);

  const activeMembers = useSource(
    useCallback(
      (signal: AbortSignal) =>
        membershipApi.memberships<{ total: number }>(
          { association: true, scopeId: tenantId },
          { status: 'ACTIVE', page: 1, pageSize: 1 },
          signal,
        ),
      [tenantId],
    ),
    members,
  );
  const billing = useSource(
    useCallback(
      (signal: AbortSignal) =>
        invoiceApi.overview<BillingOverview>(
          { iamScopeType: 'TENANT', iamScopeId: tenantId, tenantId },
          signal,
        ),
      [tenantId],
    ),
    canOpen('/association/billing'),
  );
  const months = billing?.months ?? [];
  const collected = months.map((m) => Number(m.amount) || 0);
  const thisMonth = billing ? (collected.at(-1) ?? 0) : billing;
  const lastMonth = collected.at(-2) ?? 0;

  const eventRows = upcoming?.items ?? [];
  const todayKey = new Date().toDateString();
  const todayEvents = eventRows.filter((e) => new Date(e.startsAt).toDateString() === todayKey);
  const weekEvents = eventRows.filter(
    (e) =>
      new Date(e.startsAt).toDateString() !== todayKey && Date.parse(e.startsAt) - now <= 7 * DAY,
  );
  const waitlisted =
    upcoming === undefined
      ? undefined
      : upcoming === null
        ? null
        : eventRows.reduce((sum, e) => sum + (e.waitlistedCount ?? 0), 0);
  const openSupport =
    support === undefined
      ? undefined
      : support === null
        ? null
        : support.items.filter((r) => r.status !== 'RESOLVED').length;
  const closingSurveys = (surveys?.items ?? []).filter(
    (s) => s.closesAt && Date.parse(s.closesAt) - now <= 3 * DAY,
  );
  const unpaid = (invoices?.items ?? []).filter((i) => i.status === 'ISSUED');

  const todos: OverviewTodo[] = [
    {
      key: 'legal',
      count: legal === null ? null : legalRequest ? 1 : 0,
      title: 'Bổ sung hồ sơ pháp lý nền tảng yêu cầu',
      meta: legalDue
        ? `${legalRequest?.overdue ? 'Đã quá hạn' : 'Hạn'} ${legalDue}`
        : 'Nền tảng đang chờ giấy tờ của hiệp hội',
      to: tenantPaths.legalDocuments,
      action: 'Nộp giấy tờ',
      tone: 'urgent',
    },
    {
      key: 'applications',
      count: totalOf(applications),
      title: 'Đơn gia nhập chờ duyệt',
      to: '/association/memberships?tab=applications',
      action: 'Duyệt đơn',
      tone: 'urgent',
    },
    {
      key: 'expiring',
      count: totalOf(expiring7),
      title: 'Hội viên hết hạn trong 7 ngày tới',
      meta: 'Nhắc gia hạn trước khi quyền lợi bị khóa',
      to: expiringMembersPath,
      action: 'Xem hội viên',
      tone: 'urgent',
    },
    {
      key: 'support',
      count: openSupport,
      title: 'Yêu cầu hỗ trợ từ hội viên',
      meta: 'Chưa được giải quyết',
      to: `${tenantPaths.support}?tab=received`,
      action: 'Phản hồi',
      tone: 'normal',
    },
    {
      key: 'waitlist',
      count: waitlisted,
      title: 'Đăng ký đang chờ trong danh sách chờ',
      meta: 'Của các sự kiện sắp diễn ra',
      to: '/association/community/events',
      action: 'Xem sự kiện',
      tone: 'normal',
    },
    {
      key: 'surveys',
      count: surveys === undefined ? undefined : surveys === null ? null : closingSurveys.length,
      title: 'Khảo sát đóng trong 3 ngày tới',
      to: '/association/community/surveys',
      action: 'Xem khảo sát',
      tone: 'calm',
    },
    {
      key: 'invoices',
      count: invoices === undefined ? undefined : invoices === null ? null : unpaid.length,
      title: 'Hóa đơn gói nền tảng chưa thanh toán',
      meta: unpaid[0]?.dueAt ? `Hạn ${formatDateTime(unpaid[0].dueAt)}` : undefined,
      to: tenantPaths.subscription,
      action: 'Thanh toán',
      tone: 'calm',
    },
  ];
  const waiting = todos.reduce(
    (total, t) => total + (typeof t.count === 'number' ? t.count : 0),
    0,
  );

  const dated: OverviewDated[] = [
    ...weekEvents.map((e) => ({
      key: `event-${e.eventId}`,
      at: new Date(e.startsAt),
      withTime: true,
      title: e.title,
      detail: `${e.registeredCount ?? 0}${e.capacity ? `/${e.capacity}` : ''} đã đăng ký${e.eventFormat === 'ONLINE' ? ' · Trực tuyến' : e.venueName ? ` · Trực tiếp · ${e.venueName}` : ' · Trực tiếp'}`,
      to: `/association/community/events/${encodeURIComponent(e.eventId)}`,
    })),
    ...(surveys?.items ?? [])
      .filter((s) => s.closesAt && Date.parse(s.closesAt) - now <= 7 * DAY)
      .map((s) => ({
        key: `survey-${s.surveyId}`,
        at: new Date(s.closesAt ?? 0),
        title: `Khảo sát đóng: ${s.title}`,
        to: `/association/community/surveys/${encodeURIComponent(s.surveyId)}`,
      })),
    ...(votes?.items ?? [])
      .filter((v) => v.closesAt && Date.parse(v.closesAt) - now <= 7 * DAY)
      .map((v) => ({
        key: `vote-${v.votingSessionId}`,
        at: new Date(v.closesAt),
        title: `Biểu quyết kết thúc: ${v.title}`,
        to: `/association/community/voting/${encodeURIComponent(v.votingSessionId)}`,
      })),
    ...unpaid
      .filter((i) => i.dueAt && Date.parse(i.dueAt) - now <= 7 * DAY)
      .map((i) => ({
        key: `invoice-${i.invoiceId}`,
        at: new Date(i.dueAt ?? 0),
        withTime: true,
        title: 'Hạn hóa đơn gói nền tảng',
        detail: `${formatMoney(i.totalAmount)} đ`,
        to: tenantPaths.subscription,
      })),
  ];

  return (
    <>
      <p className="-mt-2 text-body text-fg-secondary">
        Hôm nay có {/* Events that could not be read are not reported as zero. */}
        {upcoming ? (
          <>
            <strong className="text-fg">{todayEvents.length} sự kiện</strong> và{' '}
          </>
        ) : null}
        <strong className={waiting > 0 ? 'text-warning' : 'text-fg'}>{waiting} việc</strong> cần bạn
        xử lý.
      </p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {members ? (
          <StatTile
            label="Hội viên đang hoạt động"
            icon="members"
            value={shown(totalOf(activeMembers), (v) => v.toLocaleString('vi-VN'))}
            hint={
              typeof totalOf(expiring7) === 'number' && (totalOf(expiring7) ?? 0) > 0
                ? `${totalOf(expiring7)} hết hạn trong 7 ngày`
                : 'Không ai sắp hết hạn'
            }
            to="/association/memberships"
          />
        ) : null}
        {billing !== undefined ? (
          <StatTile
            label="Đã thu tháng này"
            icon="payments"
            value={shown(thisMonth, (v) => `${formatCompactMoney(v) ?? '0'} đ`)}
            delta={billing ? monthChange(thisMonth ?? 0, lastMonth) : null}
            hint={billing && lastMonth <= 0 ? 'Hội phí và phí sự kiện' : undefined}
            to="/association/billing"
          />
        ) : null}
        {events ? (
          <StatTile
            label="Sự kiện sắp tới"
            icon="events"
            value={shown(
              upcoming === undefined ? undefined : upcoming === null ? null : eventRows.length,
              (v) => v.toLocaleString('vi-VN'),
            )}
            hint={
              upcoming === undefined
                ? 'Chưa xem được'
                : todayEvents.length
                  ? `${todayEvents.length} sự kiện hôm nay`
                  : 'Không có sự kiện hôm nay'
            }
            to="/association/community/events"
          />
        ) : null}
      </div>
      {billing !== undefined ? (
        <ChartCard
          title="Tiền hiệp hội đã thu"
          subtitle="Hội phí và phí sự kiện đã thanh toán, chưa trừ khoản đã ghi nhận hoàn, 6 tháng gần nhất"
          action={
            <Link to="/association/billing" className="text-caption font-semibold text-primary">
              Xem hóa đơn
            </Link>
          }
        >
          {billing ? (
            <StackedColumnChart
              caption="Tiền hiệp hội đã thu theo tháng"
              categories={months.map((m) => `T${m.month}/${String(m.year).slice(2)}`)}
              series={[{ key: 'collected', label: 'Đã thu', values: collected }]}
              format={(value) => `${formatMoney(value) ?? '0'} đ`}
              formatAxis={(value) => formatCompactMoney(value) ?? '0'}
            />
          ) : (
            <LoadingBlock rows={3} />
          )}
        </ChartCard>
      ) : null}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <OverviewTodoList
            title="Việc cần làm"
            description="Chỉ hiện những việc bạn có quyền xử lý."
            items={todos}
            empty="Không có việc nào đang chờ bạn."
          />
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          {events ? (
            <section
              aria-label="Sự kiện hôm nay"
              className="rounded-xl border border-border bg-surface px-5 py-4 shadow-card"
            >
              <h2 className="text-title text-fg">Hôm nay</h2>
              {todayEvents.length === 0 ? (
                <p className="mt-3 text-body text-fg-secondary">
                  {upcoming === null
                    ? 'Đang tải sự kiện…'
                    : upcoming === undefined
                      ? 'Chưa xem được sự kiện.'
                      : 'Không có sự kiện nào hôm nay.'}
                </p>
              ) : (
                todayEvents.map((e) => (
                  <div
                    key={e.eventId}
                    className="mt-3 flex flex-col gap-2 rounded-lg border border-border p-3.5"
                  >
                    <span className="text-caption font-semibold text-primary">
                      {clock(e.startsAt)} – {clock(e.endsAt)}
                      {e.eventFormat === 'ONLINE'
                        ? ' · Trực tuyến'
                        : e.venueName
                          ? ` · Trực tiếp · ${e.venueName}`
                          : ' · Trực tiếp'}
                    </span>
                    <span className="text-body font-semibold text-fg">{e.title}</span>
                    <span className="text-caption text-fg-secondary">
                      {e.registeredCount ?? 0}
                      {e.capacity ? `/${e.capacity}` : ''} đã đăng ký
                      {e.waitlistedCount ? ` · ${e.waitlistedCount} đang chờ` : ''}
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <Link
                        to={`/association/community/events/${encodeURIComponent(e.eventId)}`}
                        className={buttonClassName('primary')}
                      >
                        Mở sự kiện &amp; điểm danh
                      </Link>
                      <Link
                        to={`/association/community/events/${encodeURIComponent(e.eventId)}/attendees`}
                        className={buttonClassName('outline')}
                      >
                        Danh sách đăng ký
                      </Link>
                    </div>
                  </div>
                ))
              )}
            </section>
          ) : null}
          <OverviewTimeline
            title="7 ngày tới"
            items={dated}
            empty="Không có mốc nào trong 7 ngày tới."
          />
          {canOpen(tenantPaths.subscription) ? <TermPanel tenantId={tenantId} /> : null}
        </div>
      </div>
    </>
  );
}

/** `/association`: association workspace overview. */
export function AssociationHomePage() {
  const tenantId = useTenantId();
  const { accessContext, account } = useAuth();
  const homeHref = useTenantHomeHref();
  const suspended = useMutationsBlocked();
  const canOpen = (path: string) =>
    accessContext.status === 'resolved' &&
    (accessContext.role === 'ASSOCIATION_ADMIN' ||
      (accessContext.role === 'CUSTOM' && staffCanOpen(path, accessContext.permissions)));

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-5 pb-6">
      <PageActionBar>
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-body text-fg-secondary first-letter:uppercase">{overviewToday()}</p>
            <h1 className="text-[24px] leading-8 font-semibold text-fg">
              {account?.displayName ? `Xin chào, ${account.displayName}` : 'Tổng quan hiệp hội'}
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            {/* On a wide screen the top bar already carries this link. */}
            <a
              href={homeHref}
              target="_blank"
              rel="noreferrer"
              className={`${buttonClassName('outline')} lg:hidden`}
            >
              Xem trang giới thiệu
              <Icon name="arrowRight" className="h-4 w-4 -rotate-45" />
            </a>
            {canOpen('/association/community/events') && !suspended ? (
              <Link to="/association/community/events/new" className={buttonClassName('primary')}>
                Tạo sự kiện
              </Link>
            ) : null}
          </div>
        </header>
      </PageActionBar>
      {tenantId ? (
        <AssociationOverview tenantId={tenantId} canOpen={canOpen} />
      ) : (
        <Alert tone="warning" title="Chưa xác định được hiệp hội">
          Không xác định được hiệp hội mà tài khoản đang quản trị. Vui lòng đăng nhập lại.
        </Alert>
      )}
    </div>
  );
}
