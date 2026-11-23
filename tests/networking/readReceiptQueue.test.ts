import { expect, test, vi } from 'vitest';
import { ReadReceiptQueue } from '@/features/networking/model/readReceiptQueue';

const flush = async () => {
  for (let i = 0; i < 8; i++) await Promise.resolve();
};

test('thirty unread messages drain with at most three in flight, including later pages', async () => {
  const release: (() => void)[] = [];
  const send = vi.fn(() => new Promise<void>((resolve) => release.push(resolve)));
  const queue = new ReadReceiptQueue(send);
  const ids = Array.from({ length: 30 }, (_, i) => String(i));
  queue.add(ids);
  queue.add(ids);
  await flush();
  expect(send).toHaveBeenCalledTimes(3);
  for (let i = 0; i < 10; i++) {
    release.splice(0).forEach((done) => done());
    await flush();
    expect(release.length).toBeLessThanOrEqual(3);
  }
  expect(send).toHaveBeenCalledTimes(30);
  queue.add(ids);
  await flush();
  expect(send).toHaveBeenCalledTimes(30);
  queue.dispose();
});

test('failure can retry on refresh; disposing cancels active calls and discards unsent receipts', async () => {
  const send = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined);
  const queue = new ReadReceiptQueue(send);
  queue.add(['a']);
  await flush();
  queue.add(['a']);
  await flush();
  expect(send).toHaveBeenCalledTimes(2);
  queue.dispose();
  queue.add(['b']);
  expect(send).toHaveBeenCalledTimes(2);
  const blocked = vi.fn(() => new Promise<void>(() => {}));
  const old = new ReadReceiptQueue(blocked);
  old.add(['1', '2', '3', '4']);
  await flush();
  old.dispose();
  expect(blocked).toHaveBeenCalledTimes(3);
  expect(
    blocked.mock.calls.every((args) => (args as unknown as [string, AbortSignal])[1].aborted),
  ).toBe(true);
});
