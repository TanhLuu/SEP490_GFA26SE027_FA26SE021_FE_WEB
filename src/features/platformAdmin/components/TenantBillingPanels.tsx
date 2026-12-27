import { loadAllPages } from '@/shared/loadAllPages';
import { TableRow } from '@/shared/ui/TableRow';
import { InvoicePaymentAttempts, TenantPayoutPanel, invoiceBadge } from '@/features/payment';
import { SupportSubscriptionDetail } from '@/features/support';
import { useCallback, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  Button,
  ConfirmDialog,
  ErrorBlock,
  FormDialog,
  Icon,
  LoadingBlock,
  Pagination,
  StatusBadge,
  buttonClassName,
} from '@/shared/ui';
import { ScrollPanel } from '@/shared/ui/ScrollPanel';
import { LIST_TD, LIST_TH } from '@/shared/ui/ListToolbar';
import { formatDate, formatDateTime } from '@/shared/utils/formatDateTime';
import { formatVnd } from '@/shared/utils/formatMoney';
import { shortInvoiceCode } from '@/shared/utils/invoiceCode';
import {
  billingApi,
  platformApi,
  billingPeriodUnit,
  subscriptionStatus,
  platformErrorMessage,
  useResourceAction,
} from '@/features/platform';
import type { BillingInvoice, Subscription, SubscriptionOperation } from '@/features/platform';

const OPERATION: Record<SubscriptionOperation, string> = {
  INITIAL: 'Mua lần đầu',
  RENEW: 'Gia hạn',
  CHANGE_PLAN: 'Đổi gói',
};

const price = (term: Subscription) =>
  `${formatVnd(term.planVersion.priceAmount)} / ${billingPeriodUnit(term.planVersion.billingPeriod)}`;

/** Label/value tiles at the top of the term dialog. */
function Facts({ items }: { items: readonly [string, ReactNode][] }) {
  return (
    <div className="grid grid-cols-2 gap-3 rounded-[12px] bg-subtle p-3 sm:grid-cols-3">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <p className="text-xs text-fg-secondary">{label}</p>
          <div className="mt-0.5 text-sm font-semibold text-fg tabular-nums">{value}</div>
        </div>
      ))}
    </div>
  );
}

/**
 * One subscription term, whatever its state: what was bought, when, and its invoice with every
 * payment attempt. Cancelled terms open the same way as paid ones.
 */
