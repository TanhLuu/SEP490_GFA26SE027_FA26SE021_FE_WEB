import { DetailList, Panel } from '@/shared/ui';
import { When } from '@/features/community/components/CommunityUi';
import { formatMoney } from '@/shared/utils/formatMoney';
import type { BusinessNeedView } from '../model/contracts';
export function TradeDetails({ need }: { need: BusinessNeedView }) {
  const t = need.trade;
  if (!t) return null;
  const price =
    t.price == null
      ? 'Liên hệ trao đổi giá'
      : `${formatMoney(t.price)}${t.priceBasis === 'PER_UNIT' ? ' / ' + (need.unitName ?? 'đơn vị') : ' (tổng dự kiến)'}`;
  return (
    <Panel title="Thông tin giao thương">
      <DetailList
        items={[
          { label: need.needType === 'BUY' ? 'Ngân sách dự kiến' : 'Giá tham khảo', value: price },
          {
            label: need.needType === 'BUY' ? 'Số lượng cần mua' : 'Khả năng cung cấp',
            value:
              t.quantity != null
                ? `${t.quantity.toLocaleString('vi-VN')} ${need.unitName ?? ''}`
                : 'Chưa cung cấp',
          },
          { label: 'Địa điểm giao/triển khai', wide: true, value: t.location || 'Chưa cung cấp' },
          {
            label: 'Giao/triển khai từ',
            value: t.requiredFrom ? <When value={t.requiredFrom} /> : 'Chưa cung cấp',
          },
          {
            label: 'Giao/triển khai đến',
            value: t.requiredUntil ? <When value={t.requiredUntil} /> : 'Chưa cung cấp',
          },
        ]}
      />
    </Panel>
  );
}
