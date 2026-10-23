import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '@tests/helpers/renderApp';
import { installIamServer, signedInHandlers } from '@tests/mocks/iamServer';

describe('Sức khỏe hệ thống SA', () => {
  it('đọc metric qua BE, phân biệt dịch vụ chưa gửi metric với dịch vụ đang chạy', async () => {
    const server = installIamServer({
      ...signedInHandlers(),
      'GET /platform-tenant/api/admin/platform/system-health': () => ({
        status: 200,
        body: {
          checkedAt: '2035-04-01T00:00:00Z',
          services: [
            {
              service: 'gateway',
              reporting: true,
              uptimeSeconds: 3660,
              p95Milliseconds: 123.4,
              errorRate: 0.01,
              lastReportAt: '2035-04-01T00:00:00Z',
            },
            {
              service: 'ai-service',
              reporting: false,
              uptimeSeconds: null,
              p95Milliseconds: null,
              errorRate: null,
              lastReportAt: null,
            },
          ],
        },
      }),
    });
    const storage = createMemoryStore();
    persistedSession(storage);
    renderApp('/admin/system-health', {
      storage,
      accessContext: {
        status: 'resolved',
        role: 'SUPER_ADMIN',
        scopeType: 'PLATFORM',
        scopeId: null,
      },
    });
    expect(await screen.findByText('123,4 ms')).toBeInTheDocument();
    expect(screen.getByText('1%')).toBeInTheDocument();
    expect(screen.getByText('Chưa nhận số liệu mới')).toBeInTheDocument();
    expect(server.requests.some((request) => request.path.includes('9090'))).toBe(false);
  });

  it('vẽ diễn biến có đường ngưỡng, tô đỏ đoạn vượt ngưỡng, giữ chỗ trống và đổi khoảng thời gian', async () => {
    const point = (at: string, p95: number | null, errors: number | null) => ({
      at,
      p95Milliseconds: p95,
      errorRate: errors,
    });
    const server = installIamServer({
      ...signedInHandlers(),
      'GET /platform-tenant/api/admin/platform/system-health': () => ({
        status: 200,
        body: { checkedAt: '2035-04-01T00:00:00Z', services: [] },
      }),
      'GET /platform-tenant/api/admin/platform/system-health/history': () => ({
        status: 200,
        body: {
          range: '24h',
          from: '2035-03-31T00:00:00Z',
          to: '2035-04-01T00:00:00Z',
          stepSeconds: 300,
          p95ThresholdMilliseconds: 500,
          errorRateThreshold: 0.05,
          services: [
            {
              service: 'company-membership-service',
              points: [
                point('2035-03-31T23:45:00Z', 200, 0),
                point('2035-03-31T23:50:00Z', 820, 0.001),
                point('2035-03-31T23:55:00Z', null, null),
                point('2035-04-01T00:00:00Z', 300, 0),
              ],
            },
            {
              service: 'gateway',
              points: [
                point('2035-03-31T23:55:00Z', 100, 0),
                point('2035-04-01T00:00:00Z', 110, 0),
              ],
            },
            {
              service: 'iam-service',
              points: [point('2035-04-01T00:00:00Z', 75, 0)],
            },
            { service: 'notification-service', points: [] },
          ],
        },
      }),
    });
    const storage = createMemoryStore();
    persistedSession(storage);
    renderApp('/admin/system-health', {
      storage,
      accessContext: {
        status: 'resolved',
        role: 'SUPER_ADMIN',
        scopeType: 'PLATFORM',
        scopeId: null,
      },
    });

    // The service that went above 500 ms is shown first; the null sample breaks the line and the
    // lone 300 ms sample after the gap is a dot. Only the chart marks the threshold (no page banner).
    const chart = await screen.findByRole('img', { name: /Độ trễ P95: cao nhất 820 ms/ });
    expect(chart.querySelectorAll('[data-testid="threshold-line"]')).toHaveLength(1);
    expect(chart.querySelectorAll('[data-segment="true"]')).toHaveLength(1);
    expect(chart.querySelectorAll('[data-above="true"]')).toHaveLength(1);
    expect(chart.querySelectorAll('[data-point="isolated"]')).toHaveLength(1);
    expect(screen.getByText('1 mẫu vượt ngưỡng · cao nhất 820 ms')).toBeInTheDocument();
    expect(screen.getByText('Ngưỡng 500 ms')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(
      within(screen.getByRole('group', { name: 'Khoảng thời gian' })).getByText('1 giờ'),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Dịch vụ'), { target: { value: 'gateway' } });
    expect(
      await screen.findByRole('img', { name: /Độ trễ P95: cao nhất 110 ms/ }),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Dịch vụ'), { target: { value: 'iam-service' } });
    const single = await screen.findByRole('img', { name: /Độ trễ P95: cao nhất 75 ms/ });
    expect(single.querySelectorAll('[data-segment="true"]')).toHaveLength(0);
    expect(single.querySelectorAll('[data-point="isolated"]')).toHaveLength(1);

    fireEvent.change(screen.getByLabelText('Dịch vụ'), {
      target: { value: 'notification-service' },
    });
    const empty = await screen.findByRole('img', { name: /Độ trễ P95: chưa có số liệu/ });
    expect(empty.querySelectorAll('[data-segment="true"]')).toHaveLength(0);
    expect(empty.querySelectorAll('[data-point="isolated"]')).toHaveLength(0);

    fireEvent.click(
      within(screen.getByRole('group', { name: 'Khoảng thời gian' })).getByText('7 ngày'),
    );
    await screen.findByRole('img', { name: /Độ trễ P95/ });
    expect(
      server.requests.some(
        (request) =>
          request.path.endsWith('/system-health/history') && request.query.get('range') === '7d',
      ),
    ).toBe(true);
    expect(server.requests.some((request) => request.path.includes('9090'))).toBe(false);
  });
});