function TermDialog({
  term,
  plan,
  invoice,
  tenantId,
  onClose,
  onCancelled,
}: {
  term: Subscription;
  plan: string;
  invoice: BillingInvoice | undefined;
  tenantId: string;
  onClose: () => void;
  onCancelled: () => void;
}) {
  const invoiceId = invoice?.invoiceId ?? term.billingInvoiceId;
  const [confirming, setConfirming] = useState(false);
  const cancel = useResourceAction(onCancelled);
  const unpaid = term.status === 'PENDING_PAYMENT' && !term.paymentVerified;
  if (confirming)
    return (
      <ConfirmDialog
        open
        title="Hủy yêu cầu mua gói thay hiệp hội?"
        description="Hóa đơn chưa thanh toán và liên kết thanh toán bị đóng. Gói đang dùng của hiệp hội không đổi. Không hủy được khi tiền đã về."
        confirmLabel="Hủy yêu cầu"
        busy={cancel.pending}
        onCancel={() => {
          setConfirming(false);
          cancel.setFeedback(null);
        }}
        onConfirm={() =>
          void cancel
            .execute((signal) =>
              platformApi.cancelSubscriptionForAssociation(tenantId, term.subscriptionId, signal),
            )
            .then((done) => {
              if (done) onClose();
            })
        }
      >
        {cancel.feedback ? <Alert tone="danger">{cancel.feedback.message}</Alert> : null}
      </ConfirmDialog>
    );
  return (
    <FormDialog
      open
      size="lg"
      title={`${OPERATION[term.operation] ?? 'Kỳ đăng ký'} · ${plan} v${term.planVersion.versionNo}`}
      description={`${formatDate(term.startsAt)} – ${formatDate(term.endsAt)} · ${price(term)}`}
      onClose={onClose}
      footer={
        <div className="flex justify-between gap-2">
          {invoiceId ? (
            <Link
              to={`/admin/finance/invoices/${invoiceId}`}
              className={buttonClassName('outline')}
            >
              Mở trang hóa đơn
            </Link>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            {unpaid ? (
              <Button variant="danger" onClick={() => setConfirming(true)}>
                Hủy yêu cầu
              </Button>
            ) : null}
            <Button onClick={onClose}>Đóng</Button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        <section aria-label="Kỳ đăng ký" className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold! text-fg">Kỳ đăng ký</h3>
          <Facts
            items={[
              [
                'Trạng thái',
                <StatusBadge
                  key="term"
                  {...subscriptionStatus(term.status, term.paymentVerified, term.operation)}
                />,
              ],
              ['Tạo lúc', formatDateTime(term.createdAt) ?? '—'],
              [
                term.cancelledAt ? 'Hủy lúc' : 'Thanh toán',
                term.cancelledAt
                  ? (formatDateTime(term.cancelledAt) ?? '—')
                  : term.paymentVerified
                    ? '✓ Đã xác nhận'
                    : 'Chưa xác nhận',
              ],
            ]}
          />
        </section>

        <section aria-label="Hóa đơn" className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold! text-fg">Hóa đơn</h3>
          {invoice ? (
            <Facts
              items={[
                [
                  'Số hóa đơn',
                  <span
                    key="no"
                    className="block truncate font-mono text-xs"
                    title={invoice.invoiceNumber}
                  >
                    {shortInvoiceCode(invoice.invoiceNumber)}
                  </span>,
                ],
                ['Số tiền', formatVnd(invoice.totalAmount)],
                ['Đã thu', formatVnd(invoice.paidAmount)],
                ['Hạn thanh toán', formatDateTime(invoice.dueAt) ?? '—'],
                ['Trạng thái', <StatusBadge key="invoice" {...invoiceBadge(invoice)} />],
              ]}
            />
          ) : !invoiceId ? (
            <p className="text-sm text-fg-secondary">
              Kỳ này chưa có hóa đơn: hiệp hội chưa tiến hành thanh toán trước khi kỳ bị hủy.
            </p>
          ) : null}
        </section>

        {invoiceId ? (
          <section aria-label="Các lần thanh toán" className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold! text-fg">Các lần thanh toán</h3>
            <InvoicePaymentAttempts invoiceId={invoiceId} scopeType="PLATFORM" bare />
          </section>
        ) : null}
      </div>
    </FormDialog>
  );
}

/**
 * Plans and payments of one association. Every purchase, renewal or plan change creates a
 * subscription term and its platform-fee invoice, so each term is shown with its own invoice.
 */
export function TenantBillingTab({
  tenantId,
  subscriptionId,
  onChanged,
}: {
  tenantId: string;
  /** Opened from a support request about one term. */
  subscriptionId?: string | null;
  /** A purchase was cancelled here: the association's own data changed too. */
  onChanged?: () => void;
}) {
  const [page, setPage] = useState(1);
  const [showCancelled, setShowCancelled] = useState(false);
  const [openTerm, setOpenTerm] = useState<Subscription | null>(null);
  const termsLoader = useCallback(
    (signal: AbortSignal) =>
      loadAllPages((number) =>
        platformApi.adminTenantSubscriptions(tenantId, { page: number, pageSize: 100 }, signal),
      ),
    [tenantId],
  );
  const terms = useAsyncResource(termsLoader);
  const invoicesLoader = useCallback(
    (signal: AbortSignal) =>
      billingApi.subscriptionInvoices({ iamScopeType: 'PLATFORM' }, tenantId, undefined, signal),
    [tenantId],
  );
  const invoices = useAsyncResource(invoicesLoader);
  const plansLoader = useCallback(
    (signal: AbortSignal) => platformApi.adminPlans(undefined, signal),
    [],
  );
  const plans = useAsyncResource(plansLoader);

  const planName = (term: Subscription) =>
    plans.data?.find((plan) => plan.planId === term.planVersion.planId)?.name ?? 'Gói';
  const invoiceOf = (term: Subscription) =>
    invoices.data?.items.find((invoice) => invoice.invoiceId === term.billingInvoiceId);
  const items = [...(terms.data ?? [])].sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
  const active = items.find((term) => term.status === 'ACTIVE');
  const cancelledCount = items.filter((term) => term.status === 'CANCELLED').length;
  const visible = showCancelled ? items : items.filter((term) => term.status !== 'CANCELLED');
  const totalPages = Math.ceil(visible.length / 10);
  const currentPage = Math.min(page, Math.max(1, totalPages));
  const shownTerms = visible.slice((currentPage - 1) * 10, currentPage * 10);

  return (
    <div className="grid gap-4 lg:h-full lg:grid-cols-[20rem_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-4 lg:min-h-0 lg:overflow-y-auto lg:[scrollbar-width:thin]">
        {subscriptionId ? (
          <SupportSubscriptionDetail tenantId={tenantId} subscriptionId={subscriptionId} />
        ) : null}
        <ScrollPanel title="Gói đang dùng" className="shrink-0">
          {!terms.data ? (
            <LoadingBlock rows={2} />
          ) : active ? (
            <div className="flex flex-col gap-3">
              <div>
                <p className="text-base font-semibold text-fg">
                  {planName(active)} · v{active.planVersion.versionNo}
                </p>
                <p className="text-sm text-fg-secondary tabular-nums">{price(active)}</p>
              </div>
              <dl className="grid gap-2.5 text-sm">
                <div className="border-0! py-0!">
                  <dt className="mb-0! text-xs text-fg-secondary">Hiệu lực</dt>
                  <dd className="font-medium tabular-nums">
                    {formatDate(active.startsAt)} – {formatDate(active.endsAt)}
                  </dd>
                </div>
                <div className="border-0! py-0!">
                  <dt className="mb-0! text-xs text-fg-secondary">Thanh toán</dt>
                  <dd className={active.paymentVerified ? 'text-success' : 'text-fg-muted'}>
                    {active.paymentVerified ? '✓ Đã xác nhận' : 'Chưa xác nhận'}
                  </dd>
                </div>
              </dl>
            </div>
          ) : (
            <p className="text-sm text-fg-secondary">Hiệp hội chưa có kỳ đăng ký đang hiệu lực.</p>
          )}
        </ScrollPanel>
        <TenantPayoutPanel tenantId={tenantId} />
        <p className="px-1 text-xs leading-5 text-fg-muted">
          Mỗi lần hiệp hội mua, gia hạn hoặc đổi gói sẽ tạo một kỳ đăng ký kèm một hóa đơn. Kỳ chưa
          được thanh toán sẽ bị hủy. Bấm vào một kỳ để xem chi tiết.
        </p>
      </div>

      <ScrollPanel
        title="Lịch sử đăng ký & thanh toán"
        description={
          terms.data
            ? `${visible.length.toLocaleString('vi-VN')} kỳ đăng ký, mới nhất ở trên`
            : undefined
        }
        actions={
          cancelledCount > 0 ? (
            <button
              type="button"
              aria-pressed={showCancelled}
              onClick={() => {
                setPage(1);
                setShowCancelled((value) => !value);
              }}
              className="inline-flex h-9 items-center gap-2 rounded-[10px] border border-border px-3 text-[13px] font-medium text-fg-secondary hover:bg-subtle"
            >
              <span
                aria-hidden="true"
                className={`grid size-4 place-items-center rounded border ${
                  showCancelled
                    ? 'border-primary bg-primary text-fg-on-action'
                    : 'border-border-strong'
                }`}
              >
                {showCancelled ? <Icon name="check" className="h-3 w-3" /> : null}
              </span>
              Hiện kỳ đã hủy ({cancelledCount})
            </button>
          ) : null
        }
        bodyClassName="p-0"
      >
        {terms.status === 'error' && !terms.data ? (
          <ErrorBlock
            error={terms.error}
            message={platformErrorMessage(terms.error)}
            onRetry={terms.reload}
          />
        ) : !terms.data ? (
          <LoadingBlock rows={3} />
        ) : items.length === 0 ? (
          <p className="px-5 py-6 text-sm text-fg-secondary">Chưa có kỳ đăng ký nào.</p>
        ) : (
          <>
            {invoices.status === 'error' && !invoices.data ? (
              <p className="border-b border-border px-5 py-2.5 text-[13px] text-warning">
                Hệ thống thanh toán tạm thời không khả dụng; chưa hiện được hóa đơn.
              </p>
            ) : null}
            <table className="stack-table w-full table-fixed border-collapse text-left">
              <caption className="sr-only">Các kỳ đăng ký và hóa đơn</caption>
              <colgroup>
                <col className="w-[36%]" />
                <col className="w-[21%]" />
                <col className="w-[20%]" />
                <col className="w-[17%]" />
                <col className="w-[6%]" />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col" className={LIST_TH}>
                    Kỳ đăng ký
                  </th>
                  <th scope="col" className={LIST_TH}>
                    Giá
                  </th>
                  <th scope="col" className={LIST_TH}>
                    Hóa đơn
                  </th>
                  <th scope="col" className={LIST_TH}>
                    Trạng thái
                  </th>
                  <th scope="col" className={LIST_TH}>
                    <span className="sr-only">Chi tiết</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {shownTerms.length === 0 ? (
                  <tr>
                    <td colSpan={5} className={`${LIST_TD} text-fg-secondary`}>
                      Trang này chỉ có các kỳ đã hủy.
                    </td>
                  </tr>
                ) : null}
                {shownTerms.map((term) => {
                  const invoice = invoiceOf(term);
                  const label = `${OPERATION[term.operation] ?? 'Kỳ đăng ký'} · ${planName(term)} v${term.planVersion.versionNo}`;
                  return (
                    <TableRow
                      key={term.subscriptionId}
                      onOpen={() => setOpenTerm(term)}
                      className={term.status === 'CANCELLED' ? 'text-fg-muted' : ''}
                    >
                      <td className={LIST_TD}>
                        <p className="truncate font-medium">{label}</p>
                        <p className="text-xs text-fg-secondary tabular-nums">
                          {formatDate(term.startsAt)} – {formatDate(term.endsAt)}
                        </p>
                      </td>
                      <td data-label="Giá" className={`${LIST_TD} tabular-nums`}>
                        {price(term)}
                      </td>
                      <td data-label="Hóa đơn" className={LIST_TD}>
                        {!invoices.data ? (
                          '…'
                        ) : invoice ? (
                          <StatusBadge {...invoiceBadge(invoice)} />
                        ) : (
                          <span className="text-fg-muted">Chưa có</span>
                        )}
                      </td>
                      <td data-label="Trạng thái" className={LIST_TD}>
                        <StatusBadge
                          {...subscriptionStatus(term.status, term.paymentVerified, term.operation)}
                        />
                      </td>
                      <td className={`${LIST_TD} py-1.5 text-right`}>
                        <button
                          type="button"
                          aria-haspopup="dialog"
                          aria-label={`Xem chi tiết: ${label}`}
                          title="Xem chi tiết"
                          onClick={(event) => {
                            event.stopPropagation();
                            setOpenTerm(term);
                          }}
                          className="inline-grid size-8 min-h-8! place-items-center rounded-lg text-fg-secondary hover:bg-subtle hover:text-fg"
                        >
                          <Icon name="chevronRight" className="h-[18px] w-[18px]" />
                        </button>
                      </td>
                    </TableRow>
                  );
                })}
              </tbody>
            </table>
            {totalPages > 1 ? (
              <div className="border-t border-border">
                <Pagination
                  page={currentPage}
                  totalPages={totalPages}
                  totalCount={visible.length}
                  onPageChange={setPage}
                />
              </div>
            ) : null}
          </>
        )}
      </ScrollPanel>
      {openTerm ? (
        <TermDialog
          term={openTerm}
          plan={planName(openTerm)}
          invoice={invoiceOf(openTerm)}
          tenantId={tenantId}
          onClose={() => setOpenTerm(null)}
          onCancelled={() => {
            terms.reload();
            invoices.reload();
            onChanged?.();
          }}
        />
      ) : null}
    </div>
  );
}
