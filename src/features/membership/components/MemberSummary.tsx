import type { ReactNode } from 'react';
import { EntityName } from '@/features/directory';
import { text, type Row } from '@/shared/types/records';
import { Alert, StatusBadge } from '@/shared/ui';
import { formatDate } from '@/shared/utils/formatMoney';
import { membershipStatus } from '../model/businessMembershipPresentation';
import { membershipStatusTone } from '../model/memberRecordCards';
import { CompanyStandingBadges } from './CompanyStandingBadges';

/**
 * The member at a glance: the company and its status with the association's actions on the same
 * line, then the package and the current term as four short facts.
 */
export function MemberSummary({ member, actions }: { member: Row; actions: ReactNode }) {
  const status = text(member, 'status');
  const suspended = member.companySuspended === true;
  const starts = formatDate(text(member, 'currentTermStartsAt') || text(member, 'startsAt'));
  const ends = formatDate(text(member, 'currentTermEndsAt') || text(member, 'endsAt'));
  const facts: [string, ReactNode][] = [
    ['Gói hội viên', text(member, 'packageName') || 'Chưa có gói'],
    ['Ngày gia nhập', formatDate(text(member, 'createdAt')) ?? '—'],
    ['Kỳ hiện tại', starts || ends ? `${starts ?? '…'} → ${ends ?? '…'}` : 'Chưa bắt đầu'],
    [
      'Mã hội viên',
      <span key="id" className="break-all font-mono text-caption">
        {text(member, 'membershipId')}
      </span>,
    ],
  ];
  return (
    <section className="bizconnect-card space-y-4 rounded-lg border border-border bg-surface p-4 shadow-card md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-2">
          <h2 className="text-h3 font-semibold text-fg">
            <EntityName
              kind="company"
              id={text(member, 'companyId')}
              name={text(member, 'companyName')}
            />
          </h2>
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge
              label={membershipStatus[status] ?? status}
              tone={membershipStatusTone[status] ?? 'neutral'}
            />
            <CompanyStandingBadges
              suspended={suspended}
              underReverification={member.underReverification === true}
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">{actions}</div>
      </div>
      <dl className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2 lg:grid-cols-4">
        {facts.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-caption text-fg-secondary">{label}</dt>
            <dd className="mt-0.5 text-body font-semibold text-fg">{value}</dd>
          </div>
        ))}
      </dl>
      {suspended ? (
        <Alert tone="warning">
          Quản trị nền tảng đang đình chỉ doanh nghiệp này nên doanh nghiệp chưa hoạt động được. Tư
          cách hội viên và thời hạn gói ở hiệp hội không thay đổi.
        </Alert>
      ) : null}
      {status === 'PENDING_FEE' ? (
        <Alert>
          Hồ sơ đã được duyệt. Doanh nghiệp cần chọn gói và thanh toán để sử dụng quyền hội viên.
        </Alert>
      ) : null}
      {status === 'SUSPENDED' ? (
        <Alert>Tư cách hội viên đang tạm ngưng. Có thể khôi phục khi đủ điều kiện.</Alert>
      ) : null}
    </section>
  );
}
