import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '@/core/errors';
import { insightsApi } from '@/features/insights/api/insightsApi';
import type { EngagementNarrativeJob } from '@/features/insights/model/contracts';
import { useEngagementNarrative } from '@/features/insights/model/useEngagementNarrative';

const account = '11111111-1111-4111-8111-111111111111';
const tenant = '22222222-2222-4222-8222-222222222222';
const company = '33333333-3333-4333-8333-333333333333';
const id = '44444444-4444-4444-8444-444444444444';
const version = '2026-10-15T00:00:00Z:activity-v3';
const key = `bizconnect.engagement-narrative.${account}.${tenant}.${company}`;
const job = (
  status: EngagementNarrativeJob['status'],
  errorCode: string | null = null,
): EngagementNarrativeJob => ({
  jobId: id,
  tenantId: tenant,
  companyId: company,
  status,
  requestedAt: '2026-10-15T00:00:00Z',
  startedAt: null,
  completedAt: null,
  retryAfterSeconds: 2,
  errorCode,
  result:
    status === 'SUCCEEDED'
      ? {
          analysisId: id,
          engagementLevel: 'HIGH',
          rationaleText: 'Doanh nghiệp tham gia tích cực.',
          duplicate: false,
        }
      : null,
});

function mount(
  accountId = account,
  tenantId = tenant,
  companyId = company,
  sourceVersion = version,
) {
  return renderHook(() => useEngagementNarrative(accountId, tenantId, companyId, sourceVersion));
}

