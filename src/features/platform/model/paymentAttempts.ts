import { tabSessionStore, type KeyValueStore } from '@/core/storage';
import { PaymentAttemptStore } from '@/features/payment/model/paymentAttempt';

export interface PaymentAttempt {
  clientRequestId: string;
  paymentIntentId: string | null;
  startedAt: string;
}

function createPaymentAttempts(store: KeyValueStore = tabSessionStore) {
  const attempts = new PaymentAttemptStore(store, (key) => 'bizconnect.platform.payment.' + key);
  const view = (key: string): PaymentAttempt | null => {
    const value = attempts.current(key);
    return value
      ? {
          ...value,
          paymentIntentId: value.paymentIntentId ?? null,
          startedAt: value.startedAt ?? new Date().toISOString(),
        }
      : null;
  };
  return {
    current: view,
    begin(key: string): PaymentAttempt | null {
      try {
        attempts.begin(key);
        return view(key);
      } catch {
        return null;
      }
    },
    recordIntent(key: string, id: string, request?: string) {
      attempts.recordIntent(key, id, request);
    },
    finish(key: string) {
      attempts.finish(key);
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
