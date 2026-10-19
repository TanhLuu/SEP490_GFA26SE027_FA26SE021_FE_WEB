import { apiRequest, b2bPath } from '@/core/api';
export interface PostDisplayPolicy {
  defaultLifetimeDays: number;
  version: number;
  updatedAt?: string | null;
}
export const postPolicyApi = {
  read: (admin = false, signal?: AbortSignal) =>
    apiRequest<PostDisplayPolicy>(
      b2bPath(admin ? '/api/admin/business-post-policy' : '/api/b2b/post-display-policy'),
      { authenticated: true, signal },
    ),
  save: (defaultLifetimeDays: number, expectedVersion: number, signal?: AbortSignal) =>
    apiRequest<PostDisplayPolicy>(b2bPath('/api/admin/business-post-policy'), {
      method: 'PUT',
      authenticated: true,
      signal,
      body: { defaultLifetimeDays, expectedVersion },
    }),
};
