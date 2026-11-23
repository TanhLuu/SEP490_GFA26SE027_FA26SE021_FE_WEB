import { afterEach, describe, expect, it, vi } from 'vitest';

type ConfigHost = { __BIZCONNECT_CONFIG__?: { tenantBaseDomains?: string } };

describe('appConfig runtime configuration', () => {
  afterEach(() => {
    delete (globalThis as ConfigHost).__BIZCONNECT_CONFIG__;
    vi.resetModules();
  });

  it('uses the base domains written by the web container', async () => {
    (globalThis as ConfigHost).__BIZCONNECT_CONFIG__ = {
      tenantBaseDomains: 'BizConnect.vn, .example.org.',
    };
    const { appConfig } = await import('@/core/config/env');
    expect(appConfig.tenantBaseDomains).toEqual(['bizconnect.vn', 'example.org']);
  });

  it('keeps the build-time value when the runtime file sets nothing', async () => {
    (globalThis as ConfigHost).__BIZCONNECT_CONFIG__ = {};
    const { appConfig } = await import('@/core/config/env');
    expect(appConfig.tenantBaseDomains).not.toContain('bizconnect.vn');
  });
});
