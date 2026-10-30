import { AssociationAvailabilityNotice } from '@/features/tenant/components/AssociationAvailabilityNotice';
import { EntityName } from '@/features/directory/components/DisplayNames';
import { TenantColorScope } from '@/features/tenant/components/TenantColorScope';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { apiRequest } from '@/core/api';
import { useAuth } from '@/core/auth';
import { normalizeError } from '@/core/errors';
import { useWorkflowResource as useResource } from '@/features/membership/model/useWorkflowResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { row, rows, text, type Row } from '@/shared/types/records';
import { Alert, EmptyBlock, PageHeader, StatusBadge, Icon } from '@/shared/ui';
import { formatDate, formatMoney } from '@/shared/utils/formatMoney';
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
import { BusinessWorkspaceHero } from '@/shared/ui/BusinessWorkspaceHero';
import '@/styles/business-join.css';

/** The business's own association memberships. */
export function OwnMemberships() {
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
      <div className="grid gap-4 md:grid-cols-2">
        {resource.data
          ? rows(resource.data.items).map((r) => {
              const id = text(r, 'membershipId');
              return (
                <article
                  key={id}
                  className="biz-membership-card flex flex-col rounded-xl border border-border bg-surface p-5 shadow-card"
                  data-status={text(r, 'status')}
                >
                  <div className="mb-4 flex items-start gap-3">
                    <span className="biz-membership-icon rounded-lg bg-primary-subtle p-2 text-primary">
                      <Icon name="association" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h2 className="text-h3 font-semibold">
                        <EntityName kind="tenant" id={text(r, 'tenantId')} />
                      </h2>
                      <div className="mt-2">
                        <StatusBadge
                          label={membershipStatus[text(r, 'status')] ?? 'Đang cập nhật'}
                          tone={
                            r.status === 'ACTIVE'
                              ? 'success'
                              : r.status === 'PENDING_FEE' || r.status === 'SUSPENDED'
                                ? 'warning'
                                : 'neutral'
                          }
                        />
                      </div>
                    </div>
                  </div>
                  <AssociationAvailabilityNotice tenantId={text(r, 'tenantId')} />
                  <dl className="mb-5 grid gap-4 sm:grid-cols-2">
                    <div>
                      <dt className="text-caption text-fg-muted">
                        {r.status === 'CANCELLED' || r.status === 'EXPIRED'
                          ? 'Gói gần nhất'
                          : 'Gói hội viên'}
                      </dt>
                      <dd className="mt-1 font-medium">
                        {r.startsAt && r.packageId ? (
                          <EntityName
                            kind="package"
                            id={text(r, 'packageId')}
                            name={text(r, 'packageName')}
                          />
                        ) : (
                          'Chưa kích hoạt gói'
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-caption text-fg-muted">
                        {r.status === 'CANCELLED' || r.status === 'EXPIRED'
                          ? 'Kỳ gói gần nhất kết thúc'
                          : 'Có hiệu lực đến'}
                      </dt>
                      <dd className="mt-1 font-medium">
                        {r.endsAt ? formatDate(text(r, 'endsAt')) : 'Chưa có kỳ đã thanh toán'}
                      </dd>
                    </div>
                  </dl>
                  <div className="mt-auto border-t border-border pt-4">
                    <Link
                      className={buttonClassName(
                        r.status === 'PENDING_FEE' || r.status === 'EXPIRED'
                          ? 'primary'
                          : 'outline',
                      )}
                      to={`/business/memberships/${id}${r.status === 'CANCELLED' ? '?section=history' : ''}`}
                    >
                      {membershipNextStep[text(r, 'status')] ?? 'Xem chi tiết'}
                      <Icon name="arrowRight" className="h-4 w-4" />
                    </Link>
                  </div>
                </article>
              );
            })
          : null}
      </div>
      {resource.data && rows(resource.data.items).length === 0 ? (
        <Alert>
          Doanh nghiệp chưa tham gia hiệp hội nào. Chọn “Tìm hiệp hội để tham gia” để bắt đầu.
        </Alert>
      ) : null}
      {resource.data && Number(resource.data.total) > 20 ? (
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
  return (
    <div className="biz-join-page mx-auto w-full max-w-6xl space-y-6">
      <BusinessWorkspaceHero icon="association" label="Mở rộng mạng lưới doanh nghiệp">
        <PageHeader
          title="Tìm hiệp hội để tham gia"
          description="Chọn hiệp hội → Gửi hồ sơ → Chờ chấp nhận → Chọn gói và thanh toán."
          breadcrumbs={[
            { label: 'Hiệp hội & gói', to: '/business/memberships' },
            { label: 'Tìm hiệp hội' },
          ]}
        />
      </BusinessWorkspaceHero>
      <ol className="biz-join-steps" aria-label="Các bước gia nhập hiệp hội">
        {[
          ['Chọn hiệp hội', 'Tìm cộng đồng phù hợp'],
          ['Gửi hồ sơ', 'Dùng hồ sơ doanh nghiệp'],
          ['Chờ chấp nhận', 'Hiệp hội xét duyệt'],
          ['Chọn gói & thanh toán', 'Sau khi được chấp nhận'],
        ].map(([title, description], index) => (
          <li key={title}>
            <span className="biz-join-step-number" aria-hidden="true">
              {index + 1}
            </span>
            <div>
              <strong>{title}</strong>
              <span>{description}</span>
            </div>
          </li>
        ))}
      </ol>
      <ResourceFeedback {...relationships} />
      <ResourceFeedback
        loading={lookup.pending}
        busy={create.pending}
        error={error}
        reload={() => setError(undefined)}
      />
      <div className="biz-join-workspace grid items-start gap-6 lg:grid-cols-2">
        <RecordPanel
          title={
            <span className="biz-join-panel-title">
              <Icon name="compass" />
              Chọn hiệp hội
            </span>
          }
        >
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
        <div className="biz-join-detail space-y-6">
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
                  Gửi yêu cầu gia nhập bằng hồ sơ doanh nghiệp đã được Super Admin duyệt. Sau khi
                  hiệp hội chấp nhận, bạn chọn gói hội viên và thanh toán.
                </Alert>
                <RecordPanel
                  title={
                    <span className="biz-join-panel-title">
                      <Icon name="business" />
                      Tạo yêu cầu gia nhập
                    </span>
                  }
                >
                  <p className="mb-3 font-semibold">
                    <EntityName kind="tenant" id={tenant} />
                  </p>
                  <p className="mb-4 text-body text-fg-secondary">
                    Xem lại hồ sơ ở bước tiếp theo. Chỉ gửi tới hiệp hội khi bạn xác nhận.
                  </p>
                  <RecordForm
                    fields={[]}
                    busy={create.pending || uncertain}
                    label="Xem trước yêu cầu"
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
                </RecordPanel>{' '}
                <h2 className="text-h3 font-semibold">Các gói để tham khảo</h2>
                <p className="text-body text-fg-secondary">
                  Bạn sẽ chọn gói sau khi được chấp nhận gia nhập.
                </p>
                {rows(options.packages).map((r) => (
                  <RecordPanel key={text(r, 'packageId')} title={text(r, 'name')}>
                    <p className="text-h3 font-semibold text-primary">
                      {formatMoney(Number(r.price))} đ{' '}
                      <span className="text-body font-normal text-fg-muted">
                        / {r.billingCycle === 'YEARLY' ? 'năm' : 'tháng'}
                      </span>
                    </p>
                    {r.description ? (
                      <p className="mt-2 text-body text-fg-secondary">{text(r, 'description')}</p>
                    ) : null}
                  </RecordPanel>
                ))}
              </div>
            </TenantColorScope>
          ) : !lookup.pending ? (
            <div className="biz-join-preview">
              <EmptyBlock
                icon="association"
                title="Chọn một hiệp hội để xem các gói và tạo yêu cầu gia nhập"
              />
              <p className="biz-join-preview-hint">
                Thông tin gia nhập và các gói hội viên sẽ xuất hiện tại đây.
              </p>
              <div className="biz-join-preview-note">
                <Icon name="shield" />
                Chỉ chọn gói và thanh toán sau khi được hiệp hội chấp nhận.
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
