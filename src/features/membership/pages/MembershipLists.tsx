import { AssociationAvailabilityNotice } from '@/features/tenant/components/AssociationAvailabilityNotice';
import {
  NamedRecordFacts as RecordFacts,
  EntityName,
} from '@/features/directory/components/DisplayNames';
import { TenantColorScope } from '@/features/tenant/components/TenantColorScope';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { apiRequest } from '@/core/api';
import { useAuth } from '@/core/auth';
import { usePortalTenant } from '@/core/tenantSite';
import { normalizeError } from '@/core/errors';
import { useWorkflowResource as useResource } from '@/features/membership/model/useWorkflowResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { row, rows, text, type Row } from '@/shared/types/records';
import { Alert } from '@/shared/ui';
import { NamedRecordForm as RecordForm } from '@/features/directory/components/NamedRecordForm';
import { RecordPanel, ResourceFeedback, PageControls } from '@/shared/ui/RecordView';
import { EntitySearchPicker } from '../components/EntitySearchPicker';
import { ASSOCIATION_DIRECTORY_API, ownerPath } from '../model/membershipContracts';

/** `/business/payments`: membership-fee payments start from the business's own memberships. */
export function MembershipListPage({ payments = false }: { payments?: boolean }) {
  return (
    <div className="w-full max-w-5xl space-y-6">
      <h1 className="text-h1 font-bold">{payments ? 'Thanh toán phí hội viên' : 'Hội viên'}</h1>
      <OwnMemberships payments={payments} />
    </div>
  );
}

/** The business's own association memberships (members tab and payments entry). */
export function OwnMemberships({ payments = false }: { payments?: boolean }) {
  const { accessContext } = useAuth();
  const scopeId = accessContext.status === 'resolved' ? accessContext.scopeId : null;
  const [page, setPage] = useState(1);
  const resource = useResource<Row>(scopeId ? `${ownerPath(scopeId)}/memberships` : null, {
    page,
    pageSize: 20,
  });
  return (
    <div className="space-y-6">
      <ResourceFeedback {...resource} />
      {resource.data
        ? rows(resource.data.items).map((r) => {
            const id = text(r, 'membershipId');
            return (
              <RecordPanel key={id} title={<EntityName kind="tenant" id={text(r, 'tenantId')} />}>
                <AssociationAvailabilityNotice tenantId={text(r, 'tenantId')} />
                <RecordFacts
                  value={r}
                  fields={{
                    tenantId: 'Hiệp hội',
                    status: 'Trạng thái',
                    packageId: 'Gói hội viên',
                    startsAt: 'Bắt đầu',
                    endsAt: 'Kết thúc',
                  }}
                />
                <Link
                  className="text-primary underline"
                  to={`/business/${payments ? 'payments/membership' : 'memberships'}/${id}`}
                >
                  Chi tiết
                </Link>
              </RecordPanel>
            );
          })
        : null}
      {resource.data && rows(resource.data.items).length === 0 ? (
        <Alert>Chưa có hội viên.</Alert>
      ) : null}
      {resource.data ? (
        <PageControls
          page={page}
          total={Number(resource.data.total)}
          onPage={setPage}
          disabled={resource.loading || resource.busy}
        />
      ) : null}
    </div>
  );
}

export function ApplicationCreatePage() {
  const { accessContext } = useAuth();
  const companyId = accessContext.status === 'resolved' ? accessContext.scopeId : null;
  const navigate = useNavigate();
  const [tenant, setTenant] = useState('');
  const [options, setOptions] = useState<Row>();
  const [error, setError] = useState<ReturnType<typeof normalizeError>>();
  const [uncertain, setUncertain] = useState(false);
  const lookup = useSubmitAction((signal: AbortSignal, id: string) =>
    apiRequest<Row>(`${ownerPath(companyId ?? '')}/associations/${id}/membership-options`, {
      authenticated: true,
      signal,
    }),
  );
  const create = useSubmitAction((signal: AbortSignal) =>
    apiRequest<Row>(`${ownerPath(companyId ?? '')}/membership-applications`, {
      method: 'POST',
      body: { tenantId: tenant },
      authenticated: true,
      replayOnUnauthorized: false,
      signal,
    }),
  );
  // Opened from an association portal: preselect that association once (the user can still pick another).
  const portal = usePortalTenant();
  const prefilled = useRef(false);
  useEffect(() => {
    if (!portal || prefilled.current || tenant || !companyId) return;
    prefilled.current = true;
    void lookup.run(portal.tenantId).then((result) => {
      if (result.status === 'success') {
        setTenant(portal.tenantId);
        setOptions(result.value);
      } else if (result.status === 'error') setError(normalizeError(result.error));
    });
  }, [portal, tenant, companyId, lookup]);
  return (
    <div className="w-full max-w-4xl space-y-6">
      <h1 className="text-h1 font-bold">Đăng ký hội viên</h1>
      <ResourceFeedback
        loading={lookup.pending}
        busy={create.pending}
        error={error}
        reload={() => setError(undefined)}
      />
      <RecordPanel title="Chọn hiệp hội">
        <EntitySearchPicker
          label="Tìm hiệp hội"
          path={ASSOCIATION_DIRECTORY_API}
          totalKey="totalCount"
          disabled={lookup.pending || create.pending || uncertain}
          hint="Chỉ hiển thị hiệp hội đang hoạt động."
          emptyMessage="Không tìm thấy hiệp hội đang hoạt động phù hợp."
          toOption={(r) => ({
            id: text(r, 'tenantId'),
            title: text(r, 'displayName'),
            subtitle: text(r, 'shortName') || undefined,
          })}
          selectedId={tenant}
          onSelect={async (option) => {
            if (lookup.pending || create.pending || uncertain) return;
            setOptions(undefined);
            setTenant('');
            const result = await lookup.run(option.id);
            if (result.status === 'success') {
              setTenant(option.id);
              setOptions(result.value);
            } else if (result.status === 'error') setError(normalizeError(result.error));
          }}
        />
      </RecordPanel>
      {uncertain ? (
        <Alert tone="warning">
          Chưa xác nhận được hồ sơ đã tạo. Kiểm tra với hiệp hội trước khi tạo thêm.
        </Alert>
      ) : null}
      {options ? (
        <TenantColorScope tenantId={tenant}>
          <div className="space-y-6">
            <Alert>
              Gửi yêu cầu gia nhập bằng hồ sơ doanh nghiệp đã được Super Admin duyệt. Sau khi hiệp
              hội chấp nhận, bạn chọn gói hội viên và thanh toán.
            </Alert>
            {rows(options.packages).map((r) => (
              <RecordPanel key={text(r, 'packageId')} title={text(r, 'name')}>
                <RecordFacts
                  value={r}
                  fields={{
                    description: 'Mô tả',
                    price: 'Giá mỗi kỳ',
                    billingCycle: 'Chu kỳ',
                  }}
                />
              </RecordPanel>
            ))}
            <RecordPanel title="Tạo yêu cầu gia nhập">
              <RecordForm
                fields={[]}
                busy={create.pending || uncertain}
                label="Tạo yêu cầu"
                onSave={async () => {
                  const result = await create.run();
                  if (result.status === 'success')
                    void navigate(
                      `/business/membership-applications/${text(row(result.value.application), 'applicationId')}`,
                    );
                  else if (result.status === 'error') {
                    const e = normalizeError(result.error);
                    setError(e);
                    setUncertain(e.category === 'network' || e.category === 'server');
                  }
                }}
              />
            </RecordPanel>
          </div>
        </TenantColorScope>
      ) : null}
    </div>
  );
}
