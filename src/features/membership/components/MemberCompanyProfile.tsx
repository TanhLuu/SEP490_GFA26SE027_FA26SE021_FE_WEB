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
            <div className="mb-4 flex items-center gap-3">
              <CompanyLogoImage
                companyId={text(company, 'companyId')}
                reference={text(company, 'logoObjectKey')}
                alt={`Logo ${text(company, 'displayName')}`}
                className="h-14 w-14 shrink-0 rounded-md border border-border bg-white object-contain"
              />
              <div className="min-w-0">
                <p className="truncate text-body font-semibold text-fg">
                  {text(company, 'displayName')}
                </p>
                <p className="text-caption text-fg-secondary">
                  {rows(company.industries ?? [])
                    .map((x) => text(x, 'name'))
                    .join(', ') || 'Chưa cập nhật ngành nghề'}
                </p>
              </div>
            </div>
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
          </RecordPanel>
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <RecordPanel title="Người đại diện">
              {rows(resource.data.accounts ?? []).map((account, index) => (
                <div
                  key={index}
                  className="border-t border-border py-3 first:border-t-0 first:pt-0"
                >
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
                  <p className="mb-3 font-semibold text-fg">Đã được quản trị nền tảng duyệt</p>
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
          </div>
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
