import { PageActionBar } from '@/shared/ui';
import { aiApi, engagementApi } from '@/features/aiAdmin';
import { adminCompanyApi, registrationApi } from '@/features/company';
import { notificationAdminApi, type ConfigurationState } from '@/features/notificationAdmin';
import { financeApi, payoutAccountApi } from '@/features/payment';
import { legalApi, platformApi, tenantChangeApi } from '@/features/platform';
import { supportApi } from '@/features/support';
import {
  OverviewTimeline,
  OverviewTodoList,
  type OverviewDated,
  type OverviewTodo,
} from '@/shared/ui/Overview';
import { formatMoney } from '@/shared/utils/formatMoney';
import { overviewToday } from '@/shared/utils/overviewToday';
import { DAY, activityTime, addDays, isoDay, useOverviewSource } from '../model/overviewSources';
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
  displayName?: string;
  legalName?: string;
  dueAt: string | null;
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
  legalSubmitted: (signal: AbortSignal) => legalApi.queue('SUBMITTED', signal),
  legalOpen: (signal: AbortSignal) => legalApi.queue('OPEN', signal),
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
  providers: (signal: AbortSignal) => aiApi.providers(signal),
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
    providers: useOverviewSource(s.providers),
  };
}

export function AdminHomePage() {
  const d = useAdminOverview();

  const tenantNames = new Map((d.activeTenants?.items ?? []).map((t) => [t.tenantId, t.legalName]));
  const legalDueSoon = d.legalOpen?.filter((row) => within(row.dueAt, 3)) ?? [];
  const companiesDueSoon =
    d.verificationsAwaiting?.items.filter((row) => within(row.dueAt, 3)) ?? [];
  const dueSoonCount =
    d.legalOpen === null || d.verificationsAwaiting === null
      ? null
      : d.legalOpen === undefined && d.verificationsAwaiting === undefined
        ? undefined
        : legalDueSoon.length + companiesDueSoon.length;
  const supportCount = sum(count(d.supportOpen), count(d.supportInProgress));

  const todos: OverviewTodo[] = [
    {
      key: 'due',
      count: dueSoonCount,
      title: 'Sắp bị đình chỉ vì thiếu giấy tờ',
      meta: `Hạn bổ sung trong 3 ngày tới: ${companiesDueSoon.length} doanh nghiệp, ${legalDueSoon.length} hiệp hội`,
      to:
        companiesDueSoon.length >= legalDueSoon.length
          ? '/admin/companies?tab=verification'
          : platformPaths.legalVerifications,
      action: 'Xem danh sách',
      tone: 'urgent',
    },
    {
      key: 'support',
      count: supportCount,
      title: 'Yêu cầu hỗ trợ đang mở',
      meta: 'Hiệp hội và doanh nghiệp đang chờ phản hồi',
      to: platformPaths.support,
      action: 'Phản hồi',
      tone: 'urgent',
    },
    {
      key: 'registrations',
      count: count(d.registrations),
      title: 'Hồ sơ đăng ký doanh nghiệp chờ duyệt',
      to: '/admin/companies?tab=registrations',
      action: 'Duyệt',
      tone: 'normal',
    },
    {
      key: 'verifications',
      count: count(d.verificationsSubmitted),
      title: 'Hồ sơ xác minh doanh nghiệp đã nộp',
      meta: 'Giấy tờ bổ sung hoặc thay đổi thông tin',
      to: '/admin/companies?tab=verification',
      action: 'Duyệt',
      tone: 'normal',
    },
    {
      key: 'legal',
      count: length(d.legalSubmitted),
      title: 'Hồ sơ pháp lý hiệp hội chờ duyệt',
      to: platformPaths.legalVerifications,
      action: 'Duyệt',
      tone: 'normal',
    },
    {
      key: 'changes',
      count: length(d.changes),
      title: 'Yêu cầu thay đổi thông tin hiệp hội',
      meta: 'Thông tin đã xác minh chỉ đổi sau khi bạn duyệt',
      to: platformPaths.tenants,
      action: 'Duyệt',
      tone: 'normal',
    },
    {
      key: 'payouts',
      count: length(d.payouts),
      title: 'Tài khoản nhận tiền chờ duyệt',
      meta: 'Hiệp hội chỉ nhận tiền vào tài khoản đã duyệt',
      to: platformPaths.payoutRequests,
      action: 'Đối chiếu',
      tone: 'calm',
    },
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
              title: `Hóa đơn ${i.invoiceNumber} đến hạn`,
              detail: `${tenantNames.get(i.tenantId) ?? 'Hiệp hội'} · ${formatMoney(i.totalAmount)}`,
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
      detail: row.displayName ?? row.legalName,
      to: '/admin/companies?tab=verification',
    })),
  ];

  const health: { name: string; state: string; ok: boolean }[] = [];
  if (d.providers)
    health.push({
      name: 'Nhà cung cấp AI',
      state: d.providers.some((p) => p.isEnabled)
        ? `${d.providers.filter((p) => p.isEnabled).length} đang bật`
        : 'Chưa bật nhà cung cấp nào',
      ok: d.providers.some((p) => p.isEnabled),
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

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-5 pb-6">
      <PageActionBar>
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-body text-fg-secondary first-letter:uppercase">{overviewToday()}</p>
            <h1 className="text-[24px] leading-8 font-semibold text-fg">Tổng quan nền tảng</h1>
            <p className="mt-1 text-body text-fg-secondary">
              {waiting > 0 ? (
                <>
                  Có <strong className="text-warning">{waiting} việc</strong> đang chờ bạn
                  {typeof dueSoonCount === 'number' && dueSoonCount > 0
                    ? `, trong đó ${dueSoonCount} việc đến hạn trong 3 ngày`
                    : ''}
                  .
                </>
              ) : (
                'Việc cần xử lý và những mốc sắp tới của nền tảng.'
              )}
            </p>
          </div>
        </header>
      </PageActionBar>

      <div className="flex flex-wrap items-start gap-5">
        <div className="min-w-0 flex-[2_1_560px]">
          <OverviewTodoList
            title="Cần xử lý"
            description="Sắp theo mức gấp; bấm để mở thẳng hàng chờ."
            items={todos}
            empty="Không có việc nào đang chờ bạn."
          />
        </div>
        <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-5">
          <OverviewTimeline
            title="Hôm nay & 7 ngày tới"
            items={dated}
            empty="Không có hạn nào trong 7 ngày tới."
          />
          {health.length > 0 ? (
            <section
              aria-label="Tình trạng hệ thống"
              className="rounded-xl border border-border bg-surface px-5 py-4 shadow-card"
            >
              <h2 className="text-title text-fg">Tình trạng hệ thống</h2>
              <ul className="mt-3 flex flex-col gap-2.5">
                {health.map((h) => (
                  <li key={h.name} className="flex items-center justify-between gap-3 text-body">
                    <span className="text-fg-secondary">{h.name}</span>
                    <span
                      className={`inline-flex items-center gap-1.5 text-caption font-semibold ${h.ok ? 'text-success' : 'text-warning'}`}
                    >
                      <span aria-hidden="true" className="h-2 w-2 rounded-full bg-current" />
                      {h.state}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
