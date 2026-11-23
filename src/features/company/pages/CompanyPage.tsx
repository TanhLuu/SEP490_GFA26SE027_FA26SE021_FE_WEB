import { ReportSupportProblem } from '@/features/support';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { useResource } from '@/shared/hooks/useResource';
import { row, rows, text, version, type Row } from '@/shared/types/records';
import { Alert, Button, FormDialog, Icon, StatusBadge } from '@/shared/ui';
import { RecordFacts, RecordPanel, ResourceFeedback, ConfirmAction } from '@/shared/ui/RecordView';
import { IndustryAssignmentForm } from '../components/IndustryAssignmentForm';
import { CompanyDossier } from '../components/CompanyDossier';
import { CompanySectionHeading } from '../components/CompanySectionHeading';
import { PublicProfileSettings } from '../components/PublicProfileSettings';
import {
  FreeProfileForm,
  OwnerVerificationSection,
  VerificationBanner,
} from '../components/VerificationOwner';
import { useVerificationCases } from '../model/useVerificationCases';
import { list } from '../model/verification';
import { companyApi } from '../api/companyApi';
import { companyFailureMessage } from '../model/companyProfileValidation';
import { registrationDate } from '../model/registrationPresentation';
import '@/styles/business-company.css';
import { PublicCompanyContent } from '../components/PublicCompanyContent';

const SECTIONS = [
  ['information', 'Thông tin doanh nghiệp'],
  ['documents', 'Hồ sơ & giấy tờ'],
  ['history', 'Lịch sử hồ sơ'],
  ['verification', 'Xác minh & thay đổi'],
  ['public', 'Thông tin công khai'],
] as const;

