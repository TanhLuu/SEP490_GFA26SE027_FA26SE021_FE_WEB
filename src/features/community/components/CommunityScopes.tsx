import { TenantColorScope } from '@/features/tenant/components/TenantColorScope';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router';
import { useAuth } from '@/core/auth';
import { tabSessionStore } from '@/core/storage';
import { liveAuthority } from '@/features/accessControl/api/governanceApi';
import { useTenantId } from '@/features/tenant/model/tenantScope';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Button,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  Panel,
  SelectField,
  StatusPanel,
} from '@/shared/ui';
import {
  lookupApi,
  loadAllPages,
  type AssociationDirectoryItem,
  type MembershipStatus,
} from '../api/lookupApi';
import { usePortalTenant } from '@/core/tenantSite';
import { communityErrorMessage } from '../model/communityErrors';
import {
  associationName,
  BusinessCommunityContext,
  CommunityAuthorityContext,
  useCommunityAuthority,
  type CommunityAssociation,
} from '../model/scopeContext';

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
        ? liveAuthority({ type: 'TENANT', id: tenantId }, signal)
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

const STATUS_RANK: Record<MembershipStatus, number> = {
  ACTIVE: 0,
  PENDING_FEE: 1,
  SUSPENDED: 2,
  EXPIRED: 3,
  CANCELLED: 4,
};

const MEMBERSHIP_STATUS_LABEL: Record<MembershipStatus, string> = {
  ACTIVE: 'Hội viên đang hoạt động',
  PENDING_FEE: 'Chờ đóng hội phí',
  SUSPENDED: 'Tạm ngưng',
  EXPIRED: 'Hết hạn',
  CANCELLED: 'Đã chấm dứt',
};

const SELECTION_KEY = 'bizconnect.community.association';

async function loadAssociations(companyId: string, signal: AbortSignal) {
  const memberships = await loadAllPages(
    (page) => lookupApi.myMemberships(companyId, page, signal),
    5,
  );
  const statuses = new Map<string, MembershipStatus>();
  for (const membership of memberships) {
    const key = membership.tenantId.toLowerCase();
    const current = statuses.get(key);
    if (!current || STATUS_RANK[membership.status] < STATUS_RANK[current]) {
      statuses.set(key, membership.status);
    }
  }
  const names = new Map<string, AssociationDirectoryItem>();
  if (statuses.size > 0) {
    try {
      for (let page = 1; page <= 10; page += 1) {
        const directory = await lookupApi.associations(page, signal);
        for (const item of directory.items) names.set(item.tenantId.toLowerCase(), item);
        if ([...statuses.keys()].every((key) => names.has(key)) || page >= directory.totalPages)
          break;
      }
    } catch (error) {
      if (signal.aborted) throw error;
      // Names are presentation only; the selector still works with neutral labels.
    }
  }
  return [...statuses.entries()]
    .map(([key, membershipStatus]): CommunityAssociation => {
      const directory = names.get(key);
      return {
        tenantId: directory?.tenantId ?? key,
        name: directory ? associationName(directory) : 'Hiệp hội (chưa hiển thị trong danh bạ)',
        shortName: directory?.shortName ?? null,
        membershipStatus,
      };
    })
    .sort(
      (a, b) =>
        STATUS_RANK[a.membershipStatus] - STATUS_RANK[b.membershipStatus] ||
        a.name.localeCompare(b.name, 'vi'),
    );
}

/**
 * Business side of Community/Event. The Company is the one IAM resolved (company-access); the
 * association list comes only from that Company's memberships. No identifier is typed by the user.
 */
export function BusinessCommunityScope() {
  const { accessContext } = useAuth();
  const companyId =
    accessContext.status === 'resolved' &&
    accessContext.role === 'BUSINESS_OWNER' &&
    accessContext.scopeType === 'COMPANY'
      ? accessContext.scopeId
      : null;
  const loader = useCallback(
    (signal: AbortSignal) =>
      companyId ? loadAssociations(companyId, signal) : Promise.resolve([]),
    [companyId],
  );
  const associations = useAsyncResource(loader);
  // An association portal (subdomain) preselects its association until the user picks another in this tab.
  const portal = usePortalTenant();
  const [selected, setSelected] = useState<string | null>(() => tabSessionStore.get(SELECTION_KEY));
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const value = useMemo(() => {
    const list = associations.data ?? [];
    const current =
      list.find((item) => item.tenantId.toLowerCase() === selected?.toLowerCase()) ??
      list.find((item) => item.tenantId.toLowerCase() === portal?.tenantId.toLowerCase()) ??
      list[0];
    if (!companyId || !current) return null;
    return {
      companyId,
      associations: list,
      current,
      select: (tenantId: string) => {
        tabSessionStore.set(SELECTION_KEY, tenantId);
        setSelected(tenantId);
      },
    };
  }, [associations.data, companyId, selected, portal]);

  if (associations.status === 'error' && !associations.data) {
    return (
      <div className="w-full max-w-3xl">
        <ErrorBlock
          error={associations.error}
          message={communityErrorMessage(associations.error, {
            forbidden: 'IAM chưa xác nhận quyền chủ doanh nghiệp cho tài khoản này.',
          })}
          onRetry={associations.reload}
        />
      </div>
    );
  }
  if (!associations.data) return <LoadingBlock label="Đang tải hiệp hội của doanh nghiệp…" />;
  if (!value) {
    return (
      <div className="w-full max-w-3xl">
        <Panel>
          <EmptyBlock
            icon="association"
            title="Doanh nghiệp chưa tham gia hiệp hội nào"
            description="Tin tức, khảo sát, biểu quyết và sự kiện cộng đồng hiển thị theo hiệp hội mà doanh nghiệp là hội viên."
            action={
              <Link className="text-primary underline" to="/business/membership-applications/new">
                Đăng ký hội viên
              </Link>
            }
          />
        </Panel>
      </div>
    );
  }

  // Switching association returns to the section list so no record of another tenant stays open.
  const sectionRoot = pathname.split('/').slice(0, 4).join('/');
  return (
    <BusinessCommunityContext.Provider value={value}>
      <TenantColorScope tenantId={value.current.tenantId}>
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
          {value.associations.length > 1 ? (
            <div className="max-w-md">
              <SelectField
                label="Hiệp hội"
                value={value.current.tenantId}
                options={value.associations.map((item) => ({
                  value: item.tenantId,
                  label: `${item.name} — ${MEMBERSHIP_STATUS_LABEL[item.membershipStatus]}`,
                }))}
                onChange={(event) => {
                  value.select(event.target.value);
                  void navigate(sectionRoot);
                }}
              />
            </div>
          ) : (
            <p className="text-body text-fg-secondary">
              Hiệp hội: <strong className="text-fg">{value.current.name}</strong> ·{' '}
              {MEMBERSHIP_STATUS_LABEL[value.current.membershipStatus]}
            </p>
          )}
          <Outlet />
        </div>
      </TenantColorScope>
    </BusinessCommunityContext.Provider>
  );
}
