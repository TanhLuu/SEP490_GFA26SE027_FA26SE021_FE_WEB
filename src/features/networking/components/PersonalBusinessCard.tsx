import { useCallback } from 'react';
import { useAuth } from '@/core/auth';
import { useQrDataUrl } from '@/features/auth';
import { LifecycleActions, ResourceView } from '@/features/community/components/CommunityUi';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Alert, DetailList, Panel } from '@/shared/ui';
import { b2bOwnerApi } from '../api/b2bApi';
import type { PersonalBusinessCardView } from '../model/contracts';
import { b2bErrorMessage } from '../model/b2bModel';

export function PersonalBusinessCard() {
  const { accessContext } = useAuth();
  const companyId =
    accessContext.status === 'resolved' &&
    accessContext.scopeType === 'COMPANY' &&
    accessContext.scopeId
      ? (accessContext.scopeId ?? '')
      : '';
  const loader = useCallback(
    (signal: AbortSignal) => b2bOwnerApi.personalCard(companyId, signal),
    [companyId],
  );
  const resource = useAsyncResource(loader);
  return (
    <Panel
      title="Danh thiếp của tôi"
      description="Thông tin lấy từ hồ sơ cá nhân và doanh nghiệp. Mở mã QR để đối tác quét và kết nối."
    >
      <ResourceView resource={resource} describe={b2bErrorMessage}>
        {(data) => (
          <PersonalCardContents data={data} companyId={companyId} onChanged={resource.reload} />
        )}
      </ResourceView>
    </Panel>
  );
}

function PersonalCardContents({
  data,
  companyId,
  onChanged,
}: {
  data: PersonalBusinessCardView;
  companyId: string;
  onChanged: () => void;
}) {
  const qrToken = data.qrToken;
  const qr = useQrDataUrl(qrToken ?? '');
  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
      {qrToken && qr ? (
        <img
          src={qr}
          alt="Mã QR danh thiếp"
          width={192}
          height={192}
          className="rounded-md border border-border"
        />
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <DetailList
          items={[
            { label: 'Người đại diện', value: data.card.displayName },
            { label: 'Doanh nghiệp', value: data.companyDisplayName },
          ]}
        />
        {!qrToken ? (
          <Alert tone="warning">Mã danh thiếp đã bị vô hiệu hóa. Đổi mã QR để chia sẻ lại.</Alert>
        ) : null}
        <p className="text-caption text-fg-secondary">
          Danh thiếp dùng chung cho doanh nghiệp, không đổi khi bạn chuyển hiệp hội. Bạn có thể mở
          lại mã tại đây bất kỳ lúc nào.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          {qrToken && qr ? (
            <a className="text-primary underline" href={qr} download="danh-thiep-qr.png">
              Lưu ảnh QR
            </a>
          ) : null}
          <LifecycleActions
            describe={b2bErrorMessage}
            actions={[
              {
                key: 'rotate',
                label: 'Đổi mã QR',
                variant: 'outline',
                confirm: {
                  title: 'Đổi mã QR danh thiếp?',
                  description: 'Các mã QR trước đó của danh thiếp này sẽ không còn sử dụng được.',
                  confirmLabel: 'Đổi mã QR',
                },
                run: (signal) => b2bOwnerApi.rotatePersonalCard(companyId, signal),
              },
            ]}
            onDone={onChanged}
          />
        </div>
      </div>
    </div>
  );
}
