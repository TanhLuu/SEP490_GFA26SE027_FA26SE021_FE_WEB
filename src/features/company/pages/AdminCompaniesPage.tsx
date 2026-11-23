import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';

import { RegistrationQueuePage } from './RegistrationQueuePage';

import { useSearchParams } from 'react-router';

import { PageHeader } from '@/shared/ui';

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
                : 'Doanh nghiệp đã duyệt'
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
