import { When } from './CommunityUi';
import { DetailList, Panel } from '@/shared/ui';
import { safeExternalUrl } from '@/shared/utils/externalUrl';
import type { EventDto } from '../model/eventContracts';
import { EVENT_VISIBILITY_LABELS } from '../model/eventModel';

/** Event facts shared by the management and participant detail pages. */
export function EventSummaryPanel({ event }: { event: EventDto }) {
  const joinUrl = safeExternalUrl(event.onlineUrl);
  return (
    <Panel title="Thông tin">
      {event.description ? (
        <p className="whitespace-pre-wrap break-words text-body text-fg">{event.description}</p>
      ) : null}
      <DetailList
        items={[
          { label: 'Bắt đầu', value: <When value={event.startsAt} /> },
          { label: 'Kết thúc', value: <When value={event.endsAt} /> },
          {
            label: 'Mở đăng ký',
            value: event.registrationOpensAt ? (
              <When value={event.registrationOpensAt} />
            ) : (
              'Khi sự kiện mở đăng ký'
            ),
          },
          {
            label: 'Đóng đăng ký',
            value: event.registrationClosesAt ? (
              <When value={event.registrationClosesAt} />
            ) : (
              'Trước giờ bắt đầu'
            ),
          },
          { label: 'Đối tượng', value: EVENT_VISIBILITY_LABELS[event.visibility] },
          { label: 'Sức chứa', value: event.capacity ? `${event.capacity} chỗ` : 'Không giới hạn' },
          {
            label: 'Phí tham gia',
            value: event.paymentRequired
              ? event.feeAmount == null
                ? 'Chưa có thông tin phí'
                : new Intl.NumberFormat('vi-VN').format(event.feeAmount) + ' đ'
              : 'Miễn phí',
          },
          { label: 'Địa điểm', value: event.venueName },
          { label: 'Địa chỉ', value: event.addressText, wide: true },
          {
            label: 'Tham gia trực tuyến',
            wide: true,
            value: joinUrl ? (
              <a
                href={joinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="break-all text-primary underline"
              >
                {event.onlineUrl}
              </a>
            ) : (
              event.onlineUrl || null
            ),
          },
        ]}
      />
    </Panel>
  );
}
