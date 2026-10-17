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
import {
  membershipStatus,
  membershipNextStep,
  relationshipLabel,
  type AssociationRelationship,
} from '../model/businessMembershipPresentation';
import { useResource as useReadResource } from '@/shared/hooks/useResource';
import { buttonClassName } from '@/shared/ui';
import { ASSOCIATION_DIRECTORY_API, ownerPath } from '../model/membershipContracts';

/** `/business/payments`: membership-fee payments start from the business's own memberships. */
export function MembershipPaymentsPage() {
  return (
    <div className="w-full max-w-5xl space-y-6">
      <h1 className="text-h1 font-bold">Thanh toán phí hội viên</h1>
      <OwnMemberships payments />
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
                  value={{ ...r, status: membershipStatus[text(r, 'status')] ?? text(r, 'status') }}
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
                  {payments
                    ? 'Xem thanh toán'
                    : (membershipNextStep[text(r, 'status')] ?? 'Xem chi tiết')}
                </Link>
              </RecordPanel>
            );
          })
        : null}
      {resource.data && rows(resource.data.items).length === 0 ? (
        <Alert>
          Doanh nghiệp chưa tham gia hiệp hội nào. Chọn “Tìm hiệp hội để tham gia” để bắt đầu.
        </Alert>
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
  const relationships = useReadResource<AssociationRelationship[]>(
    companyId ? `${ownerPath(companyId)}/association-relationships` : null,
  );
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
      <h1 className="text-h1 font-bold">Tìm hiệp hội để tham gia</h1>
      <p className="text-fg-secondary">
        Chọn hiệp hội phù hợp. Hồ sơ doanh nghiệp đã được duyệt sẽ được dùng để xin gia nhập.
      </p>
      <ResourceFeedback {...relationships} />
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
          toOption={(r) => {
            const relation = relationships.data?.find(
              (item) => item.tenantId === text(r, 'tenantId'),
            );
            return {
              id: text(r, 'tenantId'),
              title: text(r, 'displayName'),
              subtitle: relationshipLabel(relation) ?? (text(r, 'shortName') || undefined),
              disabled: !!relation,
            };
          }}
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
          Chưa xác nhận được hồ sơ đã tạo. Mở tab Yêu cầu đã gửi để kiểm tra trước khi tạo thêm.
        </Alert>
      ) : null}
      {relationships.data?.some((r) => r.tenantId === tenant) ? (
        <Alert>
          Hiệp hội này đã có trong danh sách của bạn.{' '}
          <Link className={buttonClassName('outline')} to="/business/memberships">
            Xem hiệp hội và yêu cầu
          </Link>
        </Alert>
      ) : options ? (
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
                label="Tạo bản nháp để xem và gửi"
                onSave={async () => {
                  const result = await create.run();
                  if (result.status === 'success')
                    void navigate(
                      `/business/membership-applications/${text(row(result.value.application), 'applicationId')}`,
                    );
                  else if (result.status === 'error') {
                    const e = normalizeError(result.error);
                    setError({
                      ...e,
                      message:
                        e.code === 'MEMBERSHIP_APPLICATION_ALREADY_EXISTS'
                          ? 'Đã có yêu cầu gia nhập. Mở Yêu cầu đã gửi để theo dõi.'
                          : e.code === 'MEMBERSHIP_ALREADY_EXISTS'
                            ? 'Doanh nghiệp đã tham gia hiệp hội này. Mở Hiệp hội & gói để xem gói hiện tại.'
                            : e.message,
                    });
                    if (e.category === 'conflict') relationships.reload();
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
