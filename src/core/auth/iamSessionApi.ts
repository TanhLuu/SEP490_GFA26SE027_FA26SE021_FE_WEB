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
};

export type IamSessionApi = typeof iamSessionApi;
