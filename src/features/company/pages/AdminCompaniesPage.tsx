import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';

import { RegistrationQueuePage } from './RegistrationQueuePage';

import { useSearchParams } from 'react-router';

import { useResource } from '@/shared/hooks/useResource';
import { type Row } from '@/shared/types/records';
import { Alert, Button, Icon, PageHeader } from '@/shared/ui';

import { registrationApi } from '../api/companyApi';

import { VerificationQueue } from '../components/VerificationQueue';
import { useVerificationCounts } from '../model/useVerificationCases';
import { CompanyDirectory } from '../components/AdminCompanyDirectory';

export function AdminCompaniesPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab');
  const registrations = tab === 'registrations';
  const verification = tab === 'verification';
  const registrationQueue = useResource<Row>((signal) =>
    registrationApi.queue({ page: 1, pageSize: 1 }, signal),
  );
  const registrationCount = Number(registrationQueue.data?.total ?? 0);
  const counts = useVerificationCounts();
  const pending = Number(counts.data?.submitted ?? 0) + Number(counts.data?.underReview ?? 0);
  return (
    <ManagementWorkspace
      category="Quản trị doanh nghiệp"
      icon="business"
      header={
        <>
          <PageHeader
            title="Quản lý Doanh nghiệp"
            description="Xét duyệt hồ sơ pháp lý và quản trị các doanh nghiệp đã xác minh trên nền tảng BizConnect."
          />
        </>
      }
      toolbar={
        <>
          <div
            role="tablist"
            aria-label="Phạm vi doanh nghiệp"
            className="flex border-b border-border gap-2"
            onKeyDown={(event) => {
              if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
              event.preventDefault();
              const tabs = Array.from(
                event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'),
              );
              const current = tabs.indexOf(document.activeElement as HTMLButtonElement);
              const next =
                event.key === 'Home'
                  ? 0
                  : event.key === 'End'
                    ? tabs.length - 1
                    : (current + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
              tabs[next]?.focus();
              tabs[next]?.click();
            }}
          >
            <button
              id="company-tab-verified"
              aria-controls="company-tab-panel"
              tabIndex={!registrations && !verification ? 0 : -1}
              role="tab"
              aria-selected={!registrations && !verification}
              onClick={() => setParams({})}
              className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-all -mb-px ${
                !registrations && !verification
                  ? 'border-primary text-primary bg-primary/5 rounded-t-lg'
                  : 'border-transparent text-fg-muted hover:text-fg hover:border-border'
              }`}
            >
              <Icon name="business" className="h-4 w-4" />
              <span>Doanh nghiệp đã duyệt</span>
            </button>
            <button
              id="company-tab-registrations"
              aria-controls="company-tab-panel"
              tabIndex={registrations ? 0 : -1}
              role="tab"
              aria-selected={registrations}
              onClick={() => setParams({ tab: 'registrations' })}
              className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-all -mb-px ${
                registrations
                  ? 'border-primary text-primary bg-primary/5 rounded-t-lg'
                  : 'border-transparent text-fg-muted hover:text-fg hover:border-border'
              }`}
            >
              <Icon name="document" className="h-4 w-4" />
              <span>Hồ sơ đăng ký chờ duyệt</span>
              {registrationCount > 0 ? (
                <span
                  className="rounded-full bg-danger px-2 py-0.5 text-[11px] font-bold leading-none text-white"
                  aria-label={`${registrationCount} hồ sơ đăng ký chờ duyệt`}
                >
                  {registrationCount}
                </span>
              ) : null}
            </button>
            <button
              id="company-tab-verification"
              aria-controls="company-tab-panel"
              tabIndex={verification ? 0 : -1}
              role="tab"
              aria-selected={verification}
              onClick={() => setParams({ tab: 'verification' })}
              className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-all -mb-px ${
                verification
                  ? 'border-primary text-primary bg-primary/5 rounded-t-lg'
                  : 'border-transparent text-fg-muted hover:text-fg hover:border-border'
              }`}
            >
              <Icon name="shield" className="h-4 w-4" />
              <span>Hồ sơ xác minh</span>
              {pending > 0 ? (
                <span
                  className="rounded-full bg-danger px-2 py-0.5 text-[11px] font-bold text-white"
                  aria-label={`${pending} hồ sơ chờ duyệt`}
                >
                  {pending}
                </span>
              ) : null}
            </button>
          </div>
        </>
      }
      feedback={
        pending > 0 && !verification ? (
          <Alert
            tone="warning"
            title={`${pending} hồ sơ doanh nghiệp đang chờ bạn duyệt`}
            action={<Button onClick={() => setParams({ tab: 'verification' })}>Duyệt ngay</Button>}
          >
            Gồm yêu cầu thay đổi thông tin đã xác minh và hồ sơ xác minh lại doanh nghiệp đã nộp.
          </Alert>
        ) : null
      }
      toolbarLabel="Phạm vi quản lý"
    >
      <div
        id="company-tab-panel"
        role="tabpanel"
        aria-labelledby={`company-tab-${registrations ? 'registrations' : verification ? 'verification' : 'verified'}`}
      >
        {registrations ? (
          <RegistrationQueuePage />
        ) : verification ? (
          <VerificationQueue />
        ) : (
          <CompanyDirectory />
        )}
      </div>
    </ManagementWorkspace>
  );
}
