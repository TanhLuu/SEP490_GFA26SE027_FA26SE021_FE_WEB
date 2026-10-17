import { tabSessionStore, type KeyValueStore } from '@/core/storage';

const PREFIX = 'bizconnect.platform.payment.';

/** Non-secret identifiers of one logical payment attempt (no amounts, tokens or provider data). */
export interface PaymentAttempt {
  clientRequestId: string;
  paymentIntentId: string | null;
  startedAt: string;
}

function read(store: KeyValueStore, key: string): PaymentAttempt | null {
  const raw = store.get(PREFIX + key);
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<PaymentAttempt>;
    return typeof value.clientRequestId === 'string'
      ? {
          clientRequestId: value.clientRequestId,
          paymentIntentId: typeof value.paymentIntentId === 'string' ? value.paymentIntentId : null,
          startedAt:
            typeof value.startedAt === 'string' ? value.startedAt : new Date().toISOString(),
        }
      : null;
  } catch {
    return null;
  }
}

/**
 * Billing deduplicates payment launches by `clientRequestId`. Keeping the same ID for a logical
 * attempt (across a lost response, a reload or the provider round trip) guarantees a retry returns
 * the existing intent instead of creating a second payment.
 */
function createPaymentAttempts(store: KeyValueStore = tabSessionStore) {
  return {
    current(key: string): PaymentAttempt | null {
      return read(store, key);
    },
    /** Existing attempt, or a new one with a fresh client request ID. */
    begin(key: string): PaymentAttempt | null {
      const existing = read(store, key);
      if (existing) return existing;
      const attempt: PaymentAttempt = {
        clientRequestId: crypto.randomUUID(),
        paymentIntentId: null,
        startedAt: new Date().toISOString(),
      };
      const encoded = JSON.stringify(attempt);
      store.set(PREFIX + key, encoded);
      // Do not launch if a reload/provider round trip would lose the idempotency reference.
      return store.get(PREFIX + key) === encoded ? attempt : null;
    },
    recordIntent(key: string, paymentIntentId: string, clientRequestId?: string): void {
      const existing = read(store, key);
      if (existing)
        store.set(
          PREFIX + key,
          JSON.stringify({
            ...existing,
            paymentIntentId,
            clientRequestId: clientRequestId ?? existing.clientRequestId,
          }),
        );
    },
    /** Only after an authoritative terminal answer (paid, or failed/expired/cancelled intent). */
    finish(key: string): void {
      store.remove(PREFIX + key);
    },
  };
}

export const paymentAttempts = createPaymentAttempts();

/** The provider page must come from the backend and must be HTTPS. */
export function isSafePayUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
}
