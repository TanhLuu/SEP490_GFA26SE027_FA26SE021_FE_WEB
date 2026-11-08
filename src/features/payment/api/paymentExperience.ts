import { apiRequest } from '@/core/api/httpClient';
import { createWebStore, type KeyValueStore } from '@/core/storage';
import { normalizeError } from '@/core/errors';
import { PaymentAttemptStore, paymentAttemptFinished } from '@/features/platform';
import { row, rows, type Row } from '@/shared/types/records';

export const BILLING_API = '/billing-payment/api/billing';
export const billingScope = (type: 'COMPANY' | 'TENANT', id: string) => ({
  iamScopeType: type,
  iamScopeId: id,
});
export interface PaymentSnapshot {
  member?: Row;
  purchase?: Row;
  package?: Row;
  invoice?: Row;
  notice?: string;
  attempt?: Row;
  result?: Row;
  payUrl?: string;
  transactions: Row[];
  receipts: Row[];
  total: number;
  page: number;
  busy: boolean;
  error?: ReturnType<typeof normalizeError>;
}
export type PaymentRequest = typeof apiRequest;
// References only (no tokens, provider URL, amount, or credentials). Survives closing the tab.
const paymentAttemptStore = createWebStore(() => window.localStorage);
/** Stores only request/intent references. Never trusts a provider return URL as payment evidence. */
export class PaymentExperience {
  private state: PaymentSnapshot = {
    transactions: [],
    receipts: [],
    total: 0,
    page: 1,
    busy: false,
  };
  private listeners = new Set<() => void>();
  constructor(
    private accountId: string,
    private companyId: string,
    private membershipId: string,
    private transport: PaymentRequest = apiRequest,
    private storage: KeyValueStore = paymentAttemptStore,
  ) {}
  private request<T>(path: string, options: Parameters<PaymentRequest>[1] = {}): Promise<T> {
    return this.transport<T>(path, { ...options, authenticated: true });
  }
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  getSnapshot = () => this.state;
  private update(next: Partial<PaymentSnapshot>) {
    this.state = { ...this.state, ...next };
    this.listeners.forEach((listener) => listener());
  }
  private attempts() {
    return new PaymentAttemptStore(
      this.storage,
      (invoice) => `bizconnect.payment.${this.accountId}.${invoice}`,
    );
  }
  private read(invoiceId: string): Row | undefined {
    const attempt = this.attempts().current(invoiceId);
    return attempt ? { ...attempt } : undefined;
  }
  private save(invoiceId: string, attempt: Row) {
    this.attempts().save(invoiceId, {
      clientRequestId: String(attempt.clientRequestId),
      paymentIntentId:
        typeof attempt.paymentIntentId === 'string' ? attempt.paymentIntentId : undefined,
    });
  }
  private query() {
    return billingScope('COMPANY', this.companyId);
  }
  private async snapshot(page = 1, reconcile = true): Promise<void> {
    const member = await this.request<Row>(
      `/company-membership/api/companies/${this.companyId}/memberships/${this.membershipId}`,
    );
    const purchases = await this.request<Row[]>(
      `/company-membership/api/companies/${this.companyId}/memberships/${this.membershipId}/package-subscriptions`,
    );
    const terms = purchases.map((item) => row(item.subscription));
    const pending = terms.find((item) => item.status === 'PENDING');
    const linked = terms.find((item) => item.billingInvoiceId === member.billingInvoiceId);
    // A historical paid/void purchase is never a new checkout. Retain only the
    // legacy unpaid membership invoice when no subscription record describes it.
    const selected = pending;
    const invoiceId = (
      pending
        ? pending.billingInvoiceId
        : member.status === 'PENDING_FEE' && !linked
          ? member.billingInvoiceId
          : null
    ) as string | null;
    member.paymentInvoiceId = invoiceId;
    member.paymentPending = !!invoiceId;
    const packageVersion = purchases.find(
      (item) => row(item.subscription) === selected,
    )?.packageVersion;
    const selectedPackage = packageVersion ? row(packageVersion) : undefined;
    if (!invoiceId) {
      for (const term of terms) {
        if (term.status === 'VOID' && typeof term.billingInvoiceId === 'string')
          this.attempts().finish(term.billingInvoiceId);
      }
      this.update({
        member,
        purchase: selected,
        package: selectedPackage,
        invoice: undefined,
        attempt: undefined,
        result: undefined,
        payUrl: undefined,
        transactions: [],
        receipts: [],
        total: 0,
        page,
      });
      return;
    }
    let attempt = this.read(invoiceId);
    const result = attempt?.paymentIntentId
      ? await this.request<Row>(`${BILLING_API}/payment-intents/${attempt.paymentIntentId}`, {
          query: this.query(),
        })
      : undefined;
    const intent = result ? row(result.intent) : {};
    const invoice = result
      ? row(result.invoice)
      : await this.request<Row>(`${BILLING_API}/invoices/${invoiceId}/checkout-summary`, {
          query: this.query(),
        });
    if (
      reconcile &&
      ['VOID', 'PAID'].includes(String(invoice.status)) &&
      selected?.status === 'PENDING' &&
      selected.subscriptionId
    ) {
      const reconciled = await this.request<Row>(
        `/company-membership/api/companies/${this.companyId}/memberships/${this.membershipId}/package-subscriptions/${selected.subscriptionId}/reconcile`,
        { method: 'POST', replayOnUnauthorized: false },
      );
      this.attempts().finish(invoiceId);
      if (row(reconciled?.subscription ?? {}).status === 'PAID')
        this.update({
          notice: 'Đã thanh toán và cập nhật gói hội viên. Xem giao dịch tại Lịch sử thanh toán.',
        });
      return this.snapshot(page, false);
    }
    const terminal = ['FAILED', 'CANCELLED', 'EXPIRED'].includes(String(intent.status));
    if (paymentAttemptFinished(intent, String(invoice.status))) {
      this.attempts().finish(invoiceId);
      attempt = undefined;
    }
    if (invoice.status === 'PAID' || invoice.status === 'VOID') member.paymentPending = false;
    const [transactions, receipts] = await Promise.all([
      this.request<Row>(`${BILLING_API}/invoices/${invoiceId}/transactions`, {
        query: { ...this.query(), pageNumber: page, pageSize: 20 },
      }),
      this.request<Row[]>(`${BILLING_API}/invoices/${invoiceId}/receipts`, { query: this.query() }),
    ]);
    this.update({
      member,
      purchase: selected,
      notice: pending ? undefined : this.state.notice,
      package: selectedPackage,
      invoice,
      attempt,
      result,
      transactions: rows(transactions.items),
      receipts,
      total: Number(transactions.total),
      page,
      ...(terminal ||
      invoice.status === 'PAID' ||
      invoice.status === 'VOID' ||
      this.state.member?.paymentInvoiceId !== invoiceId
        ? { payUrl: undefined }
        : {}),
    });
  }
  private async run(action: () => Promise<void>) {
    if (this.state.busy) return;
    this.update({ busy: true, error: undefined });
    try {
      await action();
    } catch (error) {
      this.update({ error: normalizeError(error) });
    } finally {
      this.update({ busy: false });
    }
  }
  reload = (page = 1) => this.run(() => this.snapshot(page));
  launch = (recover = false) =>
    this.run(async () => {
      const member = this.state.member;
      if (!member?.paymentInvoiceId || !member.paymentPending) return;
      const invoiceId = String(member.paymentInvoiceId);
      const known = this.read(invoiceId);
      if (known && !recover) {
        this.update({ attempt: known });
        return;
      }
      if (recover && !known) return;
      const attempt = known ?? { clientRequestId: crypto.randomUUID() };
      this.save(invoiceId, attempt);
      this.update({ attempt, payUrl: undefined });
      const result = await this.request<Row>(
        `${BILLING_API}/invoices/${invoiceId}/payment-intents`,
        {
          method: 'POST',
          body: {
            clientRequestId: attempt.clientRequestId,
            returnOrigin: window.location.origin,
            returnPath: `/business/payments/membership/${this.membershipId}`,
          },
          query: this.query(),
          replayOnUnauthorized: false,
        },
      );
      const intent = row(result.intent);
      const saved = {
        ...attempt,
        clientRequestId: intent.clientRequestId ?? attempt.clientRequestId,
        paymentIntentId: intent.paymentIntentId,
      };
      this.save(invoiceId, saved);
      this.update({
        attempt: saved,
        payUrl: typeof result.payUrl === 'string' ? result.payUrl : undefined,
      });
      await this.snapshot();
    });
  refresh = () =>
    this.run(async () => {
      if (!this.state.attempt?.paymentIntentId) return;
      await this.request(
        `${BILLING_API}/payment-intents/${this.state.attempt.paymentIntentId}/refresh`,
        { method: 'POST', query: this.query(), replayOnUnauthorized: false },
      );
      await this.snapshot();
    });
  cancel = () =>
    this.run(async () => {
      const purchase = this.state.purchase;
      if (!purchase?.subscriptionId || purchase.status !== 'PENDING') return;
      await this.request(
        `/company-membership/api/companies/${this.companyId}/memberships/${this.membershipId}/package-subscriptions/${purchase.subscriptionId}/cancel`,
        {
          method: 'POST',
          body: {},
          replayOnUnauthorized: false,
        },
      );
      const invoiceId = this.state.member?.paymentInvoiceId;
      if (invoiceId) this.attempts().finish(String(invoiceId));
      this.update({
        payUrl: undefined,
        attempt: undefined,
        result: undefined,
        notice: 'Đã hủy yêu cầu mua gói. Bạn có thể chọn gói khác bên dưới.',
      });
      await this.snapshot();
    });
}
