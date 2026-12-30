import { PageActionBar } from '@/shared/ui';
import { aiApi, engagementApi } from '@/features/aiAdmin';
import { adminCompanyApi, registrationApi } from '@/features/company';
import { notificationAdminApi, type ConfigurationState } from '@/features/notificationAdmin';
import { financeApi, payoutAccountApi } from '@/features/payment';
import { legalApi, platformApi, tenantChangeApi } from '@/features/platform';
import { supportApi } from '@/features/support';
import {
  OverviewAgenda,
  OverviewBoard,
  OverviewFigure,
  OverviewMoney,
  OverviewTile,
  OverviewTodoList,
  type OverviewDated,
  type OverviewTodo,
} from '@/shared/ui/Overview';
import { formatVnd } from '@/shared/utils/formatMoney';
import { shortInvoiceCode } from '@/shared/utils/invoiceCode';
import { overviewToday } from '@/shared/utils/overviewToday';
import { REVIEW_DAYS } from '@/shared/utils/reviewWait';
import { DAY, activityTime, addDays, isoDay, useOverviewSource } from '../model/overviewSources';
import { loadRevenueTrend, percentChange } from '../model/overviewCharts';
import { platformPaths } from '../platformPaths';

type Page = { items?: unknown[]; total?: number; totalCount?: number };
type FinancePage = {
  items: {
    invoiceId: string;
    invoiceNumber: string;
    tenantId: string;
    totalAmount: number;
    dueAt: string | null;
  }[];
};
type VerificationCase = {
  caseId: string;
  companyDisplayName?: string;
  companyLegalName?: string;
  dueAt: string | null;
  severity?: string | null;
};

const today = () => new Date();
const finance = (query: Record<string, string | number>, signal: AbortSignal) =>
  financeApi.invoices<FinancePage>({ iamScopeType: 'PLATFORM', unlinkedPage: 1, ...query }, signal);

// Module-level loaders keep a stable identity, so each source loads once per visit.
const loaders = {
  activeTenants: (signal: AbortSignal) =>
    platformApi.adminTenants({ page: 1, pageSize: 100, status: 'ACTIVE' }, signal),
  dueInvoices: (signal: AbortSignal) =>
    finance(
      {
        status: 'ISSUED',
        dateField: 'DUE',
        fromDate: isoDay(today()),
        toDate: isoDay(addDays(today(), 7)),
        page: 1,
        pageSize: 20,
      },
      signal,
    ),
  legalSubmitted: (signal: AbortSignal) =>
    legalApi.queue({ status: 'SUBMITTED', page: 1, pageSize: 1 }, signal),
  legalLate: (signal: AbortSignal) =>
    legalApi.queue(
      { status: 'SUBMITTED', reviewOverdue: 'true', page: 1, pageSize: 1 },
      signal,
    ) as Promise<Page>,
  changesLate: (signal: AbortSignal) => tenantChangeApi.queue(null, 'SUBMITTED', signal, true),
  registrationsLate: (signal: AbortSignal) =>
    registrationApi.queue({ reviewOverdue: 'true', page: 1, pageSize: 1 }, signal) as Promise<Page>,
  verificationsLate: (signal: AbortSignal) =>
    adminCompanyApi.cases({ reviewOverdue: 'true', page: 1, pageSize: 1 }, signal) as Promise<Page>,
  legalOpen: async (signal: AbortSignal) => {
    const query = {
      status: 'OPEN' as const,
      pageSize: 100,
      dueBy: new Date(Date.now() + 3 * DAY).toISOString(),
    };
    const first = await legalApi.queue({ ...query, page: 1 }, signal);
    const items = [...first.items];
    for (let page = 2; page <= first.totalPages; page++) {
      const next = await legalApi.queue({ ...query, page }, signal);
      items.push(...next.items);
    }
    return items;
  },
  changes: (signal: AbortSignal) => tenantChangeApi.queue(null, 'SUBMITTED', signal),
  payouts: (signal: AbortSignal) =>
    payoutAccountApi.payoutRequests<unknown[]>({ status: 'PENDING' }, signal),
  registrations: (signal: AbortSignal) =>
    registrationApi.queue({ status: 'SUBMITTED', page: 1, pageSize: 1 }, signal) as Promise<Page>,
  verificationsSubmitted: (signal: AbortSignal) =>
    adminCompanyApi.cases({ status: 'SUBMITTED', page: 1, pageSize: 1 }, signal) as Promise<Page>,
  verificationsAwaiting: (signal: AbortSignal) =>
    adminCompanyApi.cases({ status: 'AWAITING_OWNER', page: 1, pageSize: 100 }, signal) as Promise<{
      items: VerificationCase[];
    }>,
  supportOpen: (signal: AbortSignal) =>
    supportApi.adminSupportRequests({ page: 1, pageSize: 1, status: 'OPEN' }, signal),
  supportInProgress: (signal: AbortSignal) =>
    supportApi.adminSupportRequests({ page: 1, pageSize: 1, status: 'IN_PROGRESS' }, signal),
  email: (signal: AbortSignal) =>
    notificationAdminApi.emailConfiguration<ConfigurationState>(signal),
  schedule: (signal: AbortSignal) => engagementApi.schedule(signal),
  runtime: (signal: AbortSignal) => aiApi.runtime(signal),
  revenue: loadRevenueTrend,
};

