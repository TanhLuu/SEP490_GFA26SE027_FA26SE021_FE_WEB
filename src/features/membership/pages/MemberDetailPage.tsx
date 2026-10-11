import { TenantColorScope } from '@/features/tenant/components/TenantColorScope';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { useWorkflowResource as useResource } from '@/features/membership/model/useWorkflowResource';
import { rows, text, version, row, type Row } from '@/shared/types/records';
import { Alert, Button } from '@/shared/ui';
import { RecordForm } from '@/shared/ui/RecordForm';
import {
  RecordPanel,
  RecordFacts,
  ResourceFeedback,
  ConfirmAction,
  PageControls,
} from '@/shared/ui/RecordView';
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
      [
        'contacts',
        'change-requests',
        'offers',
        ...(association ? ['tags', 'history'] : []),
      ].includes(requested)
      ? requested
      : 'contacts';
  });
  const [page, setPage] = useState(1);
  const [type, setType] = useState('');
  const [invoiceResult, setInvoiceResult] = useState<Row>();
  const child = useResource<Row | Row[]>(`${base}/${section}`, {
    ...(section === 'contacts' || section === 'history' || section === 'tags'
      ? {}
      : { page, pageSize: 20 }),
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
            <RecordPanel title={`Hội viên ${id}`}>
              <RecordFacts
                value={m}
                fields={{
                  status: 'Trạng thái',
                  tenantId: 'Hiệp hội',
                  companyId: 'Doanh nghiệp',
                  tierId: 'Hạng',
                  startsAt: 'Bắt đầu',
                  endsAt: 'Kết thúc',
                  activatedAt: 'Kích hoạt',
                  billingInvoiceId: 'Hóa đơn',
                }}
              />
              {m.status === 'PENDING_FEE' ? (
                <Alert>
                  Đang chờ phí. Hóa đơn chưa có không đồng nghĩa miễn phí; liên hệ hiệp hội nếu cần
                  hỗ trợ.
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
                      if (window.confirm(`${action} hội viên ${id}?`))
                        await member.mutate(`${base}/${action}`, { ...f, version: version(m) });
                    }}
                  />
                </details>
              ) : null}
              {association && m.status === 'PENDING_FEE' && !m.billingInvoiceId ? (
                <Button
                  disabled={!member.writable}
                  onClick={async () => {
                    const result = await member.mutate(`${base}/billing-invoice/retry`, {
                      version: version(m),
                    });
                    if (result.status === 'success') setInvoiceResult(row(result.value));
                  }}
                >
                  Thử tạo lại hóa đơn
                </Button>
              ) : null}
              {invoiceResult ? (
                <Alert>
                  Tạo hóa đơn: {text(invoiceResult, 'invoiceProvisioningStatus')}. Trạng thái hội
                  viên: {text(row(invoiceResult.membership), 'status')}. Chưa có hóa đơn không xác
                  nhận miễn phí.
                </Alert>
              ) : null}
            </RecordPanel>
            <nav className="flex flex-wrap gap-3">
              {[
                'contacts',
                'change-requests',
                'offers',
                ...(association ? ['tags', 'history'] : []),
              ].map((s) => (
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
                        : s === 'tags'
                          ? 'Nhãn'
                          : 'Lịch sử'}
                </Button>
              ))}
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
                      : section === 'tags'
                        ? 'Nhãn'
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
                  {m.billingInvoiceId ? (
                    <Alert>
                      Đổi hạng có phí chưa khả dụng. Chưa có tính lại phí hoặc phân bổ theo thời
                      gian.
                    </Alert>
                  ) : null}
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
                          requestedTierId: 'Hạng mong muốn',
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
                          fields={[
                            ...(['UPGRADE_TIER', 'DOWNGRADE_TIER'].includes(type)
                              ? [
                                  {
                                    key: 'requestedTierId',
                                    label: 'Mã hạng mới',
                                    required: true,
                                    kind: 'reference' as const,
                                  },
                                ]
                              : []),
                            reasonField,
                          ]}
                          busy={!writable}
                          onSave={async (f) => {
                            await write(`${base}/change-requests`, {
                              ...f,
                              requestType: type,
                              requestedTierId: f.requestedTierId ?? null,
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
              {section === 'tags' ? (
                <>
                  {items.map((r) => (
                    <div key={text(r, 'membershipTagId')}>
                      <RecordFacts value={r} fields={{ name: 'Nhãn', description: 'Mô tả' }} />
                      <ConfirmAction
                        title={`Bỏ nhãn ${text(r, 'name')}`}
                        disabled={!writable}
                        onConfirm={() =>
                          void write(`${base}/tags/${r.membershipTagId}`, {}, 'DELETE')
                        }
                      />
                    </div>
                  ))}
                  <RecordForm
                    fields={[
                      {
                        key: 'tagId',
                        label: 'Mã nhãn từ danh mục',
                        required: true,
                        kind: 'reference',
                      },
                    ]}
                    busy={!writable}
                    label="Gắn nhãn"
                    onSave={async (f) => {
                      await write(`${base}/tags/${f.tagId}`, {}, 'PUT');
                    }}
                  />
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

export function UnitMembersPage() {
  const { unitId = '' } = useParams();
  const { accessContext } = useAuth();
  const tenantId = accessContext.status === 'resolved' ? accessContext.scopeId : null;
  const [page, setPage] = useState(1);
  const base = `${associationPath(tenantId ?? '')}/units/${unitId}/memberships`;
  const resource = useResource<Row>(base, { page, pageSize: 20 });
  return (
    <div className="w-full max-w-4xl space-y-6">
      <h1 className="text-h1 font-bold">Hội viên trong đơn vị</h1>
      <Alert>Liên kết đơn vị không cấp quyền IAM tại UNIT.</Alert>
      <ResourceFeedback {...resource} />
      {resource.data
        ? rows(resource.data.items).map((r, i) => (
            <RecordFacts
              key={i}
              value={{ ...row(r.participation), effectivelyActive: r.effectivelyActive }}
              fields={{
                membershipId: 'Hội viên',
                effectivelyActive: 'Có hiệu lực',
                status: 'Trạng thái',
                joinedAt: 'Ngày tham gia',
                leftAt: 'Ngày rời',
              }}
            />
          ))
        : null}
      <UnitLinkForm base={base} resource={resource} />
      {resource.data ? (
        <PageControls page={page} total={Number(resource.data.total)} onPage={setPage} />
      ) : null}
    </div>
  );
}

function UnitLinkForm({
  base,
  resource,
}: {
  base: string;
  resource: ReturnType<typeof useResource<Row>>;
}) {
  const { accessContext } = useAuth();
  const tenantId = accessContext.status === 'resolved' ? accessContext.scopeId : null;
  const [id, setId] = useState('');
  const membership = useResource<Row>(
    id ? `${associationPath(tenantId ?? '')}/memberships/${id}` : null,
  );
  return (
    <RecordPanel title="Tham gia / rời đơn vị">
      <RecordForm
        fields={[{ key: 'membershipId', label: 'Mã hội viên', required: true, kind: 'reference' }]}
        onSave={(f) => setId(String(f.membershipId))}
        label="Kiểm tra hội viên"
      />
      <ResourceFeedback {...membership} />
      {membership.data ? (
        <>
          <RecordFacts
            value={membership.data}
            fields={{ membershipId: 'Hội viên', status: 'Trạng thái' }}
          />
          <RecordForm
            fields={[
              {
                key: 'action',
                label: 'Liên kết',
                required: true,
                options: { join: 'Tham gia', leave: 'Rời đơn vị' },
              },
            ]}
            busy={!resource.writable || !membership.writable}
            onSave={async (f) => {
              if (window.confirm(`${f.action} hội viên ${id} với đơn vị?`))
                await resource.mutate(`${base}/${id}/${f.action}`, {
                  version: version(membership.data ?? {}),
                });
              membership.reload();
            }}
          />
        </>
      ) : null}
    </RecordPanel>
  );
}
