import { TableRow } from '@/shared/ui/TableRow';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { RegistrationDetailPage } from './RegistrationDetailPage';

import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { EntityName } from '@/features/directory';
import { useResource } from '@/shared/hooks/useResource';
import { row, rows, text, type Row } from '@/shared/types/records';
import { Alert, Icon, StatusBadge } from '@/shared/ui';
import { DetailTabs } from '@/shared/ui/DetailTabs';
import { InfoGroup } from '@/shared/ui/InfoGroup';
import { LIST_SCROLL, LIST_TD, LIST_TH } from '@/shared/ui/ListToolbar';
import { FillPageArea, ScrollPanel } from '@/shared/ui/ScrollPanel';
import { ResourceFeedback } from '@/shared/ui/RecordView';
import { adminCompanyApi, registrationApi } from '../api/companyApi';
import { CompanyVerificationTab } from '../components/VerificationAdmin';
import { TaxRegistryCheck } from '../components/TaxRegistryCheck';

import {
  CompanyOwnerContacts,
  CompanyStatusAction,
  CompanyStatusNote,
} from '../components/AdminCompanyPanels';
import { statuses, statusTones, date } from '../model/adminCompanyLabels';
import { useBodyClass } from '@/shared/hooks/useBodyClass';

type CompanyTab = 'overview' | 'memberships' | 'registration' | 'dossier';

const foundedOn = (value: unknown) =>
  value
    ? new Date(String(value)).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
    : null;

