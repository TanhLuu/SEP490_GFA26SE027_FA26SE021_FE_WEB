import { useContext, useEffect, useState } from 'react';
import { useAuth } from '@/core/auth';
import {
  BusinessCommunityContext,
  useBusinessAssociations,
} from '@/features/community/model/scopeContext';
import { b2bOwnerApi } from '../api/b2bApi';
import type { CompanyView } from './contracts';
import { b2bErrorMessage } from './b2bModel';

/**
 * The BUSINESS_OWNER B2B scope: the IAM-resolved Company (company-access) and the association the
 * owner selected among that Company's own memberships. Nothing here is typed in by the user.
 */
export function useOwnerScope() {
  const scope = useContext(BusinessCommunityContext);
  const workspace = useBusinessAssociations();
  const { accessContext } = useAuth();
  const companyId =
    scope?.companyId ??
    (accessContext.status === 'resolved' &&
    accessContext.role === 'BUSINESS_OWNER' &&
    accessContext.scopeType === 'COMPANY'
      ? (accessContext.scopeId ?? '')
      : '');
  const current = scope?.current ?? workspace?.current;
  return { companyId, tenantId: current?.tenantId ?? '', tenantName: current?.name ?? '' };
}

export const describeB2B = (error: unknown) => b2bErrorMessage(error);

const profiles = new Map<string, Promise<CompanyView | null>>();

/** Directory profile visible to this Company in this association (null when not visible). */
function loadProfile(tenantId: string, companyId: string): Promise<CompanyView | null> {
  const key = `${tenantId}|${companyId}`.toLowerCase();
  let pending = profiles.get(key);
  if (!pending) {
    pending = b2bOwnerApi.company(tenantId, companyId).catch(() => {
      profiles.delete(key);
      return null;
    });
    profiles.set(key, pending);
  }
  return pending;
}

/** Forget cached directory names (tests and sign-out). */
export function clearCompanyNames() {
  profiles.clear();
}

/**
 * Company display name from the B2B directory profile the Backend shows this owner. Companies whose
 * profile is not visible here (private, other association) show an unavailable-name label.
 */
export function useCompanyName(
  tenantId: string,
  companyId: string,
  own?: string,
  knownName?: string | null,
): string {
  const [loaded, setLoaded] = useState<{ key: string; name: string | null } | null>(null);
  const isOwn = !!own && own.toLowerCase() === companyId.toLowerCase();
  const key = `${tenantId}|${companyId}`;
  useEffect(() => {
    if (isOwn || knownName) return;
    let active = true;
    void loadProfile(tenantId, companyId).then((profile) => {
      if (active)
        setLoaded({ key: `${tenantId}|${companyId}`, name: profile?.displayName ?? null });
    });
    return () => {
      active = false;
    };
  }, [tenantId, companyId, isOwn, knownName]);
  if (knownName) return knownName;
  if (isOwn) return 'Doanh nghiệp của bạn';
  const name = loaded?.key === key ? loaded.name : null;
  return name ?? 'Chưa có tên doanh nghiệp';
}
