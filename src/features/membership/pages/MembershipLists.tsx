import { TenantColorScope } from '@/features/tenant/components/TenantColorScope';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { apiRequest } from '@/core/api';
import { useAuth } from '@/core/auth';
import { normalizeError } from '@/core/errors';
import { useWorkflowResource as useResource } from '@/features/membership/model/useWorkflowResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { row, rows, text, type Row } from '@/shared/types/records';
import { Alert, Button } from '@/shared/ui';
import { RecordForm } from '@/shared/ui/RecordForm';
import {
  RecordPanel,
  RecordFacts,
  ResourceFeedback,
  PageControls,
  ConfirmAction,
} from '@/shared/ui/RecordView';
import { EntitySearchPicker, type PickerOption } from '../components/EntitySearchPicker';
import {
  ASSOCIATION_DIRECTORY_API,
  associationPath,
  companyLookupPath,
  ownerPath,
} from '../model/membershipContracts';

export function MembershipListPage({
  kind = 'memberships',
  association = false,
  payments = false,
  offers = false,
}: {
  kind?: string;
  association?: boolean;
  payments?: boolean;
  offers?: boolean;
}) {
  const { accessContext } = useAuth();
  const scopeId = accessContext.status === 'resolved' ? accessContext.scopeId : null;
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [inviteRequestId, setInviteRequestId] = useState(() => crypto.randomUUID());
  const [invitee, setInvitee] = useState<PickerOption | null>(null);
  const base = `${association ? associationPath(scopeId ?? '') : ownerPath(scopeId ?? '')}/${kind}`;
  const resource = useResource<Row>(scopeId ? base : null, {
    page,
    pageSize: 20,
    ...(association && kind === 'membership-applications' ? { status: status || null } : {}),
  });
  const invitations = kind === 'membership-invitations';
  return (
    <div className="w-full max-w-5xl space-y-6">
      <h1 className="text-h1 font-bold">
        {invitations
          ? 'Lời mời hội viên'
          : kind === 'membership-applications'
            ? 'Hồ sơ hội viên'
            : payments
              ? 'Thanh toán phí hội viên'
              : offers
                ? 'Ưu đãi theo hội viên'
                : 'Hội viên'}
      </h1>
      <ResourceFeedback {...resource} />
      {!association ? (
        <nav className="flex flex-wrap gap-3">
          <Link className="text-primary underline" to="/business/membership-applications/new">
            Đăng ký hội viên
          </Link>
          <Link className="text-primary underline" to="/business/membership-applications">
            Theo dõi hồ sơ
          </Link>
          <Link className="text-primary underline" to="/business/membership-invitations">
            Lời mời
          </Link>
        </nav>
      ) : null}
      {association && kind === 'membership-applications' ? (
        <label>
          Trạng thái{' '}
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Tất cả</option>
            {['DRAFT', 'SUBMITTED', 'NEED_MORE_INFO', 'APPROVED', 'REJECTED', 'WITHDRAWN'].map(
              (s) => (
                <option key={s}>{s}</option>
              ),
            )}
          </select>
        </label>
      ) : null}
      {invitations && association ? (
        <RecordPanel title="Mời doanh nghiệp">
          <EntitySearchPicker
            label="Tìm doanh nghiệp (tên hoặc email chủ doanh nghiệp)"
            path={companyLookupPath(scopeId ?? '')}
            minLength={2}
            disabled={!resource.writable}
            pageSize={10}
            hint="Nhập ít nhất 2 ký tự. Chỉ doanh nghiệp đang hoạt động mới được mời."
            emptyMessage="Không tìm thấy doanh nghiệp đang hoạt động phù hợp."
            toOption={(r) => ({ id: text(r, 'companyId'), title: text(r, 'displayName') })}
            selectedId={invitee?.id}
            onSelect={(value) => {
              setInvitee(value);
              setInviteRequestId(crypto.randomUUID());
            }}
          />
          {invitee ? (
            <>
              <p className="mt-4 text-body">
                Doanh nghiệp được mời: <strong>{invitee.title}</strong>
              </p>
              <RecordForm
                key={invitee.id}
                fields={[
                  { key: 'proposedTierId', label: 'Mã hạng đề xuất', kind: 'reference' },
                  { key: 'expiresAt', label: 'Hết hạn (ISO 8601)', kind: 'instant' },
                ]}
                busy={!resource.writable}
                label="Gửi lời mời"
                onSave={async (f) => {
                  const result = await resource.mutate(base, {
                    ...f,
                    companyId: invitee.id,
                    clientRequestId: inviteRequestId,
                  });
                  if (result.status === 'success') setInvitee(null);
                }}
              />
            </>
          ) : null}
        </RecordPanel>
      ) : null}
      {resource.data
        ? rows(resource.data.items).map((item) => {
            const r = invitations ? row(item.invitation) : item;
            const id = text(
              r,
              invitations
                ? 'invitationId'
                : kind === 'membership-applications'
                  ? 'applicationId'
                  : 'membershipId',
            );
            const status = invitations ? text(item, 'effectiveStatus') : text(r, 'status');
            return (
              <RecordPanel
                key={id}
                title={
                  invitations
                    ? `Lời mời ${id}`
                    : `${kind === 'membership-applications' ? 'Hồ sơ' : payments ? 'Thanh toán phí hội viên' : offers ? 'Ưu đãi theo hội viên' : 'Hội viên'} ${id}`
                }
              >
                <RecordFacts
                  value={{ ...r, status }}
                  fields={{
                    tenantId: 'Hiệp hội',
                    companyId: 'Doanh nghiệp',
                    status: 'Trạng thái',
                    tierId: 'Hạng',
                    proposedTierId: 'Hạng đề xuất',
                    expiresAt: 'Hết hạn',
                    startsAt: 'Bắt đầu',
                    endsAt: 'Kết thúc',
                  }}
                />
                {!invitations ? (
                  <Link
                    className="text-primary underline"
                    to={`/${association ? 'association' : 'business'}/${payments ? 'payments/membership' : kind}/${id}${offers ? '?section=offers' : ''}`}
                  >
                    Chi tiết
                  </Link>
                ) : status === 'PENDING' ? (
                  <div className="mt-4 flex gap-3">
                    {association ? (
                      <ConfirmAction
                        title={`Hủy lời mời ${id}`}
                        disabled={!resource.writable}
                        onConfirm={() => void resource.mutate(`${base}/${id}/cancel`, {})}
                      />
                    ) : (
                      <>
                        <Button
                          disabled={!resource.writable}
                          onClick={async () => {
                            const result = await resource.mutate(`${base}/${id}/accept`, {});
                            if (result.status === 'success') {
                              const application = row(
                                row(row(result.value).application).application,
                              );
                              void navigate(
                                `/business/membership-applications/${application.applicationId}`,
                              );
                            }
                          }}
                        >
                          Chấp nhận và hoàn thiện hồ sơ nháp
                        </Button>
                        <ConfirmAction
                          title={`Từ chối lời mời ${id}`}
                          disabled={!resource.writable}
                          onConfirm={() => void resource.mutate(`${base}/${id}/decline`, {})}
                        />
                      </>
                    )}
                  </div>
                ) : null}
              </RecordPanel>
            );
          })
        : null}
      {resource.data && rows(resource.data.items).length === 0 ? (
        <Alert>Chưa có dữ liệu khớp bộ lọc.</Alert>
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

export function ApplicationLookupPage() {
  const navigate = useNavigate();
  return (
    <div className="w-full max-w-3xl">
      <RecordPanel title="Theo dõi hồ sơ hội viên">
        <RecordForm
          fields={[{ key: 'id', label: 'Mã hồ sơ đã nhận', kind: 'reference', required: true }]}
          label="Mở hồ sơ"
          onSave={(f) => {
            void navigate(`/business/membership-applications/${f.id}`);
          }}
        />
        <Link
          className="mt-4 block text-primary underline"
          to="/business/membership-applications/new"
        >
          Đăng ký hội viên mới
        </Link>
      </RecordPanel>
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
  const create = useSubmitAction((signal: AbortSignal, tierId: unknown) =>
    apiRequest<Row>(`${ownerPath(companyId ?? '')}/membership-applications`, {
      method: 'POST',
      body: { tenantId: tenant, requestedTierId: tierId },
      authenticated: true,
      replayOnUnauthorized: false,
      signal,
    }),
  );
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
              Phí sẽ được hệ thống xác định khi xét duyệt. Các lựa chọn này không xác nhận miễn phí
              hay trạng thái hoạt động của hiệp hội.
            </Alert>
            {rows(options.tiers).map((r) => (
              <RecordPanel key={text(r, 'tierId')} title={text(r, 'name')}>
                <RecordFacts value={r} fields={{ description: 'Mô tả' }} />
                {rows(options.benefits)
                  .filter((b) => b.tierId === r.tierId)
                  .map((b) => (
                    <RecordFacts
                      key={text(b, 'benefitId')}
                      value={b}
                      fields={{ benefitName: 'Quyền lợi', description: 'Mô tả' }}
                    />
                  ))}
              </RecordPanel>
            ))}
            {rows(options.requirements).map((r) => (
              <RecordPanel key={text(r, 'membershipRequirementId')} title={text(r, 'name')}>
                <RecordFacts
                  value={r}
                  fields={{ requirementType: 'Loại', isRequired: 'Bắt buộc', description: 'Mô tả' }}
                />
              </RecordPanel>
            ))}
            <RecordPanel title="Tạo hồ sơ nháp">
              <RecordForm
                fields={[
                  {
                    key: 'requestedTierId',
                    label: 'Hạng mong muốn',
                    options: Object.fromEntries(
                      rows(options.tiers).map((t) => [text(t, 'tierId'), text(t, 'name')]),
                    ),
                  },
                ]}
                busy={create.pending || uncertain}
                label="Tạo hồ sơ"
                onSave={async (f) => {
                  const result = await create.run(f.requestedTierId);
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