const within = (value: string | null | undefined, days: number) =>
  !!value && Date.parse(value) - Date.now() <= days * DAY;
const count = (page: Page | null | undefined) =>
  page === undefined
    ? undefined
    : page === null
      ? null
      : (page.total ?? page.totalCount ?? page.items?.length ?? 0);
const length = (rows: readonly unknown[] | null | undefined) =>
  rows === undefined ? undefined : rows === null ? null : rows.length;
const sum = (...values: (number | null | undefined)[]) =>
  values.some((v) => v === null)
    ? null
    : values.every((v) => v === undefined)
      ? undefined
      : values.reduce<number>((total, v) => total + (v ?? 0), 0);

function useAdminOverview() {
  const s = loaders;
  return {
    activeTenants: useOverviewSource(s.activeTenants),
    dueInvoices: useOverviewSource(s.dueInvoices),
    legalSubmitted: useOverviewSource(s.legalSubmitted),
    legalLate: useOverviewSource(s.legalLate),
    changesLate: useOverviewSource(s.changesLate),
    registrationsLate: useOverviewSource(s.registrationsLate),
    verificationsLate: useOverviewSource(s.verificationsLate),
    legalOpen: useOverviewSource(s.legalOpen),
    changes: useOverviewSource(s.changes),
    payouts: useOverviewSource(s.payouts),
    registrations: useOverviewSource(s.registrations),
    verificationsSubmitted: useOverviewSource(s.verificationsSubmitted),
    verificationsAwaiting: useOverviewSource(s.verificationsAwaiting),
    supportOpen: useOverviewSource(s.supportOpen),
    supportInProgress: useOverviewSource(s.supportInProgress),
    email: useOverviewSource(s.email),
    schedule: useOverviewSource(s.schedule),
    runtime: useOverviewSource(s.runtime),
    revenue: useOverviewSource(s.revenue),
  };
}

