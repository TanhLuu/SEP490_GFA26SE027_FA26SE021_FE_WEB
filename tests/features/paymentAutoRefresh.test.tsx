import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePaymentAutoRefresh } from '@/features/payment/model/usePaymentAutoRefresh';

describe('Payment auto refresh', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });
  it('keeps checking after one minute and refreshes on return to the tab', async () => {
    const refresh = vi.fn();
    const { unmount } = renderHook(() => usePaymentAutoRefresh(refresh));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(75000);
    });
    expect(refresh).toHaveBeenCalledTimes(5);
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });
    expect(refresh).toHaveBeenCalledTimes(6);
    unmount();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30000);
      window.dispatchEvent(new Event('focus'));
    });
    expect(refresh).toHaveBeenCalledTimes(6);
  });
  it('does not overlap a pending check, run while hidden, or run when disabled', async () => {
    let resolve!: () => void;
    const refresh = vi.fn(
      () =>
        new Promise<void>((done) => {
          resolve = done;
        }),
    );
    const { rerender } = renderHook(({ enabled }) => usePaymentAutoRefresh(refresh, { enabled }), {
      initialProps: { enabled: true },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(45000);
    });
    expect(refresh).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolve();
    });
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15000);
    });
    expect(refresh).toHaveBeenCalledTimes(1);
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    rerender({ enabled: false });
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
      await vi.advanceTimersByTimeAsync(15000);
    });
    expect(refresh).toHaveBeenCalledTimes(1);
  });
  it('can refresh on focus during a separate fast polling phase', async () => {
    const refresh = vi.fn();
    renderHook(() => usePaymentAutoRefresh(refresh, { poll: false }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30000);
    });
    expect(refresh).not.toHaveBeenCalled();
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(refresh).toHaveBeenCalledOnce();
  });
});