export function CompanyPage() {
  const { account, accessContext } = useAuth();
  const [search, setSearch] = useSearchParams();
  const section = SECTIONS.find(([key]) => key === search.get('section'))?.[0] ?? 'information';
  const companyId =
    accessContext.status === 'resolved' && accessContext.scopeType === 'COMPANY'
      ? accessContext.scopeId
      : null;
  const resource = useResource<Row>(
    companyId ? (signal) => companyApi.get(companyId, signal) : null,
    [companyId],
  );
  const verification = useVerificationCases(companyId);
  const [editing, setEditing] = useState(false);
  const [addingIndustry, setAddingIndustry] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const company = resource.data ? row(resource.data.company) : null;
  const status = text(company ?? {}, 'status');
  const writable = resource.writable && status === 'ACTIVE';
  const industries = resource.data ? rows(resource.data.industries) : [];
  const registrationId = text(resource.data ?? {}, 'registrationId');
  return (
    <div className="biz-company-page mx-auto w-full max-w-6xl space-y-6">
      <ResourceFeedback {...resource} message={companyFailureMessage(resource.error?.code)} />
      {!companyId ? (
        <Alert>Quyền chủ doanh nghiệp chưa được xác nhận.</Alert>
      ) : (
        <ReportSupportProblem area="business" />
      )}
      {company ? (
        <>
          <header className="biz-company-hero relative overflow-hidden rounded-3xl p-6 text-fg-on-action shadow-card md:p-8">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -right-24 -top-40 h-96 w-96 rounded-full border border-white/15"
            />
            <div className="relative flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
              <div className="flex min-w-0 items-center gap-4">
                <div className="biz-company-avatar inline-flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-white/30">
                  <Icon name="business" className="h-7 w-7" />
                </div>
                <div className="min-w-0 space-y-2">
                  <p className="biz-company-eyebrow text-caption font-semibold uppercase tracking-[0.2em] text-white/70">
                    Doanh nghiệp của tôi
                  </p>
                  <h1 className="break-words text-[2rem] font-semibold leading-tight sm:text-[2.5rem]">
                    {text(company, 'displayName')}
                  </h1>
                  <p className="biz-company-tax text-body text-white/80">
                    Mã số thuế: <span>{text(company, 'taxId') || 'Không có'}</span>
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <StatusBadge
                      label={
                        status === 'ACTIVE'
                          ? 'Đang hoạt động'
                          : status === 'SUSPENDED'
                            ? 'Đang đình chỉ'
                            : status === 'DEACTIVATED'
                              ? 'Ngừng hoạt động'
                              : 'Chưa xác định'
                      }
                      tone={
                        status === 'ACTIVE'
                          ? 'success'
                          : status === 'SUSPENDED'
                            ? 'danger'
                            : 'neutral'
                      }
                    />
                    {company.verifiedAt ? (
                      <p className="biz-company-verification inline-flex items-center gap-1.5 text-caption text-white/70">
                        <Icon name="shield" className="h-3.5 w-3.5" />
                        SA duyệt ngày {registrationDate(company.verifiedAt)}
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>
              <div className="biz-company-actions flex flex-wrap gap-3 [&_button]:!border-white/30 [&_button:first-child]:!bg-white [&_button:first-child]:!text-primary [&_button+button]:!bg-transparent [&_button+button]:!text-white">
                <Button
                  disabled={!writable}
                  onClick={() => {
                    setSearch({ section: 'information' });
                    setEditing(true);
                  }}
                >
                  <Icon name="document" className="h-4 w-4" />
                  Sửa giới thiệu
                </Button>
                {section !== 'public' ? (
                  <Button
                    variant="outline"
                    disabled={resource.loading || status !== 'ACTIVE'}
                    onClick={() => setPreviewing(true)}
                  >
                    <Icon name="layout" className="h-4 w-4" />
                    Xem trước trang công khai
                  </Button>
                ) : null}
              </div>
            </div>
          </header>
          <VerificationBanner cases={list(verification.data)} />
          <nav
            aria-label="Nội dung doanh nghiệp"
            className="biz-company-tabs flex gap-1 self-start overflow-x-auto rounded-2xl p-1.5"
          >
            {SECTIONS.map(([key, label]) => (
              <Link
                key={key}
                to={`?section=${key}`}
                aria-current={section === key ? 'page' : undefined}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-body transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${section === key ? 'bg-surface font-semibold text-fg shadow-sm' : 'font-medium text-fg-secondary hover:text-fg'}`}
              >
                <Icon
                  name={
                    key === 'information'
                      ? 'business'
                      : key === 'documents'
                        ? 'shield'
                        : key === 'history'
                          ? 'clock'
                          : 'platform'
                  }
                  className="h-4 w-4"
                />
                {label}
              </Link>
            ))}
          </nav>
          {section === 'information' ? (
            <div className="biz-company-information grid items-start gap-6 lg:grid-cols-3">
              <div className="space-y-6 lg:col-span-2">
                <RecordPanel
                  title={<CompanySectionHeading icon="business" title="Thông tin doanh nghiệp" />}
                >
                  <RecordFacts
                    value={{
                      ...company,
                      foundedDate: company.foundedDate
                        ? new Date(
                            `${text(company, 'foundedDate')}T00:00:00+07:00`,
                          ).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
                        : 'Không có',
                      email: company.email || 'Không có',
                      phone: company.phone || 'Không có',
                      address: company.address || 'Không có',
                    }}
                    fields={{
                      legalName: 'Tên pháp lý',
                      displayName: 'Tên hiển thị',
                      foundedDate: 'Ngày thành lập',
                      email: 'Email doanh nghiệp',
                      phone: 'Số điện thoại doanh nghiệp',
                      address: 'Địa chỉ doanh nghiệp',
                    }}
                  />
                  <div className="biz-company-description mt-5 border-t border-border pt-5">
                    <h3 className="mb-2 flex items-center gap-2 font-semibold">
                      <Icon name="document" className="h-4 w-4 text-primary" />
                      Giới thiệu
                    </h3>
                    <p className="whitespace-pre-wrap break-words text-body text-fg-secondary">
                      {text(company, 'description') || 'Không có'}
                    </p>
                  </div>
                </RecordPanel>
                <RecordPanel title={<CompanySectionHeading icon="network" title="Ngành nghề" />}>
                  <div className="flex flex-wrap gap-2">
                    {industries.map((industry) => (
                      <span
                        key={text(industry, 'industryId')}
                        className="biz-industry-chip inline-flex items-center gap-2 rounded-pill px-3 py-2 text-body font-medium"
                      >
                        <Icon name="business" className="h-3.5 w-3.5" />
                        {text(industry, 'name')}
                      </span>
                    ))}
                  </div>
                  {industries.length === 0 ? (
                    <p className="text-fg-secondary">Chưa có ngành nghề.</p>
                  ) : null}
                  <Button
                    className="mt-4"
                    variant="outline"
                    disabled={!writable}
                    onClick={() => setAddingIndustry(true)}
                  >
                    Chỉnh sửa ngành nghề
                  </Button>
                </RecordPanel>
              </div>
              <aside className="space-y-6">
                <RecordPanel title={<CompanySectionHeading icon="user" title="Người đại diện" />}>
                  <p className="mb-4 text-caption text-fg-secondary">
                    Thông tin từ tài khoản chủ doanh nghiệp.
                  </p>
                  <RecordFacts
                    value={{
                      name: account?.displayName || 'Không có',
                      email: account?.email || 'Không có',
                      phone: account?.phone || 'Không có',
                    }}
                    fields={{
                      name: 'Họ tên',
                      email: 'Email tài khoản',
                      phone: 'Số điện thoại tài khoản',
                    }}
                  />
                </RecordPanel>
                <div className="biz-company-support rounded-2xl border border-border bg-surface p-5 text-body text-fg-secondary">
                  <span className="mb-3 inline-flex items-center gap-2 font-semibold text-fg">
                    <Icon name="lock" className="h-4 w-4 text-primary" />
                    Thông tin đã được duyệt
                  </span>
                  <p>
                    Tên pháp lý, mã số thuế, tên hiển thị, thông tin liên hệ và ngày thành lập được
                    quản trị nền tảng xác minh. Muốn điều chỉnh, hãy gửi yêu cầu thay đổi để được
                    duyệt.
                  </p>
                  <Link
                    className="mt-3 inline-block font-semibold text-primary underline"
                    to="?section=verification"
                  >
                    Yêu cầu thay đổi thông tin
                  </Link>
                </div>
              </aside>
            </div>
          ) : section === 'verification' ? (
            companyId ? (
              <OwnerVerificationSection
                companyId={companyId}
                company={company}
                resource={verification}
              />
            ) : null
          ) : section === 'public' ? (
            <RecordPanel
              title={
                <CompanySectionHeading icon="platform" title="Thiết lập thông tin công khai" />
              }
            >
              <PublicProfileSettings
                company={company}
                writable={writable}
                onPreview={() => setPreviewing(true)}
                onSave={async (values) => {
                  const result = await resource.mutate((context) =>
                    companyApi.savePublicProfile(
                      companyId ?? '',
                      values,
                      version(company),
                      context,
                    ),
                  );
                  return result.status === 'success';
                }}
              />
            </RecordPanel>
          ) : (
            <CompanyDossier
              key={`${companyId}:${registrationId}:${section}`}
              registrationId={registrationId}
              section={section}
            />
          )}
          <FormDialog
            open={editing}
            title="Sửa giới thiệu doanh nghiệp"
            busy={resource.busy}
            onClose={() => setEditing(false)}
          >
            <FreeProfileForm
              company={company}
              busy={!writable || resource.busy}
              onSave={async (fields) => {
                const result = await resource.mutate((context) =>
                  companyApi.update(companyId ?? '', fields, context),
                );
                if (result.status === 'success') setEditing(false);
              }}
            />
            {resource.error ? (
              <ResourceFeedback
                {...resource}
                message={companyFailureMessage(resource.error.code)}
              />
            ) : null}
          </FormDialog>
          <FormDialog
            open={addingIndustry}
            title="Chỉnh sửa ngành nghề"
            busy={resource.busy}
            onClose={() => setAddingIndustry(false)}
          >
            <div className="mb-5 space-y-3 border-b border-border pb-5">
              {industries.length === 0 ? <p>Chưa có ngành nghề.</p> : null}
              {industries.map((industry) => (
                <div
                  key={text(industry, 'industryId')}
                  className="flex items-center justify-between gap-3"
                >
                  <span>{text(industry, 'name')}</span>
                  <ConfirmAction
                    title={`Bỏ ngành ${text(industry, 'name')}`}
                    disabled={!writable}
                    onConfirm={() =>
                      void resource.mutate((context) =>
                        companyApi.removeIndustry(
                          companyId ?? '',
                          text(industry, 'industryId'),
                          version(company),
                          context,
                        ),
                      )
                    }
                  />
                </div>
              ))}
            </div>
            <IndustryAssignmentForm
              busy={!writable}
              onSave={async (input) => {
                const result = await resource.mutate((context) =>
                  companyApi.addIndustry(
                    companyId ?? '',
                    text(input, 'industryId'),
                    version(company),
                    context,
                  ),
                );
                if (result.status === 'success') setAddingIndustry(false);
              }}
            />
            {resource.error ? (
              <ResourceFeedback
                {...resource}
                message={companyFailureMessage(resource.error.code)}
              />
            ) : null}
          </FormDialog>
          {previewing && companyId ? (
            <FormDialog
              open
              title="Xem trước trang công khai"
              size="xl"
              onClose={() => setPreviewing(false)}
            >
              <p className="mb-5 text-body text-fg-secondary">
                Đây là những thông tin khách chưa đăng nhập có thể xem theo thiết lập đã lưu. Giấy
                tờ đăng ký và email và số điện thoại tài khoản luôn được giữ riêng tư.
              </p>
              <PublicCompanyContent
                companyId={companyId}
                preview
                representativeExpected={company.publicShowRepresentative === true}
              />
            </FormDialog>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

export function PublicCompanyPage() {
  const { id = '' } = useParams();
  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 p-4">
      <PublicCompanyContent companyId={id} />
    </div>
  );
}
