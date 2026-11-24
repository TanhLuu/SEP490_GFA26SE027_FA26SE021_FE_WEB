import { useTenantId } from '@/features/tenant';
import { useCallback, useMemo, type ReactNode } from 'react';
import { Outlet, useNavigate } from 'react-router';
import { readEffectivePermissions } from '@/core/auth';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Button, ErrorBlock, LoadingBlock, StatusPanel } from '@/shared/ui';
import { communityErrorMessage } from '../model/communityErrors';
import { CommunityAuthorityContext, useCommunityAuthority } from '../model/scopeContext';

/**
 * Association side of Community/Event. Loads the live IAM effective permissions for the tenant IAM
 * resolved for this session; pages use them to hide actions the account cannot perform. Community
 * still authorizes every request with the same live IAM data.
 */
export function CommunityAuthorityScope() {
  const tenantId = useTenantId();
  const loader = useCallback(
    (signal: AbortSignal) =>
      tenantId
        ? readEffectivePermissions('TENANT', tenantId, signal)
        : Promise.reject(new Error('No tenant scope')),
    [tenantId],
  );
  const authority = useAsyncResource(loader);
  const value = useMemo(() => {
    const dto = authority.data;
    if (!tenantId || !dto) return null;
    // Only an answer for exactly this TENANT counts; anything else grants no UI action.
    const proven =
      dto.scopeType === 'TENANT' && dto.scopeId?.toLowerCase() === tenantId.toLowerCase();
    const permissions = proven ? dto.permissions : [];
    return {
      tenantId,
      permissions,
      allows: (permission: string) => permissions.includes(permission),
    };
  }, [authority.data, tenantId]);

  if (authority.status === 'error' && !authority.data) {
    return (
      <div className="w-full max-w-3xl">
        <ErrorBlock
          error={authority.error}
          message={communityErrorMessage(authority.error)}
          onRetry={authority.reload}
        />
      </div>
    );
  }
  if (!value) return <LoadingBlock label="Đang kiểm tra quyền cộng đồng…" />;
  return (
    <CommunityAuthorityContext.Provider value={value}>
      <Outlet />
    </CommunityAuthorityContext.Provider>
  );
}

/** Route-level UX gate: explains a missing permission instead of rendering a page that would 403. */
export function RequireCommunityPermission({
  permission,
  children,
}: {
  permission: string;
  children: ReactNode;
}) {
  const authority = useCommunityAuthority();
  const navigate = useNavigate();
  if (authority.allows(permission)) return <>{children}</>;
  return (
    <StatusPanel
      icon="lock"
      eyebrow="403"
      title="Bạn chưa được cấp quyền cho mục này."
      description="Quyền do quản trị hiệp hội cấp qua vai trò. Liên hệ quản trị viên nếu bạn cần truy cập."
      actions={<Button onClick={() => void navigate(-1)}>Quay lại</Button>}
    />
  );
}