export function AdminHomePage() {
  const d = useAdminOverview();

  const tenantNames = new Map((d.activeTenants?.items ?? []).map((t) => [t.tenantId, t.legalName]));
  const legalDueSoon = d.legalOpen ?? [];
  const companiesDueSoon =
    d.verificationsAwaiting?.items.filter((row) => within(row.dueAt, 3)) ?? [];
  // Only mandatory documents suspend; a request for optional ones just closes at its deadline.
  const legalAtRisk = legalDueSoon.filter((row) => row.severity === 'SUSPEND');
  const companiesAtRisk = companiesDueSoon.filter((row) => row.severity === 'SUSPEND');
  const dueSoonCount =
    d.legalOpen === null || d.verificationsAwaiting === null
      ? null
      : d.legalOpen === undefined && d.verificationsAwaiting === undefined
        ? undefined
        : legalAtRisk.length + companiesAtRisk.length;
  const supportCount = sum(count(d.supportOpen), count(d.supportInProgress));
  // Each association with a submitted change, once, with the name the queue reports.
  const changeTenants = new Map(
    (d.changes ?? []).map((view) => [
      view.request.tenantId,
      view.tenantName ?? view.current.displayName,
    ]),
  );
  const changeNames = [...changeTenants.values()];
  const changeWaiting =
    changeNames.slice(0, 2).join(', ') +
    (changeNames.length > 2 ? ` và ${changeNames.length - 2} hiệp hội khác` : '');
  const onlyChangeTenant = changeTenants.size === 1 ? [...changeTenants.keys()][0] : undefined;

  /** A queue where something waited too long is marked urgent and says how many; the queue shows those first. */
  const review = (late: number | null | undefined, meta?: string) =>
    late
      ? {
          urgent: true,
          meta: `${late} hồ sơ quá hạn duyệt (trên ${REVIEW_DAYS} ngày)${meta ? ` · ${meta}` : ''}`,
        }
      : { urgent: false, meta };

  const waitingWork: OverviewTodo[] = [
    {
      key: 'due',
      count: dueSoonCount,
      title: 'Sắp bị đình chỉ vì thiếu giấy tờ',
      meta: `Hạn bổ sung trong 3 ngày tới: ${companiesAtRisk.length} doanh nghiệp, ${legalAtRisk.length} hiệp hội`,
      to:
        companiesAtRisk.length >= legalAtRisk.length
          ? '/admin/companies?tab=verification'
          : platformPaths.legalVerifications,
      action: 'Xem danh sách',
      urgent: true,
    },
    {
      key: 'support',
      count: supportCount,
      title: 'Yêu cầu hỗ trợ đang mở',
      meta: 'Hiệp hội và doanh nghiệp đang chờ phản hồi',
      to: platformPaths.support,
      action: 'Phản hồi',
      urgent: true,
    },
    {
      key: 'registrations',
      count: count(d.registrations),
      title: 'Hồ sơ đăng ký doanh nghiệp chờ duyệt',
      to: '/admin/companies?tab=registrations',
      action: 'Duyệt',
      ...review(count(d.registrationsLate)),
    },
    {
      key: 'verifications',
      count: count(d.verificationsSubmitted),
      title: 'Hồ sơ xác minh doanh nghiệp đã nộp',
      to: '/admin/companies?tab=verification',
      action: 'Duyệt',
      ...review(count(d.verificationsLate), 'Giấy tờ bổ sung hoặc thay đổi thông tin'),
    },
    {
      key: 'legal',
      count: count(d.legalSubmitted),
      title: 'Hồ sơ pháp lý hiệp hội chờ duyệt',
      to: platformPaths.legalVerifications,
      action: 'Duyệt',
      ...review(count(d.legalLate)),
    },
    {
      key: 'changes',
      count: length(d.changes),
      title: 'Yêu cầu thay đổi thông tin hiệp hội',
      // One association waiting: open its change tab; several: the change-request queue.
      to: onlyChangeTenant
        ? `${platformPaths.tenant(onlyChangeTenant)}?tab=changes`
        : platformPaths.changeRequests,
      action: 'Duyệt',
      ...review(
        length(d.changesLate),
        changeWaiting
          ? `Đang chờ: ${changeWaiting}`
          : 'Thông tin đã xác minh chỉ đổi sau khi bạn duyệt',
      ),
    },
    {
      key: 'payouts',
      count: length(d.payouts),
      title: 'Tài khoản nhận tiền chờ duyệt',
      meta: 'Hiệp hội chỉ nhận tiền vào tài khoản đã duyệt',
      to: platformPaths.payoutRequests,
      action: 'Đối chiếu',
    },
  ];
  const todos = [
    ...waitingWork.filter((todo) => todo.urgent),
    ...waitingWork.filter((todo) => !todo.urgent),
  ];
  const waiting = todos.reduce(
    (total, t) => total + (typeof t.count === 'number' ? t.count : 0),
    0,
  );

  const dated: OverviewDated[] = [
    ...(d.activeTenants?.items ?? []).flatMap((t) =>
      t.currentSubscription && within(t.currentSubscription.endsAt, 7)
        ? [
            {
              key: `term-${t.tenantId}`,
              at: new Date(t.currentSubscription.endsAt),
              title: 'Kỳ gói nền tảng hết hạn',
              detail: t.legalName,
              to: platformPaths.tenant(t.tenantId),
            },
          ]
        : [],
    ),
    ...(d.dueInvoices?.items ?? []).flatMap((i) =>
      i.dueAt
        ? [
            {
              key: `invoice-${i.invoiceId}`,
              at: new Date(i.dueAt),
              withTime: true,
              title: `Hóa đơn ${shortInvoiceCode(i.invoiceNumber)} đến hạn`,
              detail: `${tenantNames.get(i.tenantId) ?? 'Hiệp hội'} · ${formatVnd(i.totalAmount)}`,
              to: `/admin/finance/invoices/${encodeURIComponent(i.invoiceId)}`,
            },
          ]
        : [],
    ),
    ...legalDueSoon.map((row) => ({
      key: `legal-${row.verificationId}`,
      at: new Date(row.dueAt ?? 0),
      withTime: true,
      title: 'Hạn bổ sung hồ sơ pháp lý',
      detail: row.tenantName,
      to: platformPaths.legalVerifications,
    })),
    ...companiesDueSoon.map((row) => ({
      key: `company-${row.caseId}`,
      at: new Date(row.dueAt ?? 0),
      withTime: true,
      title: 'Hạn bổ sung giấy tờ doanh nghiệp',
      detail: row.companyDisplayName || row.companyLegalName,
      to: '/admin/companies?tab=verification',
    })),
  ];

  const health: { name: string; state: string; ok: boolean }[] = [];
  if (d.runtime)
    health.push({
      name: 'Cấu hình AI',
      state: d.runtime.configured ? 'Đã cấu hình' : 'Cần bên vận hành kiểm tra',
      ok: d.runtime.configured,
    });
  if (d.email)
    health.push({
      name: 'Gửi email (SMTP)',
      state: d.email.configured ? 'Đã cấu hình' : 'Chưa cấu hình',
      ok: d.email.configured,
    });
  if (d.schedule)
    health.push({
      name: 'Tự phân loại hội viên',
      state: !d.schedule.enabled
        ? 'Đang tắt'
        : d.schedule.lastRunAt
          ? `Chạy lần cuối ${activityTime(d.schedule.lastRunAt)}`
          : 'Chưa chạy lần nào',
      ok: d.schedule.enabled,
    });

  const revenue = d.revenue;
  const monthTotal = (index: number) =>
    revenue ? (revenue.membership[index] ?? 0) + (revenue.events[index] ?? 0) : 0;
  const thisMonth = revenue ? monthTotal(revenue.labels.length - 1) : null;
  const lastMonth = revenue ? monthTotal(revenue.labels.length - 2) : null;
  const loadingValue = (value: number | null | undefined, show: (v: number) => string) =>
    value === undefined ? '—' : value === null ? '…' : show(value);

  return (
    <div className="mx-auto w-full max-w-[1280px] pb-6">
      <PageActionBar>
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-body text-fg-secondary first-letter:uppercase">{overviewToday()}</p>
            <h1 className="text-[24px] leading-8 font-semibold text-fg">Tổng quan nền tảng</h1>
            {waiting > 0 ? (
              <p className="mt-1 text-body text-fg-secondary">
                <strong className="font-semibold text-fg">{waiting} việc</strong> đang chờ bạn
                {typeof dueSoonCount === 'number' && dueSoonCount > 0
                  ? `, ${dueSoonCount} việc đến hạn trong 3 ngày`
                  : ''}
                .
              </p>
            ) : null}
          </div>
        </header>
      </PageActionBar>

      <OverviewBoard
        main={
          <>
            <OverviewMoney
              title="Các hiệp hội thu tháng này"
              action={{ label: 'Chi tiết', to: '/admin/finance/invoices?tab=associations' }}
              caption="Doanh thu của các hiệp hội theo tháng"
              note="Tiền đã thu, chưa trừ khoản đã ghi nhận hoàn."
              delta={percentChange(thisMonth ?? 0, lastMonth ?? 0)}
              categories={revenue?.labels ?? []}
              series={[
                { key: 'membership', label: 'Hội phí', values: revenue?.membership ?? [] },
                { key: 'events', label: 'Phí sự kiện', values: revenue?.events ?? [] },
              ]}
              format={formatVnd}
              pending={
                revenue
                  ? undefined
                  : revenue === null
                    ? 'Đang tải doanh thu…'
                    : 'Chưa đọc được số liệu doanh thu.'
              }
            />
            <OverviewTodoList
              wide
              title="Việc cần xử lý"
              items={todos}
              empty="Không có việc nào đang chờ bạn."
            />
          </>
        }
        side={
          <>
            <OverviewTile
              title="Hiệp hội"
              action={{ label: 'Xem danh sách hiệp hội', to: platformPaths.tenants }}
            >
              <OverviewFigure
                value={loadingValue(
                  d.activeTenants === undefined
                    ? undefined
                    : d.activeTenants === null
                      ? null
                      : d.activeTenants.totalCount,
                  (v) => v.toLocaleString('vi-VN'),
                )}
                unit="đang hoạt động"
              />
            </OverviewTile>
            <OverviewAgenda
              title="Hạn sắp tới"
              items={dated}
              empty="Không có hạn nào trong 7 ngày tới."
            />
            {health.length > 0 ? (
              <OverviewTile title="Hệ thống">
                <ul className="space-y-3 text-body">
                  {health.map((h) => (
                    <li key={h.name} className="flex gap-3">
                      <span
                        aria-hidden="true"
                        className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${h.ok ? 'bg-success' : 'bg-warning'}`}
                      />
                      <span className="min-w-0">
                        <span className="block font-medium text-fg">{h.name}</span>
                        <span className={h.ok ? 'text-fg-secondary' : 'text-warning'}>
                          {h.state}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </OverviewTile>
            ) : null}
          </>
        }
      />
    </div>
  );
}
