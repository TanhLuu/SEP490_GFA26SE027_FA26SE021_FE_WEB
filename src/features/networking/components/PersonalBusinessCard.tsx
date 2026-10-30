import { useCallback, useState } from 'react';
import { useAuth } from '@/core/auth';
import { useQrDataUrl } from '@/features/auth';
import { ResourceView } from '@/features/community/components/CommunityUi';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Alert, Button, DetailList, FormDialog } from '@/shared/ui';
import { b2bOwnerApi } from '../api/b2bApi';
import type { PersonalBusinessCardView } from '../model/contracts';
import { b2bErrorMessage } from '../model/b2bModel';

export function PersonalBusinessCard() {
  const [open, setOpen] = useState(false);
  const { accessContext } = useAuth();
  const companyId =
    accessContext.status === 'resolved' && accessContext.scopeType === 'COMPANY'
      ? (accessContext.scopeId ?? '')
      : '';
  return (
    <>
      <Button variant="outline" disabled={!companyId} onClick={() => setOpen(true)}>
        Danh thiếp của tôi
      </Button>
      <FormDialog
        open={open}
        title="Danh thiếp của tôi"
        onClose={() => setOpen(false)}
        description="Thông tin lấy từ hồ sơ cá nhân và doanh nghiệp."
        size="md"
      >
        {open ? <PersonalCardDetails companyId={companyId} /> : null}
      </FormDialog>
    </>
  );
}

function PersonalCardDetails({ companyId }: { companyId: string }) {
  const loader = useCallback(
    (signal: AbortSignal) => b2bOwnerApi.personalCard(companyId, signal),
    [companyId],
  );
  const resource = useAsyncResource(loader);
  return (
    <ResourceView resource={resource} describe={b2bErrorMessage}>
      {(data) => <PersonalCardContents data={data} />}
    </ResourceView>
  );
}

function PersonalCardContents({ data }: { data: PersonalBusinessCardView }) {
  const qr = useQrDataUrl(data.qrData);
  return (
    <div className="flex flex-col gap-5">
      <DetailList
        items={[
          { label: 'Doanh nghiệp', value: data.details.companyDisplayName },
          { label: 'Người đại diện', value: data.details.representativeName },
          { label: 'Tên pháp lý', value: data.details.legalName },
          { label: 'Mã số thuế', value: data.details.taxId },
          {
            label: 'Ngành nghề',
            value: data.details.industries.map((item) => item.name).join(', '),
            wide: true,
          },
          { label: 'Email doanh nghiệp', value: data.details.email },
          { label: 'Điện thoại doanh nghiệp', value: data.details.phone },
          { label: 'Địa chỉ', value: data.details.address, wide: true },
          {
            label: 'Ngày thành lập',
            value: data.details.foundedDate
              ? new Date(`${data.details.foundedDate}T00:00:00`).toLocaleDateString('vi-VN')
              : null,
          },
          {
            label: 'Xác minh doanh nghiệp',
            value: data.details.verified ? 'Đã xác minh' : 'Chưa xác minh',
          },
          { label: 'Giới thiệu', value: data.details.description, wide: true },
        ]}
      />
      {data.qrData && qr ? (
        <div className="flex flex-col items-center gap-3">
          <img
            src={qr}
            alt="Mã QR danh thiếp"
            width={192}
            height={192}
            className="rounded-md border border-border"
          />
          <a className="text-primary underline" href={qr} download="danh-thiep-qr.png">
            Lưu ảnh QR
          </a>
        </div>
      ) : !data.qrData ? (
        <Alert tone="warning">Danh thiếp hiện không khả dụng để quét kết nối.</Alert>
      ) : null}
      <p className="text-caption text-fg-secondary">
        QR cố định của doanh nghiệp. Đối tác quét để xem hồ sơ công khai mới nhất và gửi lời mời kết
        nối.
      </p>
    </div>
  );
}
