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
import { Alert, buttonClassName, ErrorBlock, Icon, LoadingBlock, StatusBadge } from '@/shared/ui';
import {
  OverviewAgenda,
  OverviewBoard,
  OverviewFigure,
  OverviewMoney,
  OverviewTile,
  OverviewTodoList,
  type FigureDelta,
  type OverviewDated,
  type OverviewTodo,
} from '@/shared/ui/Overview';
import { formatMoney, formatVnd } from '@/shared/utils/formatMoney';
import { formatDate, formatDateTime } from '@/shared/utils/formatDateTime';
import { overviewToday } from '@/shared/utils/overviewToday';
import { staffCanOpen, tenantPaths, useTenantHomeHref, useTenantId } from '@/features/tenant';

const DAY = 86_400_000;
function periodProgress(startsAt: string | null | undefined, endsAt: string | null | undefined) {
  const start = startsAt ? Date.parse(startsAt) : NaN;
  const end = endsAt ? Date.parse(endsAt) : NaN;
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
  return Math.min(100, Math.max(0, ((Date.now() - start) / (end - start)) * 100));
}

const RING = 2 * Math.PI * 42;

/** Days left in the paid term; the ring empties as the term runs out. */
function DaysRing({ days, left }: { days: number; left: number }) {
  const ending = days <= 7;
  return (
    <div className="relative h-24 w-24 shrink-0">
      <svg aria-hidden="true" viewBox="0 0 96 96" className="h-full w-full -rotate-90">
        <circle
          cx="48"
          cy="48"
          r="42"
          fill="none"
          strokeWidth="8"
          className="stroke-primary-subtle"
        />
        <circle
          cx="48"
          cy="48"
          r="42"
          fill="none"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${(RING * left) / 100} ${RING}`}
          className={ending ? 'stroke-danger' : 'stroke-primary'}
        />
      </svg>
      <p className="absolute inset-0 grid content-center justify-items-center">
        <strong
          className={`text-h2 leading-7 font-semibold tabular-nums ${ending ? 'text-danger' : 'text-fg'}`}
        >
          {days}
        </strong>
        <span className="text-[11px] leading-4 text-fg-secondary">ngày</span>
      </p>
    </div>
  );
}

/** The platform plan of the association: how long it still runs, its status and price. */
function PlanTile({ tenantId }: { tenantId: string }) {
  const [now] = useState(() => Date.now());
  const loadCurrent = useCallback(
    (signal: AbortSignal) => platformApi.currentSubscription(tenantId, signal),
    [tenantId],
  );
  const current = useAsyncResource(loadCurrent);
  const noCurrent = current.status === 'error' && normalizeError(current.error).status === 404;
  const plan = current.data;
  const used = periodProgress(plan?.startsAt, plan?.endsAt);
  const daysLeft = plan?.endsAt
    ? Math.max(0, Math.ceil((Date.parse(plan.endsAt) - now) / DAY))
    : null;
  return (
    <OverviewTile
      title="Gói nền tảng"
      action={noCurrent ? undefined : { label: 'Quản lý gói', to: tenantPaths.subscription }}
    >
      {noCurrent ? (
        <Alert tone="warning">
          Hiệp hội không có kỳ đăng ký đang hiệu lực.{' '}
          <Link to={tenantPaths.subscription} className="font-medium underline">
            Xem gói và đăng ký
          </Link>
        </Alert>
      ) : current.status === 'error' && !plan ? (
        <ErrorBlock error={current.error} onRetry={current.reload} />
      ) : !plan ? (
        <LoadingBlock rows={1} />
      ) : (
        <div className="flex items-center gap-5 text-body">
          {daysLeft !== null && used !== null ? (
            <DaysRing days={daysLeft} left={100 - used} />
          ) : null}
          <div className="min-w-0 space-y-1.5">
            <p className="font-semibold text-fg">{plan.planVersion.planName ?? 'Gói nền tảng'}</p>
            <StatusBadge
              {...subscriptionStatus(plan.status, plan.paymentVerified, plan.operation)}
            />
            <p className="text-fg-secondary">
              {plan.endsAt
                ? `Đến hết ${formatDate(plan.endsAt)}`
                : `Bắt đầu ${formatDate(plan.startsAt)}`}
              <br />
              {formatVnd(plan.planVersion.priceAmount)} /{' '}
              {billingPeriodUnit(plan.planVersion.billingPeriod)}
            </p>
          </div>
        </div>
      )}
    </OverviewTile>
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
function monthChange(current: number, previous: number): FigureDelta | null {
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
  // Fixed for the visit: every row counts from one moment.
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
      urgent: true,
    },
    {
      key: 'applications',
      count: totalOf(applications),
      title: 'Đơn gia nhập chờ duyệt',
      to: '/association/memberships?tab=applications',
      action: 'Duyệt đơn',
      urgent: true,
    },
    {
      key: 'expiring',
      count: totalOf(expiring7),
      title: 'Hội viên hết hạn trong 7 ngày tới',
      meta: 'Nhắc gia hạn trước khi quyền lợi bị khóa',
      to: expiringMembersPath,
      action: 'Xem hội viên',
      urgent: true,
    },
    {
      key: 'support',
      count: openSupport,
      title: 'Yêu cầu hỗ trợ từ hội viên',
      meta: 'Chưa được giải quyết',
      to: `${tenantPaths.support}?tab=received`,
      action: 'Phản hồi',
    },
    {
      key: 'waitlist',
      count: waitlisted,
      title: 'Đăng ký đang chờ trong danh sách chờ',
      meta: 'Của các sự kiện sắp diễn ra',
      to: '/association/community/events',
      action: 'Xem sự kiện',
    },
    {
      key: 'surveys',
      count: surveys === undefined ? undefined : surveys === null ? null : closingSurveys.length,
      title: 'Khảo sát đóng trong 3 ngày tới',
      to: '/association/community/surveys',
      action: 'Xem khảo sát',
    },
    {
      key: 'invoices',
      count: invoices === undefined ? undefined : invoices === null ? null : unpaid.length,
      title: 'Hóa đơn gói nền tảng chưa thanh toán',
      meta: unpaid[0]?.dueAt ? `Hạn ${formatDateTime(unpaid[0].dueAt)}` : undefined,
      to: tenantPaths.subscription,
      action: 'Thanh toán',
    },
  ];
  const eventPath = (id: string) => `/association/community/events/${encodeURIComponent(id)}`;
  // Events are listed however far ahead they are; closings and dues only when they fall this week.
  const dated: OverviewDated[] = [
    ...eventRows.map((e) => ({
      key: `event-${e.eventId}`,
      at: new Date(e.startsAt),
      withTime: true,
      title: e.title,
      detail: e.eventFormat === 'ONLINE' ? 'Trực tuyến' : (e.venueName ?? 'Trực tiếp'),
      registered: { count: e.registeredCount ?? 0, places: e.capacity },
      to: eventPath(e.eventId),
      todayLinks: [
        { label: 'Mở sự kiện và điểm danh', to: eventPath(e.eventId) },
        { label: 'Danh sách đăng ký', to: `${eventPath(e.eventId)}/attendees` },
      ],
    })),
    ...(surveys?.items ?? [])
      .filter((s) => s.closesAt && Date.parse(s.closesAt) - now <= 7 * DAY)
      .map((s) => ({
        key: `survey-${s.surveyId}`,
        at: new Date(s.closesAt ?? 0),
        withTime: true,
        title: s.title,
        detail: 'Khảo sát đóng',
        to: `/association/community/surveys/${encodeURIComponent(s.surveyId)}`,
      })),
    ...(votes?.items ?? [])
      .filter((v) => v.closesAt && Date.parse(v.closesAt) - now <= 7 * DAY)
      .map((v) => ({
        key: `vote-${v.votingSessionId}`,
        at: new Date(v.closesAt),
        withTime: true,
        title: v.title,
        detail: 'Biểu quyết kết thúc',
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

  const expiringCount = totalOf(expiring7);
  const plan = canOpen(tenantPaths.subscription);
  return (
    <OverviewBoard
      main={
        <>
          {billing !== undefined ? (
            <OverviewMoney
              title="Đã thu tháng này"
              action={{ label: 'Xem hóa đơn', to: '/association/billing' }}
              caption="Tiền hiệp hội đã thu theo tháng"
              note="Hội phí và phí sự kiện, chưa trừ khoản đã ghi nhận hoàn."
              delta={monthChange(thisMonth ?? 0, lastMonth)}
              categories={months.map((m) => `T${m.month}/${String(m.year).slice(2)}`)}
              series={[{ key: 'collected', label: 'Đã thu', values: collected }]}
              format={formatVnd}
              pending={billing ? undefined : 'Đang tải số tiền đã thu…'}
            />
          ) : null}
          <OverviewAgenda
            title="Lịch sắp tới"
            items={dated}
            empty={
              upcoming === null
                ? 'Đang tải lịch…'
                : events && upcoming === undefined
                  ? 'Chưa xem được sự kiện.'
                  : 'Chưa có sự kiện hay hạn nào sắp tới.'
            }
            action={
              events ? { label: 'Tất cả sự kiện', to: '/association/community/events' } : undefined
            }
          />
        </>
      }
      side={
        <>
          <OverviewTodoList
            title="Việc cần làm"
            items={todos}
            empty="Không có việc nào đang chờ bạn."
          />
          {members ? (
            <OverviewTile
              title="Hội viên"
              action={{ label: 'Xem hội viên', to: '/association/memberships' }}
            >
              <OverviewFigure
                value={shown(totalOf(activeMembers), (v) => v.toLocaleString('vi-VN'))}
                unit="đang hoạt động"
                hint={
                  typeof expiringCount !== 'number'
                    ? undefined
                    : expiringCount > 0
                      ? `${expiringCount} hội viên hết hạn trong 7 ngày tới`
                      : 'Không ai hết hạn trong 7 ngày tới'
                }
              />
            </OverviewTile>
          ) : null}
          {plan ? <PlanTile tenantId={tenantId} /> : null}
        </>
      }
    />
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
    <div className="mx-auto w-full max-w-[1280px] pb-6">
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
