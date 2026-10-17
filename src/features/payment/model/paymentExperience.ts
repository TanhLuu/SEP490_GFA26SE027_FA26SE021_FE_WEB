import { apiRequest } from '@/core/api/httpClient';
import { createWebStore, type KeyValueStore } from '@/core/storage';
import { normalizeError } from '@/core/errors';
import { row, rows, type Row } from '@/shared/types/records';

export const BILLING_API = '/billing-payment/api/billing';
export const billingScope = (type: 'COMPANY' | 'TENANT', id: string) => ({
  iamScopeType: type,
  iamScopeId: id,
});
export interface PaymentSnapshot {
  member?: Row;
  purchase?: Row;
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
  private key(invoiceId: string) {
    return `bizconnect.payment.${this.accountId}.${invoiceId}`;
  }
  private read(invoiceId: string): Row | undefined {
    const value = this.storage.get(this.key(invoiceId));
    try {
      return value ? row(JSON.parse(value)) : undefined;
    } catch {
      throw new Error(
        'Không đọc được mã thanh toán đã lưu. Kiểm tra giao dịch trước khi tiếp tục.',
      );
    }
  }
  private save(invoiceId: string, attempt: Row) {
    const value = JSON.stringify(attempt);
    this.storage.set(this.key(invoiceId), value);
    if (this.storage.get(this.key(invoiceId)) !== value)
      throw new Error('Không thể lưu mã yêu cầu thanh toán. Cho phép lưu trữ trước khi tiếp tục.');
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
    const selected = pending ?? linked ?? (member.status === 'PENDING_FEE' ? terms[0] : undefined);
    const invoiceId = (pending?.billingInvoiceId ??
      member.billingInvoiceId ??
      selected?.billingInvoiceId) as string | null;
    member.paymentInvoiceId = invoiceId;
    member.paymentPending =
      !!pending?.billingInvoiceId ||
      (member.status === 'PENDING_FEE' && !!member.billingInvoiceId && linked?.status !== 'VOID');
    if (!invoiceId) {
      this.update({
        member,
        purchase: selected,
        attempt: undefined,
        result: undefined,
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
    const invoice = result ? row(result.invoice) : {};
    if (
      reconcile &&
      invoice.status === 'VOID' &&
      selected?.status === 'PENDING' &&
      selected.subscriptionId
    ) {
      await this.request(
        `/company-membership/api/companies/${this.companyId}/memberships/${this.membershipId}/package-subscriptions/${selected.subscriptionId}/reconcile`,
        { method: 'POST', replayOnUnauthorized: false },
      );
      return this.snapshot(page, false);
    }
    const terminal = ['FAILED', 'CANCELLED', 'EXPIRED'].includes(String(intent.status));
    if (terminal && !(Number(intent.providerAmountPaid) > 0)) {
      this.storage.remove(this.key(invoiceId));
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
      attempt,
      result,
      transactions: rows(transactions.items),
      receipts,
      total: Number(transactions.total),
      page,
      ...(terminal || invoice.status === 'PAID' || invoice.status === 'VOID'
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
          body: { clientRequestId: attempt.clientRequestId, returnOrigin: window.location.origin },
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
  cancel = (reason: string) =>
    this.run(async () => {
      const purchase = this.state.purchase;
      if (!purchase?.subscriptionId || purchase.status !== 'PENDING') return;
      await this.request(
        `/company-membership/api/companies/${this.companyId}/memberships/${this.membershipId}/package-subscriptions/${purchase.subscriptionId}/cancel`,
        { method: 'POST', body: { reason }, replayOnUnauthorized: false },
      );
      this.update({ payUrl: undefined });
      await this.snapshot();
    });
}
