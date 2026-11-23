import { TenantColorScope, useTenantId, useAssociationAvailability } from '@/features/tenant';
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router';
import { readEffectivePermissions, useAuth } from '@/core/auth';
import { tabSessionStore } from '@/core/storage';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Button,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  Panel,
  Icon,
  StatusPanel,
} from '@/shared/ui';
import {
  lookupApi,
  loadAllPages,
  type AssociationDirectoryItem,
  type MembershipStatus,
} from '../api/lookupApi';
import { communityErrorMessage } from '../model/communityErrors';
import {
  AssociationWorkspaceContext,
  useBusinessAssociations,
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
export function BusinessAssociationProvider({ children }: { children: ReactNode }) {
  const { accessContext, account } = useAuth();
  const accountId = account?.id;
  const companyId =
    accessContext.status === 'resolved' &&
    accessContext.role === 'BUSINESS_OWNER' &&
    accessContext.scopeType === 'COMPANY'
      ? accessContext.scopeId
      : null;
  const loader = useCallback(
    async (signal: AbortSignal) => ({
      companyId,
      accountId,
      items: companyId ? await loadAssociations(companyId, signal) : [],
    }),
    [companyId, accountId],
  );
  const resource = useAsyncResource(loader, undefined, { keepPreviousData: true });
  // Discard another company's data immediately, while preserving the onboarding page lifetime.
  const associations = useMemo(
    () => ({
      status: resource.status,
      error: resource.error,
      reload: resource.reload,
      data:
        resource.error?.status !== 401 &&
        resource.error?.status !== 403 &&
        resource.data?.companyId === companyId &&
        resource.data?.accountId === accountId
          ? resource.data.items
          : null,
    }),
    [resource.status, resource.error, resource.reload, resource.data, companyId, accountId],
  );

  const [selection, setSelected] = useState(() => ({
    companyId,
    tenantId: tabSessionStore.get(`${SELECTION_KEY}.${companyId}`),
  }));
  const selected =
    selection.companyId === companyId
      ? selection.tenantId
      : tabSessionStore.get(`${SELECTION_KEY}.${companyId}`);
  const { pathname } = useLocation();
  const reload = associations.reload;
  const lastRefresh = useRef(0);
  const loadStatus = useRef(resource.status);
  useEffect(() => {
    loadStatus.current = resource.status;
    if (resource.status === 'success') lastRefresh.current = Date.now();
  }, [resource.status, resource.data]);
  // Quick route/focus changes reuse the list; stale lists still discover membership changes.
  const refreshIfStale = useCallback(() => {
    if (Date.now() - lastRefresh.current >= 60_000 && loadStatus.current !== 'loading') {
      lastRefresh.current = Date.now();
      reload();
    }
  }, [reload]);
  useEffect(() => {
    refreshIfStale();
  }, [pathname, refreshIfStale]);
  useEffect(() => {
    window.addEventListener('focus', refreshIfStale);
    return () => window.removeEventListener('focus', refreshIfStale);
  }, [refreshIfStale]);

  const value = useMemo(() => {
    const list = associations.data ?? [];
    const current =
      list.find((item) => item.tenantId.toLowerCase() === selected?.toLowerCase()) ??
      list[0] ??
      null;
    return {
      companyId,
      associations,
      current,
      select: (tenantId: string) => {
        if (!list.some((item) => item.tenantId === tenantId)) return;
        tabSessionStore.set(`${SELECTION_KEY}.${companyId}`, tenantId);
        setSelected({ companyId, tenantId });
      },
    };
  }, [associations, companyId, selected]);
  return (
    <AssociationWorkspaceContext.Provider value={value}>
      {children}
    </AssociationWorkspaceContext.Provider>
  );
}

/** The selection applies to association content, never to account identity or package ownership. */
export function BusinessAssociationSelector() {
  const workspace = useBusinessAssociations();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  if (!workspace?.companyId) return null;
  const { associations, current } = workspace;
  if (associations.status === 'error')
    return (
      <div role="status" className="flex items-center gap-3 text-caption text-fg-secondary">
        Chưa tải được hiệp hội.
        <Button variant="ghost" onClick={associations.reload}>
          Thử lại
        </Button>
      </div>
    );
  if (!associations.data)
    return (
      <p role="status" className="text-caption text-fg-secondary">
        Đang tải hiệp hội…
      </p>
    );
  if (!current)
    return (
      <div className="flex flex-wrap items-center gap-3 text-body text-fg-secondary">
        <span>Chưa có hiệp hội đã tham gia</span>
        <Link
          className="font-medium text-primary underline"
          to="/business/membership-applications/new"
        >
          Tìm hiệp hội để tham gia
        </Link>
      </div>
    );
  return (
    <div className="min-w-0 max-w-full">
      <AssociationQuickSwitch
        key={pathname}
        items={associations.data}
        currentId={current.tenantId}
        onSelect={(tenantId) => {
          if (tenantId === current.tenantId) return;
          workspace.select(tenantId);
          // Leave an open detail/editor before showing another association's records.
          if (/^\/business\/(community|networking)(\/|$)/.test(pathname))
            void navigate(pathname.split('/').slice(0, 4).join('/'));
        }}
      />
    </div>
  );
}

function AssociationQuickSwitch({
  items,
  currentId,
  onSelect,
}: {
  items: readonly CommunityAssociation[];
  currentId: string;
  onSelect: (tenantId: string) => void;
}) {
  const selected = items.find((item) => item.tenantId === currentId);
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  useEffect(() => {
    if (!open) return;
    container.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !container.current?.contains(event.target))
        setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  return (
    <div
      ref={container}
      className="relative max-w-full"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <Button
        ref={trigger}
        variant="outline"
        aria-label="Các hiệp hội của tôi"
        title={
          selected
            ? `${selected.name} · ${MEMBERSHIP_STATUS_LABEL[selected.membershipStatus]}`
            : undefined
        }
        aria-description={
          selected
            ? `Đang xem ${selected.name}. ${MEMBERSHIP_STATUS_LABEL[selected.membershipStatus]}`
            : undefined
        }
        className="max-w-full"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
      >
        <Icon name="association" className="h-4 w-4" />
        <span className="text-fg-secondary">Hiệp hội:</span>
        <span className="max-w-32 truncate sm:max-w-44">
          {selected?.shortName || selected?.name || 'Của tôi'}
        </span>
        <span aria-hidden="true">▾</span>
      </Button>
      {open ? (
        <div
          id={panelId}
          role="group"
          aria-label="Chuyển nhanh hiệp hội"
          className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-md border border-border bg-surface p-2 shadow-lg"
        >
          <p className="px-3 py-2 text-caption font-semibold text-fg-secondary">
            Chọn hiệp hội đang xem
          </p>
          <ul
            className="max-h-72 overflow-y-auto"
            onKeyDown={(event) => {
              if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
              const buttons = [
                ...event.currentTarget.querySelectorAll<HTMLButtonElement>('button'),
              ];
              const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
              const next =
                event.key === 'Home'
                  ? 0
                  : event.key === 'End'
                    ? buttons.length - 1
                    : (index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) %
                      buttons.length;
              event.preventDefault();
              buttons[next]?.focus();
            }}
          >
            {items.map((item) => (
              <li key={item.tenantId}>
                <button
                  type="button"
                  aria-pressed={item.tenantId === currentId}
                  aria-label={`${item.name} — ${MEMBERSHIP_STATUS_LABEL[item.membershipStatus]}`}
                  className="flex min-h-11 w-full items-center gap-3 rounded-md px-3 py-3 text-left hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                  onClick={() => {
                    setOpen(false);
                    trigger.current?.focus();
                    onSelect(item.tenantId);
                  }}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-body font-medium text-fg">
                      {item.name}
                    </span>
                    <span className="text-caption text-fg-secondary">
                      {MEMBERSHIP_STATUS_LABEL[item.membershipStatus]}
                    </span>
                  </span>
                  {item.tenantId === currentId ? (
                    <Icon name="check" className="h-4 w-4 shrink-0 text-primary" />
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-2 border-t border-border pt-2">
            <Link
              className="block rounded-md px-3 py-3 text-body text-primary hover:bg-subtle"
              to="/business/memberships"
              onClick={() => setOpen(false)}
            >
              Quản lý hội viên và gói
            </Link>
            <Link
              className="block rounded-md px-3 py-3 text-body text-primary hover:bg-subtle"
              to="/business/membership-applications/new"
              onClick={() => setOpen(false)}
            >
              Tham gia hiệp hội mới
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function BusinessCommunityScope() {
  const workspace = useBusinessAssociations();
  if (!workspace) throw new Error('BusinessAssociationProvider is required.');
  const { associations, companyId, current } = workspace;
  const availability = useAssociationAvailability(current?.tenantId ?? null);
  const value =
    companyId && current
      ? { companyId, current, associations: associations.data ?? [], select: workspace.select }
      : null;
  if (associations.status === 'error' && associations.error && !associations.data) {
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

  return (
    <BusinessCommunityContext.Provider value={value}>
      <TenantColorScope tenantId={value.current.tenantId}>
        <div key={value.current.tenantId} className="mx-auto flex w-full max-w-6xl flex-col gap-6">
          {availability.error ? (
            <ErrorBlock error={availability.error} onRetry={availability.reload} />
          ) : !availability.data || availability.loading ? (
            <LoadingBlock label="Đang kiểm tra trạng thái hiệp hội…" />
          ) : availability.data.status !== 'ACTIVE' ? (
            <Panel>
              <EmptyBlock
                icon="association"
                title="Hiệp hội đang tạm ngưng"
                description="Nội dung cộng đồng sẽ mở lại khi hiệp hội hoạt động trở lại. Bạn có thể chọn hiệp hội khác để tiếp tục."
                action={
                  <Button variant="outline" onClick={availability.reload}>
                    Tải lại
                  </Button>
                }
              />
            </Panel>
          ) : (
            <Outlet />
          )}
        </div>
      </TenantColorScope>
    </BusinessCommunityContext.Provider>
  );
}
