import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';

import { RegistrationQueuePage } from './RegistrationQueuePage';

import { Link, useSearchParams } from 'react-router';

import { PageHeader, TEXT_LINK_CLASS } from '@/shared/ui';

import { VerificationQueue } from '../components/VerificationQueue';
import { CompanyDirectory } from '../components/AdminCompanyDirectory';

export function AdminCompaniesPage() {
  const [params] = useSearchParams();
  const tab = params.get('tab');
  const registrations = tab === 'registrations';
  const verification = tab === 'verification';
  return (
    <ManagementWorkspace
      category="Quản trị doanh nghiệp"
      icon="business"
      header={
        <PageHeader
          title={
            registrations
              ? 'Hồ sơ đăng ký chờ duyệt'
              : verification
                ? 'Hồ sơ xác minh'
                : 'Danh sách doanh nghiệp'
          }
          description={
            registrations || verification ? undefined : (
              // Only approved companies are listed; registrations still under review have their own tab.
              <>
                Chỉ gồm doanh nghiệp đã được duyệt. Doanh nghiệp đang chờ duyệt xem ở{' '}
                <Link className={TEXT_LINK_CLASS} to="/admin/companies?tab=registrations">
                  Hồ sơ đăng ký chờ duyệt
                </Link>
                .
              </>
            )
          }
        />
      }
    >
      {registrations ? (
        <RegistrationQueuePage />
      ) : verification ? (
        <VerificationQueue />
      ) : (
        <CompanyDirectory />
      )}
    </ManagementWorkspace>
  );
}
