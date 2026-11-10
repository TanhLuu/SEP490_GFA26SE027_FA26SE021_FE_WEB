import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { RegistrationDetailPage } from './RegistrationDetailPage';

import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { EntityName } from '@/features/directory';
import { useResource } from '@/shared/hooks/useResource';
import { row, rows, text, type Row } from '@/shared/types/records';
import { Alert, Button, Icon, PageHeader, StatusBadge } from '@/shared/ui';
import { RecordFacts, RecordPanel, ResourceFeedback } from '@/shared/ui/RecordView';
import { adminCompanyApi, registrationApi } from '../api/companyApi';
import { CompanyVerificationTab } from '../components/VerificationAdmin';

import { CompanyStatusPanel, CompanyOwnerContacts } from '../components/AdminCompanyPanels';
import { statuses, statusTones, date } from '../model/adminCompanyLabels';
import { useBodyClass } from '@/shared/hooks/useBodyClass';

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

  const displayName = company ? text(company, 'displayName') || text(company, 'legalName') : '';
  const status = company ? text(company, 'status') : '';
  const [detailTab, setDetailTab] = useState<
    'legal' | 'management' | 'associations' | 'verification'
  >(() => (detailSearch.get('tab') === 'associations' ? 'associations' : 'legal'));
  const scrolledRegistration = useRef('');
  useEffect(() => {
    if (
      detailTab !== 'associations' ||
      !registrationId ||
      detailSearch.get('tab') !== 'associations' ||
      scrolledRegistration.current === registrationId
    )
      return;
    const section = document.getElementById('registration');
    if (section) {
      section.scrollIntoView?.({ block: 'start' });
      scrolledRegistration.current = registrationId;
    }
  }, [detailTab, registrationId, detailSearch, resource.data]);

  return (
    <ManagementWorkspace
      className="sa-company-detail"
      category="Hồ sơ doanh nghiệp"
      icon="business"
      back={
        <>
          <div className="flex items-center gap-2 text-sm text-fg-muted">
            <Link
              className="inline-flex items-center gap-1.5 font-medium text-fg-secondary hover:text-primary transition-colors"
              to={companyId ? '/admin/companies' : '/admin/companies?tab=registrations'}
            >
              <Icon name="arrowLeft" className="h-4 w-4" />
              <span>{companyId ? 'Danh sách doanh nghiệp' : 'Hồ sơ đăng ký'}</span>
            </Link>
            <span>/</span>
            <span className="text-fg font-medium truncate max-w-md">
              {displayName || 'Chi tiết'}
            </span>
          </div>
        </>
      }
      header={
        <>
          <PageHeader
            title={displayName || 'Chi tiết doanh nghiệp'}
            description={
              company
                ? `Mã số thuế: ${text(company, 'taxId') || 'Chưa cập nhật'} · Quản lý bởi BizConnect Platform`
                : 'Đang tải thông tin doanh nghiệp...'
            }
            meta={
              company ? (
                <StatusBadge
                  label={statuses[status] ?? 'Chờ xác minh'}
                  tone={statusTones[status] ?? 'neutral'}
                />
              ) : undefined
            }
          />
        </>
      }
      feedback={
        <>
          <ResourceFeedback {...resource} />
          {resource.error?.status === 404 ? (
            <Alert tone="warning">
              Doanh nghiệp không tồn tại hoặc chưa được duyệt vào hệ thống.
            </Alert>
          ) : null}
        </>
      }
    >
      {company ? (
        <div className="space-y-6">
          {/* Quick Metrics Bar */}
          <div className="sa-summary-cards grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-medium text-fg-muted uppercase tracking-wider">
                Mã số thuế
              </p>
              <p className="mt-1 font-mono text-lg font-bold text-fg">
                {text(company, 'taxId') || '—'}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-medium text-fg-muted uppercase tracking-wider">
                Ngày duyệt
              </p>
              <p className="mt-1 text-sm font-semibold text-fg">{date(company.verifiedAt)}</p>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-medium text-fg-muted uppercase tracking-wider">
                Email liên hệ
              </p>
              <p className="mt-1 text-sm font-semibold text-fg truncate">
                {text(company, 'email') || '—'}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-medium text-fg-muted uppercase tracking-wider">
                Số điện thoại
              </p>
              <p className="mt-1 text-sm font-semibold text-fg">{text(company, 'phone') || '—'}</p>
            </div>
          </div>

          {/* Company Detail Tabs Navigation */}
          <div className="flex border-b border-border gap-2" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={detailTab === 'legal'}
              onClick={() => setDetailTab('legal')}
              className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-all -mb-px ${
                detailTab === 'legal'
                  ? 'border-primary text-primary bg-primary/5 rounded-t-lg'
                  : 'border-transparent text-fg-muted hover:text-fg hover:border-border'
              }`}
            >
              <Icon name="document" className="h-4 w-4" />
              <span>Hồ sơ pháp lý & Ngành nghề</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={detailTab === 'management'}
              onClick={() => setDetailTab('management')}
              className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-all -mb-px ${
                detailTab === 'management'
                  ? 'border-primary text-primary bg-primary/5 rounded-t-lg'
                  : 'border-transparent text-fg-muted hover:text-fg hover:border-border'
              }`}
            >
              <Icon name="shield" className="h-4 w-4" />
              <span>Quản trị & Tài khoản</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={detailTab === 'associations'}
              onClick={() => setDetailTab('associations')}
              className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-all -mb-px ${
                detailTab === 'associations'
                  ? 'border-primary text-primary bg-primary/5 rounded-t-lg'
                  : 'border-transparent text-fg-muted hover:text-fg hover:border-border'
              }`}
            >
              <Icon name="association" className="h-4 w-4" />
              <span>Hiệp hội tham gia & Đăng ký</span>
            </button>
            {companyId ? (
              <button
                type="button"
                role="tab"
                aria-selected={detailTab === 'verification'}
                onClick={() => setDetailTab('verification')}
                className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-all -mb-px ${
                  detailTab === 'verification'
                    ? 'border-primary text-primary bg-primary/5 rounded-t-lg'
                    : 'border-transparent text-fg-muted hover:text-fg hover:border-border'
                }`}
              >
                <Icon name="shield" className="h-4 w-4" />
                <span>Xác minh & lịch sử</span>
              </button>
            ) : null}
          </div>

          {/* Tab 1: Legal Profile & Industries */}
          {detailTab === 'legal' && (
            <div className="space-y-4">
              <RecordPanel title="Thông tin pháp lý & Hồ sơ">
                <RecordFacts
                  value={{
                    ...company,
                    email: text(company, 'email') || 'Không có',
                    phone: text(company, 'phone') || 'Không có',
                    address: text(company, 'address') || 'Không có',
                  }}
                  fields={{
                    legalName: 'Tên pháp lý',
                    taxId: 'Mã số thuế',
                    email: 'Email doanh nghiệp',
                    phone: 'Số điện thoại doanh nghiệp',
                    address: 'Địa chỉ doanh nghiệp',
                    status: 'Trạng thái',
                    foundedDate: 'Ngày thành lập',
                    description: 'Giới thiệu',
                    verifiedAt: 'Ngày duyệt',
                  }}
                  renderValue={(key) =>
                    key === 'status'
                      ? (statuses[text(company, key)] ?? 'Chờ xác minh')
                      : key === 'verifiedAt'
                        ? date(company[key])
                        : key === 'foundedDate'
                          ? new Date(String(company[key])).toLocaleDateString('vi-VN', {
                              timeZone: 'Asia/Ho_Chi_Minh',
                            })
                          : text(company, key) || 'Không có'
                  }
                />

                {profile ? (
                  <div className="mt-5 pt-4 border-t border-border">
                    <p className="text-xs font-semibold text-fg-muted uppercase tracking-wider mb-2">
                      Ngành nghề hoạt động
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {rows(profile.industries).length === 0 ? (
                        <span className="text-sm text-fg-secondary">
                          Chưa phân loại ngành nghề.
                        </span>
                      ) : (
                        rows(profile.industries).map((industry) => (
                          <span
                            key={text(industry, 'industryId') || text(industry, 'code')}
                            className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary border border-primary/20"
                          >
                            {text(industry, 'name')}
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                ) : null}
              </RecordPanel>
              <div className="flex justify-end">
                <Button onClick={() => setDetailTab('management')}>
                  Tiếp theo <Icon name="arrowRight" className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* Tab 2: Management & Owner Accounts */}
          {detailTab === 'management' && (
            <div className="space-y-4">
              <div className="management-editor-columns">
                {companyId && company.verifiedAt ? (
                  <CompanyStatusPanel
                    company={company}
                    changedBy={text(resource.data ?? {}, 'statusChangedByAccountId')}
                    onChanged={resource.reload}
                  />
                ) : null}

                {resolvedCompanyId && company.verifiedAt ? (
                  <CompanyOwnerContacts
                    companyId={resolvedCompanyId}
                    companyActive={text(company, 'status') === 'ACTIVE'}
                  />
                ) : (
                  <div className="rounded-xl border border-border bg-surface p-6 text-center text-sm text-fg-muted">
                    Doanh nghiệp chưa hoàn tất xác minh để thiết lập tài khoản quản trị.
                  </div>
                )}
              </div>
              {company.verifiedAt ? (
                <div className="flex justify-end">
                  <Button onClick={() => setDetailTab('associations')}>
                    Tiếp theo <Icon name="arrowRight" className="h-4 w-4" />
                  </Button>
                </div>
              ) : null}
            </div>
          )}

          {detailTab === 'verification' && companyId ? (
            <CompanyVerificationTab
              companyId={companyId}
              verified={!!company.verifiedAt}
              onDecided={resource.reload}
            />
          ) : null}

          {/* Tab 3: Joined Tenants & Registration */}
          {detailTab === 'associations' && (
            <div className="space-y-4">
              <div className="management-editor-columns">
                {profile ? (
                  <RecordPanel title="Hiệp hội đã tham gia">
                    {rows(resource.data?.memberships).length === 0 ? (
                      <p className="text-sm text-fg-muted py-2">
                        Doanh nghiệp chưa tham gia hiệp hội nào trên nền tảng.
                      </p>
                    ) : (
                      <div className="divide-y divide-border">
                        {rows(resource.data?.memberships).map((member) => (
                          <div
                            key={text(member, 'membershipId')}
                            className="py-4 first:pt-0 last:pb-0"
                          >
                            <div className="flex items-center justify-between mb-3">
                              <Link
                                className="font-semibold text-primary hover:underline flex items-center gap-1.5"
                                to={`/admin/tenants/${text(member, 'tenantId')}`}
                              >
                                <Icon name="association" className="h-4 w-4 text-fg-muted" />
                                <EntityName kind="tenant" id={text(member, 'tenantId')} />
                              </Link>
                              <span className="text-xs px-2.5 py-1 rounded-full bg-subtle text-fg font-medium">
                                {statuses[text(member, 'status')] ?? text(member, 'status')}
                              </span>
                            </div>
                            <RecordFacts
                              value={member}
                              fields={{
                                startsAt: 'Bắt đầu',
                                endsAt: 'Kết thúc',
                                createdAt: 'Ngày gia nhập',
                              }}
                              renderValue={(key) => date(member[key])}
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </RecordPanel>
                ) : null}

                {registrationId ? (
                  <div id="registration" className="scroll-mt-6">
                    <RegistrationDetailPage
                      key={registrationId}
                      admin
                      embedded
                      registrationId={registrationId}
                      onChanged={resource.reload}
                    />
                  </div>
                ) : null}
              </div>
              {company.verifiedAt && companyId ? (
                <div className="flex justify-end">
                  <Button onClick={() => setDetailTab('verification')}>
                    Tiếp theo <Icon name="arrowRight" className="h-4 w-4" />
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </div>
      ) : null}
    </ManagementWorkspace>
  );
}
