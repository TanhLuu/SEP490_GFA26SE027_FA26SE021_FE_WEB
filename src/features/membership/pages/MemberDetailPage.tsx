import {
  NamedRecordFacts as RecordFacts,
  EntityName,
} from '@/features/directory/components/DisplayNames';
import { MembershipPackagePanel } from '../components/MembershipPackagePanel';
import { MembershipBenefitUsage } from '../components/MembershipBenefitUsage';
import { TenantColorScope } from '@/features/tenant/components/TenantColorScope';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { useWorkflowResource as useResource } from '@/features/membership/model/useWorkflowResource';
import { rows, text, version, row, type Row } from '@/shared/types/records';
import { Alert, Button } from '@/shared/ui';
import { NamedRecordForm as RecordForm } from '@/features/directory/components/NamedRecordForm';
import { RecordPanel, ResourceFeedback, ConfirmAction, PageControls } from '@/shared/ui/RecordView';
import {
  associationPath,
  ownerPath,
  ownerChangeTypes,
  reasonField,
  contactFields,
  offerFields,
} from '../model/membershipContracts';

export function MemberDetailPage({ association = false }: { association?: boolean }) {
  const [now] = useState(() => Date.now());
  const { id = '' } = useParams();
  const { accessContext } = useAuth();
  const scopeId = accessContext.status === 'resolved' ? accessContext.scopeId : null;
  const base = `${association ? associationPath(scopeId ?? '') : ownerPath(scopeId ?? '')}/memberships/${id}`;
  const member = useResource<Row>(base);
  const [searchParams] = useSearchParams();
  const [section, setSection] = useState(() => {
    const requested = searchParams.get('section');
    return requested &&
      ['contacts', 'change-requests', 'offers', ...(association ? ['history'] : [])].includes(
        requested,
      )
      ? requested
      : 'contacts';
  });
  const [page, setPage] = useState(1);
  const [type, setType] = useState('');
  const child = useResource<Row | Row[]>(`${base}/${section}`, {
    ...(section === 'contacts' || section === 'history' ? {} : { page, pageSize: 20 }),
  });
  const items = child.data
    ? Array.isArray(child.data)
      ? rows(child.data)
      : rows(child.data.items)
    : [];
  const writable = member.writable && child.writable;
  const m = member.data;
  async function write(target: string, fields: Row, method: 'POST' | 'PUT' | 'DELETE' = 'POST') {
    if (!m) return;
    const result = await child.mutate(target, { ...fields, version: version(m) }, method);
    member.reload();
    return result;
  }
  return (
    <TenantColorScope tenantId={association ? null : m ? text(m, 'tenantId') || null : null}>
      <div className="w-full max-w-5xl space-y-6">
        <h1 className="text-h1 font-bold">Chi tiết hội viên</h1>
        <ResourceFeedback {...member} />
        {m ? (
          <>
            {m.status === 'ACTIVE' ? (
              <MembershipBenefitUsage
                tenantId={text(m, 'tenantId')}
                companyId={text(m, 'companyId')}
                association={association}
              />
            ) : null}
            <RecordPanel
              title={
                <EntityName
                  kind={association ? 'company' : 'tenant'}
                  id={text(m, association ? 'companyId' : 'tenantId')}
                  name={association ? text(m, 'companyName') : undefined}
                />
              }
            >
              <RecordFacts
                value={m}
                fields={{
                  status: 'Trạng thái',
                  tenantId: 'Hiệp hội',
                  companyId: 'Doanh nghiệp',
                  packageId: 'Gói hội viên',
                  startsAt: 'Bắt đầu',
                  endsAt: 'Kết thúc',
                  activatedAt: 'Kích hoạt',
                  billingInvoiceId: 'Hóa đơn',
                }}
              />
              {m.status === 'PENDING_FEE' ? (
                <Alert>
                  Hồ sơ đã được duyệt. Doanh nghiệp cần chọn gói hội viên và thanh toán để bắt đầu
                  sử dụng.
                </Alert>
              ) : null}
              {m.billingInvoiceId ? (
                <Link
                  className="mt-4 block text-primary underline"
                  to={`/${association ? 'association/billing/invoices' : 'business/payments/membership'}/${association ? m.billingInvoiceId : id}`}
                >
                  Khoản phí / thanh toán
                </Link>
              ) : null}
              {association && m.status === 'ACTIVE' ? (
                <details className="mt-4">
                  <summary>Thay đổi trạng thái hội viên</summary>
                  <RecordForm
                    fields={[
                      {
                        key: 'action',
                        label: 'Thao tác',
                        required: true,
                        options: {
                          suspend: 'Tạm ngưng',
                          ...(m.endsAt && Date.parse(String(m.endsAt)) <= now
                            ? { expire: 'Hết hạn' }
                            : {}),
                          cancel: 'Hủy hội viên',
                        },
                      },
                      reasonField,
                    ]}
                    busy={!member.writable}
                    onSave={async (f) => {
                      const action = String(f.action);
                      delete f.action;
                      if (
                        window.confirm(
                          `${action === 'suspend' ? 'Tạm ngưng' : action === 'expire' ? 'Kết thúc' : 'Hủy'} hội viên này?`,
                        )
                      )
                        await member.mutate(`${base}/${action}`, { ...f, version: version(m) });
                    }}
                  />
                </details>
              ) : null}
            </RecordPanel>
            {!association && scopeId ? (
              <MembershipPackagePanel
                companyId={scopeId}
                membership={m}
                onChanged={member.reload}
              />
            ) : null}
            <nav className="flex flex-wrap gap-3">
              {['contacts', 'change-requests', 'offers', ...(association ? ['history'] : [])].map(
                (s) => (
                  <Button
                    variant={s === section ? 'primary' : 'outline'}
                    key={s}
                    onClick={() => {
                      setSection(s);
                      setPage(1);
                    }}
                  >
                    {s === 'contacts'
                      ? 'Liên hệ'
                      : s === 'change-requests'
                        ? 'Yêu cầu thay đổi'
                        : s === 'offers'
                          ? 'Ưu đãi'
                          : 'Lịch sử'}
                  </Button>
                ),
              )}
            </nav>
            <ResourceFeedback {...child} />
            <RecordPanel
              title={
                section === 'contacts'
                  ? 'Liên hệ hội viên'
                  : section === 'change-requests'
                    ? 'Yêu cầu thay đổi'
                    : section === 'offers'
                      ? 'Ưu đãi'
                      : 'Lịch sử'
              }
            >
              {items.length === 0 && !child.loading ? <p>Chưa có dữ liệu.</p> : null}
              {section === 'contacts' ? (
                <>
                  {items.map((r) => (
                    <div className="my-4" key={text(r, 'membershipContactId')}>
                      <RecordFacts
                        value={r}
                        fields={Object.fromEntries(contactFields.map((f) => [f.key, f.label]))}
                      />
                      {association ? (
                        <>
                          <details>
                            <summary>Sửa liên hệ</summary>
                            <RecordForm
                              fields={contactFields}
                              initial={r}
                              busy={!writable}
                              onSave={async (f) => {
                                await write(`${base}/contacts/${r.membershipContactId}`, f, 'PUT');
                              }}
                            />
                          </details>
                          <ConfirmAction
                            title={`Xóa liên hệ ${text(r, 'fullName')}`}
                            disabled={!writable}
                            onConfirm={() =>
                              void write(`${base}/contacts/${r.membershipContactId}`, {}, 'DELETE')
                            }
                          />
                        </>
                      ) : null}
                    </div>
                  ))}
                  {association ? (
                    <>
                      <Alert>Liên hệ hội viên không cấp tài khoản nhân sự hoặc quyền IAM.</Alert>
                      <RecordForm
                        fields={contactFields}
                        busy={!writable}
                        onSave={async (f) => {
                          await write(`${base}/contacts`, f);
                        }}
                      />
                    </>
                  ) : null}
                </>
              ) : null}
              {section === 'change-requests' ? (
                <>
                  {items.map((r) => (
                    <div
                      key={text(r, 'changeRequestId')}
                      className="my-4 border-t border-border pt-4"
                    >
                      <RecordFacts
                        value={r}
                        fields={{
                          requestType: 'Loại',
                          reason: 'Lý do',
                          status: 'Trạng thái',
                          createdAt: 'Ngày yêu cầu',
                          reviewedAt: 'Ngày duyệt',
                        }}
                      />
                      {r.status === 'PENDING' ? (
                        association ? (
                          <RecordForm
                            fields={[
                              {
                                key: 'action',
                                label: 'Quyết định',
                                required: true,
                                options: { approve: 'Duyệt', reject: 'Từ chối' },
                              },
                              reasonField,
                            ]}
                            busy={!writable}
                            onSave={async (f) => {
                              const action = String(f.action);
                              delete f.action;
                              await write(
                                `${base}/change-requests/${r.changeRequestId}/${action}`,
                                f,
                              );
                            }}
                          />
                        ) : (
                          <ConfirmAction
                            title={`Hủy yêu cầu ${text(r, 'changeRequestId')}`}
                            disabled={!writable}
                            onConfirm={() =>
                              void write(`${base}/change-requests/${r.changeRequestId}/cancel`, {})
                            }
                          />
                        )
                      ) : null}
                    </div>
                  ))}
                  {!association && Object.keys(ownerChangeTypes(m)).length > 0 ? (
                    <>
                      <RecordForm
                        fields={[
                          {
                            key: 'requestType',
                            label: 'Loại yêu cầu',
                            required: true,
                            options: ownerChangeTypes(m),
                          },
                        ]}
                        busy={!writable}
                        label="Chọn loại yêu cầu"
                        onSave={(f) => setType(String(f.requestType))}
                      />
                      {type ? (
                        <RecordForm
                          key={type}
                          fields={[reasonField]}
                          busy={!writable}
                          onSave={async (f) => {
                            await write(`${base}/change-requests`, {
                              ...f,
                              requestType: type,
                            });
                          }}
                        />
                      ) : null}
                    </>
                  ) : null}
                </>
              ) : null}
              {section === 'offers' ? (
                <>
                  {items.map((view) => {
                    const r = row(view.offer);
                    return (
                      <div
                        className="my-4 border-t border-border pt-4"
                        key={text(r, 'memberOfferId')}
                      >
                        <RecordFacts
                          value={{ ...r, effectivelyVisible: view.effectivelyVisible }}
                          fields={{
                            title: 'Tiêu đề',
                            description: 'Nội dung',
                            status: 'Trạng thái',
                            effectivelyVisible: 'Hiển thị có hiệu lực',
                            validFrom: 'Bắt đầu',
                            validTo: 'Kết thúc',
                          }}
                        />
                        {!association ? (
                          <>
                            <details>
                              <summary>Sửa ưu đãi</summary>
                              <RecordForm
                                fields={offerFields}
                                initial={r}
                                busy={
                                  !writable ||
                                  m.status !== 'ACTIVE' ||
                                  !['DRAFT', 'ACTIVE'].includes(text(r, 'status'))
                                }
                                onSave={async (f) => {
                                  await write(`${base}/offers/${r.memberOfferId}`, f, 'PUT');
                                }}
                              />
                            </details>
                            <div className="mt-3 flex flex-wrap gap-3">
                              {m.status === 'ACTIVE' &&
                              r.status === 'DRAFT' &&
                              (!r.validTo || Date.parse(String(r.validTo)) > now) ? (
                                <Button
                                  disabled={!writable}
                                  onClick={() =>
                                    void write(`${base}/offers/${r.memberOfferId}/activate`, {})
                                  }
                                >
                                  Kích hoạt
                                </Button>
                              ) : null}
                              {r.status === 'ACTIVE' &&
                              r.validTo &&
                              Date.parse(String(r.validTo)) <= now ? (
                                <Button
                                  disabled={!writable}
                                  onClick={() =>
                                    void write(`${base}/offers/${r.memberOfferId}/expire`, {})
                                  }
                                >
                                  Xác nhận hết hạn
                                </Button>
                              ) : null}
                              {r.status !== 'ARCHIVED' ? (
                                <ConfirmAction
                                  title={`Ngừng ưu đãi ${text(r, 'title')}`}
                                  disabled={!writable}
                                  onConfirm={() =>
                                    void write(`${base}/offers/${r.memberOfferId}/deactivate`, {})
                                  }
                                />
                              ) : null}
                            </div>
                          </>
                        ) : null}
                      </div>
                    );
                  })}
                  {!association && m.status === 'ACTIVE' ? (
                    <RecordForm
                      fields={offerFields}
                      busy={!writable}
                      label="Tạo ưu đãi"
                      onSave={async (f) => {
                        await write(`${base}/offers`, f);
                      }}
                    />
                  ) : null}
                </>
              ) : null}
              {section === 'history'
                ? items.map((r, i) => (
                    <RecordFacts
                      key={i}
                      value={r}
                      fields={{
                        eventType: 'Sự kiện',
                        fromStatus: 'Từ',
                        toStatus: 'Đến',
                        reason: 'Lý do',
                        occurredAt: 'Thời điểm',
                      }}
                    />
                  ))
                : null}
              {child.data && !Array.isArray(child.data) ? (
                <PageControls
                  page={page}
                  total={Number(child.data.total)}
                  onPage={setPage}
                  disabled={child.loading || child.busy}
                />
              ) : null}
            </RecordPanel>
          </>
        ) : null}
      </div>
    </TenantColorScope>
  );
}