describe('Asynchronous engagement explanation', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('accepts queued work without awaiting inference, prevents duplicate POST and polls until successful only', async () => {
    let resolvePost!: (value: EngagementNarrativeJob) => void;
    const queue = vi.spyOn(insightsApi, 'queueNarrative').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvePost = resolve;
        }),
    );
    const read = vi
      .spyOn(insightsApi, 'narrativeJob')
      .mockResolvedValueOnce(job('RUNNING'))
      .mockResolvedValue(job('SUCCEEDED'));
    const view = mount();
    act(() => {
      void view.result.current.explain();
      void view.result.current.explain();
    });
    expect(view.result.current.pending).toBe(true);
    expect(queue).toHaveBeenCalledTimes(1);
    await act(async () => resolvePost(job('QUEUED')));
    expect(view.result.current.pending).toBe(true);
    expect(view.result.current.result).toBeNull();
    expect(read).toHaveBeenCalledTimes(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1999);
    });
    expect(read).toHaveBeenCalledTimes(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(view.result.current.result?.rationaleText).toBe('Doanh nghiệp tham gia tích cực.');
    expect(view.result.current.pending).toBe(false);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000);
    });
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('renders an immediate completed replay without polling', async () => {
    vi.spyOn(insightsApi, 'queueNarrative').mockResolvedValue(job('SUCCEEDED'));
    const read = vi.spyOn(insightsApi, 'narrativeJob');
    const view = mount();
    await act(async () => {
      await view.result.current.explain();
    });
    expect(view.result.current.result?.rationaleText).toBe('Doanh nghiệp tham gia tích cực.');
    expect(read).not.toHaveBeenCalled();
    expect(window.sessionStorage.getItem(key)).not.toContain('Doanh nghiệp');
  });

  it('starts a new request only on an explicit retry after a confirmed failed job', async () => {
    const queue = vi
      .spyOn(insightsApi, 'queueNarrative')
      .mockResolvedValueOnce(job('QUEUED'))
      .mockResolvedValue(job('SUCCEEDED'));
    const read = vi
      .spyOn(insightsApi, 'narrativeJob')
      .mockResolvedValue(job('FAILED', 'AI_PROVIDER_TIMEOUT'));
    const view = mount();
    await act(async () => {
      await view.result.current.explain();
    });
    expect(view.result.current.failed).toBe(true);
    expect(view.result.current.error).toMatch(/quá thời gian chờ/);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000);
    });
    expect(queue).toHaveBeenCalledTimes(1);
    expect(read).toHaveBeenCalledTimes(1);
    await act(async () => {
      await view.result.current.explain();
    });
    expect(queue).toHaveBeenCalledTimes(2);
    expect(queue.mock.calls[1]?.[2]).not.toBe(queue.mock.calls[0]?.[2]);
    expect(view.result.current.error).toBeNull();
  });

  it('retains a lost POST idempotency key across unmount and never auto-submits on remount', async () => {
    const queue = vi
      .spyOn(insightsApi, 'queueNarrative')
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValue(job('SUCCEEDED'));
    const read = vi.spyOn(insightsApi, 'narrativeJob');
    const first = mount();
    await act(async () => {
      await first.result.current.explain();
    });
    const requestId = queue.mock.calls[0]?.[2];
    first.unmount();
    const second = mount();
    expect(queue).toHaveBeenCalledTimes(1);
    expect(read).not.toHaveBeenCalled();
    await act(async () => {
      await second.result.current.explain();
    });
    expect(queue.mock.calls[1]?.[2]).toBe(requestId);
  });

  it('restores only the same account, tenant, company and projection using status GET', async () => {
    window.sessionStorage.setItem(
      key,
      JSON.stringify({ clientRequestId: id, jobId: id, sourceVersion: version }),
    );
    const queue = vi.spyOn(insightsApi, 'queueNarrative');
    const read = vi.spyOn(insightsApi, 'narrativeJob').mockResolvedValue(job('SUCCEEDED'));
    const otherAccount = mount(company);
    const otherTenant = mount(account, company);
    const otherCompany = mount(account, tenant, account);
    const newProjection = mount(account, tenant, company, 'new-version');
    expect(read).not.toHaveBeenCalled();
    otherAccount.unmount();
    otherTenant.unmount();
    otherCompany.unmount();
    newProjection.unmount();
    const restored = mount();
    await act(async () => {});
    expect(read).toHaveBeenCalledWith(tenant, id, expect.any(AbortSignal));
    expect(restored.result.current.result?.rationaleText).toBe('Doanh nghiệp tham gia tích cực.');
    expect(queue).not.toHaveBeenCalled();
  });

  it('aborts an in-flight status request on unmount and cancels further polling', async () => {
    window.sessionStorage.setItem(
      key,
      JSON.stringify({ clientRequestId: id, jobId: id, sourceVersion: version }),
    );
    let currentSignal: AbortSignal | undefined;
    const read = vi
      .spyOn(insightsApi, 'narrativeJob')
      .mockImplementation((_tenant, _job, signal) => {
        currentSignal = signal;
        return new Promise((_, reject) =>
          signal?.addEventListener('abort', () =>
            reject(new DOMException('Aborted', 'AbortError')),
          ),
        );
      });
    const view = mount();
    expect(currentSignal?.aborted).toBe(false);
    view.unmount();
    expect(currentSignal?.aborted).toBe(true);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000);
    });
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('clears a scheduled status poll when leaving the page', async () => {
    window.sessionStorage.setItem(
      key,
      JSON.stringify({ clientRequestId: id, jobId: id, sourceVersion: version }),
    );
    const read = vi.spyOn(insightsApi, 'narrativeJob').mockResolvedValue(job('RUNNING'));
    const view = mount();
    await act(async () => {});
    expect(read).toHaveBeenCalledTimes(1);
    view.unmount();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000);
    });
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('pauses on an ambiguous status error and checks the same job on explicit retry', async () => {
    const queue = vi.spyOn(insightsApi, 'queueNarrative').mockResolvedValue(job('QUEUED'));
    const read = vi
      .spyOn(insightsApi, 'narrativeJob')
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValue(job('SUCCEEDED'));
    const view = mount();
    await act(async () => {
      await view.result.current.explain();
    });
    expect(view.result.current.checking).toBe(true);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000);
    });
    expect(read).toHaveBeenCalledTimes(1);
    await act(async () => {
      await view.result.current.explain();
    });
    expect(queue).toHaveBeenCalledTimes(1);
    expect(read).toHaveBeenCalledTimes(2);
    expect(read.mock.calls.every((call) => call[1] === id)).toBe(true);
    expect(view.result.current.result).not.toBeNull();
  });

  it('rejects a completed response without its explanation and reuses the same request key', async () => {
    const queue = vi
      .spyOn(insightsApi, 'queueNarrative')
      .mockResolvedValueOnce({ ...job('SUCCEEDED'), result: null })
      .mockResolvedValue(job('SUCCEEDED'));
    const view = mount();
    await act(async () => {
      await view.result.current.explain();
    });
    expect(view.result.current.error).toMatch(/chưa nhận được kết quả phân tích hợp lệ/i);
    expect(view.result.current.result).toBeNull();
    expect(view.result.current.pending).toBe(false);
    await act(async () => {
      await view.result.current.explain();
    });
    expect(queue.mock.calls[1]?.[2]).toBe(queue.mock.calls[0]?.[2]);
    expect(view.result.current.result).not.toBeNull();
  });

  it('rejects a different status job and does not show its explanation or keep polling', async () => {
    window.sessionStorage.setItem(
      key,
      JSON.stringify({ clientRequestId: id, jobId: id, sourceVersion: version }),
    );
    const queue = vi.spyOn(insightsApi, 'queueNarrative');
    const read = vi
      .spyOn(insightsApi, 'narrativeJob')
      .mockResolvedValue({ ...job('SUCCEEDED'), jobId: company });
    const view = mount();
    await act(async () => {});
    expect(view.result.current.error).toMatch(/chưa nhận được kết quả phân tích hợp lệ/i);
    expect(view.result.current.result).toBeNull();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000);
    });
    expect(read).toHaveBeenCalledTimes(1);
    expect(queue).not.toHaveBeenCalled();
  });

  it('aborts a pending submission on unmount and restores its key without automatic submission', async () => {
    let signal: AbortSignal | undefined;
    const queue = vi
      .spyOn(insightsApi, 'queueNarrative')
      .mockImplementationOnce((_tenant, _company, _request, currentSignal) => {
        signal = currentSignal;
        return new Promise((_, reject) =>
          currentSignal?.addEventListener('abort', () =>
            reject(new DOMException('Aborted', 'AbortError')),
          ),
        );
      })
      .mockResolvedValue(job('SUCCEEDED'));
    const first = mount();
    act(() => {
      void first.result.current.explain();
    });
    expect(signal?.aborted).toBe(false);
    first.unmount();
    expect(signal?.aborted).toBe(true);
    const second = mount();
    await act(async () => {});
    expect(queue).toHaveBeenCalledTimes(1);
    await act(async () => {
      await second.result.current.explain();
    });
    expect(queue.mock.calls[1]?.[2]).toBe(queue.mock.calls[0]?.[2]);
    expect(second.result.current.result).not.toBeNull();
  });

  it('stops status polling on a permission failure without submitting another job', async () => {
    window.sessionStorage.setItem(
      key,
      JSON.stringify({ clientRequestId: id, jobId: id, sourceVersion: version }),
    );
    const queue = vi.spyOn(insightsApi, 'queueNarrative');
    const read = vi
      .spyOn(insightsApi, 'narrativeJob')
      .mockRejectedValue(new AppError({ category: 'forbidden', status: 403, code: 'FORBIDDEN' }));
    const view = mount();
    await act(async () => {});
    expect(view.result.current.error).toMatch(/quyền/);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000);
    });
    expect(read).toHaveBeenCalledTimes(1);
    expect(queue).not.toHaveBeenCalled();
  });
});