export function AdminCompanyDetailPage() {
  useBodyClass('sa-company-detail-open');
  const { companyId = '', id = '' } = useParams();
  const [detailSearch] = useSearchParams();
  const resource = useResource<Row>(
    (signal) =>
      companyId
        ? adminCompanyApi.company(companyId, signal)
        : registrationApi.get(id, true, signal),
    [companyId, id],
  );
  const profile = resource.data && companyId ? row(resource.data.profile) : null;
  const company = resource.data ? row(companyId ? profile?.company : resource.data.company) : null;
  const resolvedCompanyId = companyId || (company ? text(company, 'companyId') : '');
  const registrationId = companyId ? text(resource.data ?? {}, 'registrationId') : id;
  // `rows` rejects a missing list; a registration (or data still loading) has no memberships.
  const memberships = Array.isArray(resource.data?.memberships)
    ? rows(resource.data.memberships)
    : [];

  const legalName = company ? text(company, 'legalName') : '';
  const displayName = company ? text(company, 'displayName') || legalName : '';
  const status = company ? text(company, 'status') : '';
  // A registration still under review opens on its documents and decision.
  const [detailTab, setDetailTab] = useState<CompanyTab>(() =>
    !companyId
      ? 'registration'
      : detailSearch.get('tab') === 'associations'
        ? 'dossier'
        : 'overview',
  );

  const tabs = [
    { id: 'overview' as const, label: 'Tổng quan' },
    ...(companyId
      ? [{ id: 'memberships' as const, label: 'Hiệp hội tham gia', count: memberships.length }]
      : []),
    ...(companyId
      ? [{ id: 'dossier' as const, label: 'Hồ sơ & xác minh' }]
      : registrationId
        ? [{ id: 'registration' as const, label: 'Hồ sơ đăng ký' }]
        : []),
  ];

  return (
    <ManagementWorkspace
      className="sa-company-detail"
      category="Hồ sơ doanh nghiệp"
      icon="business"
      header={
        <section
          aria-labelledby="company-detail-title"
          className="flex flex-wrap items-center gap-3 rounded-[14px] border border-border bg-surface px-4 py-3"
        >
          <Link
            to={companyId ? '/admin/companies' : '/admin/companies?tab=registrations'}
            aria-label={companyId ? 'Quay lại danh sách doanh nghiệp' : 'Quay lại hồ sơ đăng ký'}
            title={companyId ? 'Danh sách doanh nghiệp' : 'Hồ sơ đăng ký'}
            className="inline-grid size-9 shrink-0 place-items-center rounded-[10px] text-fg-secondary transition-colors hover:bg-subtle hover:text-fg"
          >
            <Icon name="chevronLeft" className="h-5 w-5" />
          </Link>
          <span
            aria-hidden="true"
            className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-primary-subtle text-sm font-bold text-primary"
          >
            {(displayName || '?').trim().slice(0, 2).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
              <h1
                id="company-detail-title"
                className="truncate text-lg leading-6 font-semibold text-fg"
              >
                {displayName || 'Chi tiết doanh nghiệp'}
              </h1>
              {company ? (
                <StatusBadge
                  label={
                    company.registrationCancelledAt
                      ? 'Đã hủy đăng ký'
                      : (statuses[status] ?? 'Chờ xác minh')
                  }
                  tone={statusTones[status] ?? 'neutral'}
                />
              ) : null}
            </div>
            {company ? (
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[13px] text-fg-secondary">
                {legalName && legalName !== displayName ? (
                  <>
                    <span className="truncate">{legalName}</span>
                    <span aria-hidden="true">·</span>
                  </>
                ) : null}
                <span>MST {text(company, 'taxId') || 'chưa cập nhật'}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {company.verifiedAt ? `Duyệt ngày ${date(company.verifiedAt)}` : 'Chưa duyệt'}
                </span>
              </p>
            ) : null}
          </div>
          {companyId && company?.verifiedAt ? (
            <CompanyStatusAction company={company} onChanged={resource.reload} />
          ) : null}
        </section>
      }
      feedback={
        <>
          <ResourceFeedback {...resource} />
          {resource.error?.status === 404 ? (
            <Alert tone="warning">
              Doanh nghiệp không tồn tại hoặc chưa được duyệt vào hệ thống.
            </Alert>
          ) : null}
          {company && companyId ? (
            <CompanyStatusNote
              company={company}
              changedBy={text(resource.data ?? {}, 'statusChangedByAccountId')}
            />
          ) : null}
        </>
      }
    >
      {company ? (
        <>
          <DetailTabs
            label="Thông tin doanh nghiệp"
            idPrefix="sa-company"
            active={detailTab}
            onSelect={setDetailTab}
            tabs={tabs}
          />
          {/* Each tab fills the rest of the screen; long content scrolls inside its own panel. */}
          <FillPageArea
            role="tabpanel"
            id="sa-company-tab-panel"
            aria-labelledby={`sa-company-${detailTab}-tab`}
            tabIndex={0}
            className="flex flex-col focus-visible:outline-none"
          >
            {detailTab === 'overview' ? (
              <ScrollPanel title="Thông tin doanh nghiệp" className="lg:h-full">
                <div className="flex flex-col gap-5">
                  <InfoGroup
                    title="Pháp lý"
                    items={[
                      ['Tên pháp lý', legalName],
                      ['Tên hiển thị', text(company, 'displayName')],
                      ['Mã số thuế', text(company, 'taxId')],
                      ['Ngày thành lập', foundedOn(company.foundedDate)],
                    ]}
                  />
                  <TaxRegistryCheck
                    key={text(company, 'taxId')}
                    taxId={text(company, 'taxId')}
                    legalName={legalName}
                    address={text(company, 'address')}
                  />
                  <InfoGroup
                    title="Liên hệ"
                    items={[
                      ['Email', text(company, 'email')],
                      ['Số điện thoại', text(company, 'phone')],
                      ['Địa chỉ', text(company, 'address'), true],
                    ]}
                  />
                  {resolvedCompanyId && company.verifiedAt ? (
                    <CompanyOwnerContacts
                      companyId={resolvedCompanyId}
                      companyActive={status === 'ACTIVE'}
                    />
                  ) : null}
                  {text(company, 'description') ? (
                    <section aria-label="Giới thiệu" className="flex flex-col gap-1.5">
                      <h3 className="text-[12.5px] font-semibold! text-fg-secondary">Giới thiệu</h3>
                      <p className="text-sm whitespace-pre-line text-fg">
                        {text(company, 'description')}
                      </p>
                    </section>
                  ) : null}
                  {profile ? (
                    <section aria-label="Ngành nghề hoạt động" className="flex flex-col gap-2">
                      <h3 className="text-[12.5px] font-semibold! text-fg-secondary">
                        Ngành nghề hoạt động
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {rows(profile.industries).length === 0 ? (
                          <span className="text-sm text-fg-secondary">
                            Chưa phân loại ngành nghề.
                          </span>
                        ) : (
                          rows(profile.industries).map((industry) => (
                            <span
                              key={text(industry, 'industryId') || text(industry, 'code')}
                              className="rounded-full bg-primary-subtle px-3 py-1 text-xs font-medium text-primary"
                            >
                              {text(industry, 'name')}
                            </span>
                          ))
                        )}
                      </div>
                    </section>
                  ) : null}
                </div>
              </ScrollPanel>
            ) : null}

            {detailTab === 'memberships' ? (
              <ScrollPanel
                title="Hiệp hội đã tham gia"
                description={`${memberships.length} hiệp hội`}
                className="lg:h-full"
                bodyClassName="p-0"
              >
                {memberships.length === 0 ? (
                  <p className="px-5 py-6 text-sm text-fg-secondary">
                    Doanh nghiệp chưa tham gia hiệp hội nào trên nền tảng.
                  </p>
                ) : (
                  <div className={LIST_SCROLL}>
                    <table className="w-full border-collapse">
                      <thead>
                        <tr>
                          <th className={LIST_TH}>Hiệp hội</th>
                          <th className={LIST_TH}>Trạng thái</th>
                          <th className={LIST_TH}>Hiệu lực</th>
                          <th className={LIST_TH}>Gia nhập</th>
                        </tr>
                      </thead>
                      <tbody>
                        {memberships.map((member) => (
                          <TableRow
                            key={text(member, 'membershipId')}
                            href={`/admin/tenants/${text(member, 'tenantId')}`}
                          >
                            <td className={LIST_TD}>
                              <Link
                                className="font-medium text-primary hover:underline"
                                to={`/admin/tenants/${text(member, 'tenantId')}`}
                              >
                                <EntityName kind="tenant" id={text(member, 'tenantId')} />
                              </Link>
                            </td>
                            <td className={LIST_TD}>
                              {statuses[text(member, 'status')] ?? text(member, 'status')}
                            </td>
                            <td className={`${LIST_TD} tabular-nums`}>
                              {date(member.startsAt)} – {date(member.endsAt)}
                            </td>
                            <td className={`${LIST_TD} tabular-nums`}>{date(member.createdAt)}</td>
                          </TableRow>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </ScrollPanel>
            ) : null}

            {detailTab === 'registration' && registrationId ? (
              <RegistrationDetailPage
                key={registrationId}
                embedded
                registrationId={registrationId}
                onChanged={resource.reload}
              />
            ) : null}

            {detailTab === 'dossier' && companyId ? (
              <CompanyVerificationTab
                companyId={companyId}
                verified={!!company.verifiedAt}
                onDecided={resource.reload}
                registration={
                  registrationId ? (
                    <RegistrationDetailPage
                      key={registrationId}
                      section
                      registrationId={registrationId}
                    />
                  ) : undefined
                }
              />
            ) : null}
          </FillPageArea>
        </>
      ) : null}
    </ManagementWorkspace>
  );
}
