import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Button,
  DataTable,
  EmptyBlock,
  ErrorBlock,
  Icon,
  LoadingBlock,
  PageHeader,
  Pagination,
  Panel,
  SelectField,
  StatusBadge,
} from '@/shared/ui';
import { formatDate } from '@/shared/utils/formatMoney';
import { platformApi } from '../api/platformApi';
import { CreateTenantModal } from '../components/CreateTenantModal';
import type { TenantSummary } from '../model/contracts';
import { subscriptionStatus, TENANT_STATUSES, tenantStatus } from '../model/labels';
import { platformErrorMessage } from '../model/platformErrors';
import { platformPaths } from '../platformPaths';

const PAGE_SIZE = 20;

/** `/admin/tenants`: every association tenant with its lifecycle and current subscription term. */
export function TenantsPage() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const loader = useCallback(
    (signal: AbortSignal) =>
      platformApi.adminTenants({ page, pageSize: PAGE_SIZE, status: status || undefined }, signal),
    [page, status],
  );
  const tenants = useAsyncResource(loader);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader
        title="Hiệp hội trên nền tảng"
        description="Super Admin tạo hiệp hội và cấp tài khoản quản trị. Hiệp hội tự chọn gói và thanh toán để hoạt động."
        actions={
          <Button variant="primary" onClick={() => setIsCreateOpen(true)}>
            <span className="flex items-center gap-1.5">
              <Icon name="association" className="h-4 w-4" />
              <span>Tạo hiệp hội</span>
            </span>
          </Button>
        }
      />
      <Panel
        title="Danh sách hiệp hội"
        flush
        actions={
          <div className="w-52">
            <SelectField
              label="Trạng thái hiệp hội"
              name="tenantStatus"
              placeholder="Tất cả trạng thái"
              options={TENANT_STATUSES.map((value) => ({
                value,
                label: tenantStatus(value).label,
              }))}
              value={status}
              onChange={(event) => {
                setPage(1);
                setStatus(event.target.value);
              }}
            />
          </div>
        }
      >
        {tenants.status === 'error' && !tenants.data ? (
          <ErrorBlock
            error={tenants.error}
            message={platformErrorMessage(tenants.error)}
            onRetry={tenants.reload}
          />
        ) : !tenants.data ? (
          <LoadingBlock />
        ) : tenants.data.items.length === 0 ? (
          <EmptyBlock
            icon="association"
            title={status ? 'Không có hiệp hội ở trạng thái này' : 'Chưa có hiệp hội nào'}
            description="Super Admin tạo hiệp hội và cấp tài khoản quản trị. Sau đó hiệp hội chọn gói đăng ký và thanh toán."
            action={
              !status ? (
                <Button variant="primary" onClick={() => setIsCreateOpen(true)}>
                  <span className="flex items-center gap-1.5">
                    <Icon name="association" className="h-4 w-4" />
                    <span>Tạo hiệp hội</span>
                  </span>
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <DataTable<TenantSummary>
              caption="Hiệp hội"
              rows={tenants.data.items}
              rowKey={(row) => row.tenantId}
              columns={[
                {
                  header: 'Hiệp hội',
                  cell: (row) => (
                    <div>
                      <Link
                        to={platformPaths.tenant(row.tenantId)}
                        className="font-semibold text-primary hover:underline"
                      >
                        {row.legalName}
                      </Link>
                      <p className="font-mono text-caption text-fg-muted">{row.tenantCode}</p>
                    </div>
                  ),
                },
                {
                  header: 'Trạng thái',
                  cell: (row) => <StatusBadge {...tenantStatus(row.status)} />,
                },
                {
                  header: 'Kỳ đăng ký hiện tại',
                  hideOnMobile: true,
                  cell: (row) =>
                    row.currentSubscription ? (
                      <div className="flex flex-col gap-1">
                        <StatusBadge {...subscriptionStatus(row.currentSubscription.status)} />
                        <span className="text-caption text-fg-secondary">
                          {formatDate(row.currentSubscription.startsAt)} –{' '}
                          {formatDate(row.currentSubscription.endsAt)}
                        </span>
                      </div>
                    ) : (
                      <span className="text-fg-muted">Không có kỳ hiệu lực</span>
                    ),
                },
                { header: 'Tạo lúc', hideOnMobile: true, cell: (row) => formatDate(row.createdAt) },
              ]}
            />
            <Pagination
              page={tenants.data.page}
              totalPages={tenants.data.totalPages}
              totalCount={tenants.data.totalCount}
              disabled={tenants.status === 'loading'}
              onPageChange={setPage}
            />
          </>
        )}
      </Panel>
      <CreateTenantModal
        open={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSuccess={() => {
          tenants.reload();
        }}
      />
    </div>
  );
}
