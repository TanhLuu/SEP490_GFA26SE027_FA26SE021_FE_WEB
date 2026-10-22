import { screen } from '@testing-library/react';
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
});
