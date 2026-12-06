import { useResource } from '@/shared/hooks/useResource';
import { row, rows, text, type Row } from '@/shared/types/records';
import { Icon, StatusBadge, Panel } from '@/shared/ui';
import { RecordFacts, RecordPanel, ResourceFeedback } from '@/shared/ui/RecordView';
import { MOBILE_APP_DOWNLOAD_URL } from '@/shared/constants/mobileApp';
import { PageSeo } from '@/core/seo/PageSeo';

import { companyApi } from '../api/companyApi';
import { CompanyLogoImage } from './CompanyLogoImage';

/** The information a company chose to make public; indexable only once it has loaded. */
export function PublicCompanyContent({ companyId }: { companyId: string }) {
  const resource = useResource<Row>(
    (signal) => companyApi.publicProfile(companyId, signal),
    [companyId],
  );
  const company = row(resource.data?.company ?? {});
  const name = text(company, 'displayName');
  return (
    <>
      <PageSeo
        title={name ? `${name} | BizConnect` : 'Hồ sơ doanh nghiệp | BizConnect'}
        description={
          text(company, 'description').trim().slice(0, 160) ||
          `Thông tin công khai của ${name || 'doanh nghiệp'} trên BizConnect.`
        }
        path={`/public/companies/${encodeURIComponent(companyId)}`}
        noIndex={!name}
      />
      <ResourceFeedback {...resource} />
      {resource.data ? (
        <RecordPanel
          title={
            <span className="flex items-center gap-3">
              <CompanyLogoImage
                companyId={companyId}
                reference={text(company, 'logoObjectKey')}
                className="h-12 w-12 shrink-0 rounded-lg border border-border bg-white object-contain"
                fallback={<Icon name="business" className="h-6 w-6 shrink-0 text-primary" />}
              />
              <span>{name}</span>
            </span>
          }
        >
          {company.verified === true ? (
            <div className="mb-5">
              <StatusBadge label="Hồ sơ đã được nền tảng duyệt" tone="success" />
              <p className="mt-2 text-caption text-fg-secondary">
                Kết quả xét duyệt hồ sơ trên BizConnect, không thay thế chứng nhận pháp lý.
              </p>
            </div>
          ) : null}
          {text(company, 'representativeName') ? (
            <div className="mb-5 rounded-lg border border-border bg-page p-4">
              <p className="text-caption text-fg-secondary">Người đại diện trên nền tảng</p>
              <p className="mt-1 font-semibold">{text(company, 'representativeName')}</p>
            </div>
          ) : null}
          <RecordFacts
            value={company}
            fields={{
              foundedDate: 'Ngày thành lập',
              description: 'Giới thiệu',
              email: 'Email doanh nghiệp',
              phone: 'Số điện thoại doanh nghiệp',
              address: 'Địa chỉ doanh nghiệp',
            }}
            renderValue={(key) =>
              key === 'foundedDate' ? (
                new Date(`${text(company, key)}T00:00:00+07:00`).toLocaleDateString('vi-VN', {
                  timeZone: 'Asia/Ho_Chi_Minh',
                })
              ) : key === 'email' ? (
                <a
                  className="text-primary underline"
                  href={`mailto:${encodeURIComponent(text(company, key))}`}
                >
                  {text(company, key)}
                </a>
              ) : key === 'phone' ? (
                <a
                  className="text-primary underline"
                  href={`tel:${text(company, key).replace(/[^+0-9]/g, '')}`}
                >
                  {text(company, key)}
                </a>
              ) : (
                text(company, key)
              )
            }
          />
          <p className="mt-4">
            Ngành nghề:{' '}
            {rows(resource.data.industries)
              .map((x) => text(x, 'name'))
              .join(', ') || 'Không có'}
          </p>
          <a
            className="mt-5 inline-block font-semibold text-primary underline"
            href={MOBILE_APP_DOWNLOAD_URL}
            download
          >
            Kết nối trên ứng dụng BizConnect
          </a>
        </RecordPanel>
      ) : null}
      {resource.data ? (
        <Panel title="Sản phẩm/Dịch vụ">
          <p>
            Danh mục sản phẩm được chia sẻ với hội viên đang hoạt động trong cùng hiệp hội, trên ứng
            dụng BizConnect.
          </p>
          <a
            className="mt-3 inline-block font-semibold text-primary underline"
            href={MOBILE_APP_DOWNLOAD_URL}
            download
          >
            Tải ứng dụng BizConnect
          </a>
        </Panel>
      ) : null}
    </>
  );
}
