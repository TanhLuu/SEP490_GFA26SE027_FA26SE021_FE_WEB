import { Link } from 'react-router';
import { useAuth } from '@/core/auth';
import { useResource } from '@/shared/hooks/useResource';
import { row, rows, text, type Row } from '@/shared/types/records';
import { Alert, Button, Icon, StatusBadge, Panel } from '@/shared/ui';
import { RecordFacts, RecordPanel, ResourceFeedback } from '@/shared/ui/RecordView';

import { companyApi } from '../api/companyApi';

export function PublicCompanyContent({
  companyId,
  preview = false,
  representativeExpected = false,
}: {
  companyId: string;
  preview?: boolean;
  representativeExpected?: boolean;
}) {
  const { account, accessContext } = useAuth();
  const canEnterB2B =
    accessContext.status === 'resolved' &&
    accessContext.role === 'BUSINESS_OWNER' &&
    accessContext.scopeType === 'COMPANY' &&
    accessContext.scopeId?.toLowerCase() !== companyId.toLowerCase();
  const resource = useResource<Row>(
    (signal) => companyApi.publicProfile(companyId, signal),
    [companyId],
  );
  const company = row(resource.data?.company ?? {});
  return (
    <>
      <ResourceFeedback {...resource} />
      {preview ? (
        <div className="flex justify-end">
          <Button variant="outline" disabled={resource.loading} onClick={resource.reload}>
            Tải lại bản xem trước
          </Button>
        </div>
      ) : null}
      {preview &&
      representativeExpected &&
      resource.data &&
      !resource.loading &&
      !resource.error &&
      !text(company, 'representativeName') ? (
        <Alert tone="warning">
          Bạn đã bật công khai tên đại diện, nhưng hiện chưa lấy được tên tài khoản đại diện từ IAM.
          Thử tải lại bản xem trước. Hệ thống không dùng tên tự nhập hoặc tên cũ để thay thế.
        </Alert>
      ) : null}
      {resource.data ? (
        <RecordPanel
          title={
            <span className="flex items-center gap-3">
              {text(company, 'logoObjectKey').startsWith('https://') ? (
                <img
                  src={text(company, 'logoObjectKey')}
                  alt=""
                  className="h-12 w-12 rounded-lg border border-border object-contain"
                />
              ) : (
                <Icon name="business" className="h-6 w-6 shrink-0 text-primary" />
              )}
              <span>{text(company, 'displayName')}</span>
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
          {!preview && !account ? (
            <Link className="mt-5 inline-block font-semibold text-primary underline" to="/login">
              Đăng nhập để kết nối
            </Link>
          ) : null}
          {!preview && canEnterB2B ? (
            <div className="mt-5 border-t border-border pt-5">
              <Link
                className="font-semibold text-primary underline"
                to={`/business/networking/companies/${encodeURIComponent(companyId)}`}
              >
                Kết nối trong B2B
              </Link>
              <p className="mt-2 text-caption text-fg-secondary">
                Hệ thống sẽ kiểm tra điều kiện hiệp hội và gói trước khi cho gửi yêu cầu. Hai bên
                chỉ trao đổi sau khi yêu cầu được chấp nhận.
              </p>
            </div>
          ) : null}
        </RecordPanel>
      ) : null}
      {!preview && resource.data ? (
        <Panel title="Sản phẩm/Dịch vụ">
          <p>Danh mục sản phẩm được chia sẻ với hội viên đang hoạt động trong cùng hiệp hội.</p>
          {!account ? (
            <Link className="mt-3 inline-block font-semibold text-primary underline" to="/login">
              Đăng nhập để xem sản phẩm/dịch vụ
            </Link>
          ) : canEnterB2B ? (
            <Link
              className="mt-3 inline-block font-semibold text-primary underline"
              to={`/business/networking/companies/${encodeURIComponent(companyId)}`}
            >
              Xem sản phẩm/dịch vụ trong B2B
            </Link>
          ) : null}
        </Panel>
      ) : null}
    </>
  );
}
