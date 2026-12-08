import { normalizeError } from '@/core/errors';
import { platformApi } from '@/features/platform';

/** Plan selection commits before the background worker creates the Billing invoice.
 * Retry only this read: never replay payment creation or a provider refresh.
 */
export async function waitForInitialInvoice(registrationId: string, signal: AbortSignal) {
  for (let attempt = 0; ; attempt += 1) {
    signal.throwIfAborted();
    try {
      return await platformApi.initialInvoice(registrationId, signal);
    } catch (error) {
      // Platform currently maps an invoice not yet present in Billing to 503.
      // Authorization, missing registrations and invalid states must fail immediately.
      if (signal.aborted || normalizeError(error).status !== 503 || attempt >= 11) throw error;
      await new Promise<void>((resolve, reject) => {
        const timer = window.setTimeout(() => {
          signal.removeEventListener('abort', abort);
          resolve();
        }, 5000);
        function abort() {
          window.clearTimeout(timer);
          reject(signal.reason);
        }
        signal.addEventListener('abort', abort, { once: true });
        if (signal.aborted) abort();
      });
    }
  }
}
