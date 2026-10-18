import type { KeyValueStore } from '@/core/storage';

export interface PaymentAttemptReference {
  clientRequestId: string;
  paymentIntentId?: string | null;
  startedAt?: string;
}

export const PAYMENT_STORAGE_ERROR =
  'Không thể lưu mã yêu cầu thanh toán. Cho phép lưu trữ trên trình duyệt trước khi tiếp tục.';

/** Reference-only storage; retry always keeps the id of the unresolved logical payment. */
export class PaymentAttemptStore {
  constructor(
    private storage: KeyValueStore,
    private key: (id: string) => string,
  ) {}
  current(id: string): PaymentAttemptReference | null {
    const raw = this.storage.get(this.key(id));
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as PaymentAttemptReference;
      if (typeof parsed.clientRequestId !== 'string' || !parsed.clientRequestId) throw new Error();
      return {
        clientRequestId: parsed.clientRequestId,
        paymentIntentId: typeof parsed.paymentIntentId === 'string' ? parsed.paymentIntentId : null,
        startedAt: typeof parsed.startedAt === 'string' ? parsed.startedAt : undefined,
      };
    } catch {
      throw new Error(
        'Không đọc được mã thanh toán đã lưu. Kiểm tra giao dịch trước khi tiếp tục.',
      );
    }
  }
  save(id: string, attempt: PaymentAttemptReference) {
    const encoded = JSON.stringify(attempt);
    this.storage.set(this.key(id), encoded);
    if (this.storage.get(this.key(id)) !== encoded) throw new Error(PAYMENT_STORAGE_ERROR);
    return attempt;
  }
  begin(id: string) {
    return (
      this.current(id) ??
      this.save(id, {
        clientRequestId: crypto.randomUUID(),
        startedAt: new Date().toISOString(),
      })
    );
  }
  recordIntent(id: string, paymentIntentId: string, clientRequestId?: string) {
    const attempt = this.current(id);
    if (!attempt) throw new Error(PAYMENT_STORAGE_ERROR);
    return this.save(id, {
      ...attempt,
      paymentIntentId,
      clientRequestId: clientRequestId ?? attempt.clientRequestId,
    });
  }
  finish(id: string) {
    this.storage.remove(this.key(id));
  }
}

export function paymentAttemptFinished(
  intent: { status?: unknown; providerAmountPaid?: unknown },
  invoiceStatus?: string,
) {
  return (
    invoiceStatus === 'PAID' ||
    invoiceStatus === 'VOID' ||
    (['FAILED', 'CANCELLED', 'EXPIRED'].includes(String(intent.status)) &&
      !(Number(intent.providerAmountPaid) > 0))
  );
}

/** A redirect supplies navigation only; Billing remains authoritative for payment results. */
export function safePaymentReturnPath(value: string | null | undefined): string | null {
  if (
    !value ||
    value.length > 300 ||
    !/^\/(business|association)\//.test(value) ||
    value.includes('\\') ||
    [...value].some((c) => c.charCodeAt(0) <= 32 || c.charCodeAt(0) === 127) ||
    /%(?:2f|5c|2e|0[0-9a-f]|1[0-9a-f]|7f)/i.test(value)
  )
    return null;
  const url = new URL(value, 'https://return.invalid');
  if (url.origin !== 'https://return.invalid' || !/^\/(business|association)\//.test(url.pathname))
    return null;
  return value;
}

export function isSupportedPaymentAmount(value: number): boolean {
  return Number.isInteger(value) && value >= 1000 && value <= 50_000_000;
}
