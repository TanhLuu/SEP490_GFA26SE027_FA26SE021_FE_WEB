import { useAuth, useAuthSession } from '@/core/auth';
import { RecoveryCodesPanel } from './RecoveryCodesPanel';

/** Keeps the user on the authenticated destination while presenting newly issued one-time codes. */
export function RecoveryCodesNotice() {
  const { recoveryCodes } = useAuth();
  const session = useAuthSession();

  if (!recoveryCodes) return null;

  return (
    <aside className="fixed bottom-4 right-4 z-50 max-h-[calc(100vh-2rem)] w-[min(32rem,calc(100vw-2rem))] overflow-y-auto rounded-xl border border-border bg-surface p-5 shadow-xl">
      <section aria-labelledby="recovery-codes-title" aria-live="polite">
        <h2 id="recovery-codes-title" className="mb-4 text-heading font-semibold text-fg">
          Đăng nhập thành công — lưu mã khôi phục
        </h2>
        <RecoveryCodesPanel
          codes={recoveryCodes}
          onContinue={() => session.dismissRecoveryCodes()}
          continuing={false}
        />
      </section>
    </aside>
  );
}
