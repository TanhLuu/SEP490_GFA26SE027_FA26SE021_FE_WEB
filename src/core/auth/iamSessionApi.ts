import { apiRequest, iamPath } from '@/core/api';
import type { AccountProfileDto, EffectivePermissionsDto, ScopeType, TokenPairDto } from './types';

/** IAM endpoints owned by the session lifecycle (refresh, logout, current account context). */
export const iamSessionApi = {
  refresh(refreshToken: string): Promise<TokenPairDto> {
    return apiRequest<TokenPairDto>(iamPath('/api/auth/refresh'), {
      method: 'POST',
      body: { refreshToken },
    });
  },

  logout(): Promise<void> {
    return apiRequest(iamPath('/api/auth/logout'), { method: 'POST', authenticated: true });
  },

  logoutAll(): Promise<void> {
    return apiRequest(iamPath('/api/auth/logout-all'), {
      method: 'POST',
      authenticated: true,
    });
  },

  getMyProfile(signal?: AbortSignal): Promise<AccountProfileDto> {
    return apiRequest<AccountProfileDto>(iamPath('/api/accounts/me'), {
      authenticated: true,
      signal,
    });
  },

  getMyEffectivePermissions(
    scopeType: ScopeType,
    scopeId: string | null,
    signal?: AbortSignal,
  ): Promise<EffectivePermissionsDto> {
    return apiRequest<EffectivePermissionsDto>(iamPath('/api/accounts/me/permissions'), {
      authenticated: true,
      query: { scopeType, scopeId },
      signal,
    });
  },

  /**
   * Self-only Company discovery: IAM derives the Company from the caller's live SYSTEM
   * BUSINESS_OWNER assignment and answers with its effective permissions, or 204 (`null`) when the
   * account has no effective owner context. Takes no account, role or company selector.
   */
  /** IAM derives the active tenant assignment; 204 means no effective tenant context. */
  async getMyTenantAccess(signal?: AbortSignal): Promise<EffectivePermissionsDto | null> {
    const dto = await apiRequest<EffectivePermissionsDto | undefined>(
      iamPath('/api/accounts/me/tenant-access'),
      { authenticated: true, signal },
    );
    return dto ?? null;
  },

  async getMyCompanyAccess(signal?: AbortSignal): Promise<EffectivePermissionsDto | null> {
    const dto = await apiRequest<EffectivePermissionsDto | undefined>(
      iamPath('/api/accounts/me/company-access'),
      { authenticated: true, signal },
    );
    return dto ?? null;
  },
};

export type IamSessionApi = typeof iamSessionApi;
