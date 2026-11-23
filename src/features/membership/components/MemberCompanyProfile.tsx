import { useState } from 'react';
import { CompanyLogoImage } from '@/features/company';
import { useResource } from '@/shared/hooks/useResource';
import { row, rows, text, type Row } from '@/shared/types/records';
import { Button } from '@/shared/ui';
import { FilePreview } from '@/shared/ui/FilePreview';
import { membershipApi, type MembershipScope } from '../api/membershipApi';
import { RecordFacts, RecordPanel, ResourceFeedback } from '@/shared/ui/RecordView';

export function MemberCompanyProfile({
  scope,
  membershipId,
}: {
  scope: MembershipScope;
  membershipId: string;
}) {
  const resource = useResource<Row>(
    (signal) => membershipApi.profile(scope, membershipId, signal),
    [scope.association, scope.scopeId, membershipId],
  );
  const [document, setDocument] = useState<Row>();
  const company = row(resource.data?.company ?? {});
  const registration = row(resource.data?.registration ?? {});
  return (
    <div className="space-y-5">
      <ResourceFeedback {...resource} />
      {resource.data ? (
        <>
          <RecordPanel title="Thông tin công ty">
            <CompanyLogoImage
              companyId={text(company, 'companyId')}
              reference={text(company, 'logoObjectKey')}
              alt={`Logo ${text(company, 'displayName')}`}
              className="mb-4 h-16 w-16 rounded-sm bg-white object-contain"
            />
            <RecordFacts
              value={{
                ...company,
                address: company.address || 'Không có',
                email: company.email || 'Không có',
                phone: company.phone || 'Không có',
                description: company.description || 'Chưa cập nhật',
              }}
              fields={{
                displayName: 'Tên doanh nghiệp',
                legalName: 'Tên pháp lý',
                taxId: 'Mã số thuế',
                email: 'Email doanh nghiệp',
                phone: 'Số điện thoại doanh nghiệp',
                address: 'Địa chỉ',
                description: 'Giới thiệu',
              }}
            />
            <div className="mt-4">
              <p className="text-caption text-fg-muted">Ngành nghề</p>
              <p>
                {rows(company.industries ?? [])
                  .map((x) => text(x, 'name'))
                  .join(', ') || 'Chưa cập nhật'}
              </p>
            </div>
          </RecordPanel>
          <RecordPanel title="Người đại diện">
            {rows(resource.data.accounts ?? []).map((account, index) => (
              <div key={index} className="py-2">
                <RecordFacts
                  value={account}
                  fields={{
                    displayName: 'Tên người đại diện',
                    email: 'Email',
                    phone: 'Số điện thoại',
                  }}
                />
                {!account.phone ? (
                  <p className="mt-2 text-fg-muted">Chưa cập nhật số điện thoại.</p>
                ) : null}
              </div>
            ))}
            {!rows(resource.data.accounts ?? []).length ? (
              <p>Chưa có tài khoản Business đang hoạt động.</p>
            ) : null}
          </RecordPanel>
          <RecordPanel title="Hồ sơ doanh nghiệp">
            {registration.status === 'APPROVED' ? (
              <>
                <p className="mb-3 font-semibold text-fg">Đã được Super Admin duyệt</p>
                <RecordFacts
                  value={{
                    reviewedAt: registration.reviewedAt
                      ? new Date(String(registration.reviewedAt)).toLocaleString('vi-VN', {
                          timeZone: 'Asia/Ho_Chi_Minh',
                        })
                      : '',
                  }}
                  fields={{ reviewedAt: 'Ngày duyệt' }}
                />
                <ul className="mt-4 space-y-3">
                  {rows(registration.documents ?? []).map((item) => (
                    <li
                      key={text(item, 'documentId')}
                      className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3"
                    >
                      <span>{text(item, 'fileName')}</span>
                      <Button variant="outline" onClick={() => setDocument(item)}>
                        Xem hồ sơ
                      </Button>
                    </li>
                  ))}
                </ul>
                {!rows(registration.documents ?? []).length ? (
                  <p className="mt-3">Chưa có giấy tờ để xem.</p>
                ) : null}
              </>
            ) : (
              <p>Chưa có hồ sơ doanh nghiệp được duyệt.</p>
            )}
          </RecordPanel>
        </>
      ) : null}
      {document ? (
        <FilePreview
          key={text(document, 'documentId')}
          load={(signal, page) =>
            membershipApi.viewDocument(
              scope,
              membershipId,
              text(document, 'documentId'),
              signal,
              page,
            )
          }
          name={text(document, 'fileName')}
          onClose={() => setDocument(undefined)}
        />
      ) : null}
    </div>
  );
}
