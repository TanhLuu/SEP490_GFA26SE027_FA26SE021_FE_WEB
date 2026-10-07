import { apiRequest, iamPath } from '@/core/api';
import type { ScopeType } from '@/core/auth';

export interface InvitationInspection {
  valid: boolean;
  inviteeEmail: string;
  role: { code: string; name: string };
  targetScopeType: ScopeType;
  targetScopeId: string;
  expiresAt: string;
  accountExists: boolean;
}
export interface InvitationAcceptance {
  invitationId: string;
  accountId: string;
  assignmentId: string;
  accountCreated: boolean;
}
export const invitationApi = {
  inspect(token: string, signal?: AbortSignal): Promise<InvitationInspection> {
    return apiRequest(iamPath('/api/access-invitations/inspect'), {
      method: 'POST',
      body: { token },
      signal,
    });
  },
  accept(token: string, signal?: AbortSignal): Promise<InvitationAcceptance> {
    return apiRequest(iamPath('/api/access-invitations/accept'), {
      method: 'POST',
      body: { token },
      authenticated: true,
      signal,
    });
  },
  register(
    token: string,
    displayName: string,
    password: string,
    signal?: AbortSignal,
  ): Promise<InvitationAcceptance> {
    return apiRequest(iamPath('/api/access-invitations/accept/register'), {
      method: 'POST',
      body: { token, displayName, password },
      signal,
    });
  },
};
