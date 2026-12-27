import { useEffect } from 'react';
import { useLocation, useSearchParams } from 'react-router';
import { buttonClassName, PageHeader, Panel } from '@/shared/ui';
import { isGuid } from '@/shared/types/serverRecords';

/** Android verified App Links normally intercept this URL before the browser renders it. */
export function MobilePaymentReturnPage() {
  const location = useLocation();
  const [search] = useSearchParams();
  const intentId = search.get('paymentIntentId') ?? '';
  const path = location.pathname.endsWith('/cancel')
    ? '/payment/mobile/cancel'
    : '/payment/mobile/return';
  const query = new URLSearchParams({ paymentIntentId: intentId });
  const target = isGuid(intentId)
    ? `intent://bizsep490.xyz${path}?${query}#Intent;scheme=https;package=vn.bizconnect.bizconnect_mobile;end`
    : null;

  // The browser ends up here when it could not jump into the app, usually because the person was in the
  // banking app when PayOS confirmed. Try once more as soon as this page is looked at.
  useEffect(() => {
    if (!target || !/Android/i.test(navigator.userAgent)) return;
    const openApp = () => {
      if (document.visibilityState !== 'visible') return;
      document.removeEventListener('visibilitychange', openApp);
      window.location.assign(target);
    };
    document.addEventListener('visibilitychange', openApp);
    openApp();
    return () => document.removeEventListener('visibilitychange', openApp);
  }, [target]);

  return (
    <div className="mx-auto w-full max-w-xl space-y-6">
      <PageHeader
        title="Quay lại BizConnect"
        description="Ứng dụng sẽ kiểm tra kết quả thanh toán với hệ thống."
      />
      <Panel>
        <p>
          Thanh toán và trạng thái hủy được xác nhận trong ứng dụng. Nếu điện thoại chưa tự mở lại
          BizConnect, bấm nút bên dưới.
        </p>
        {target ? (
          <a className={buttonClassName('primary')} href={target}>
            Mở ứng dụng BizConnect
          </a>
        ) : (
          <p role="alert">
            Đường dẫn thiếu mã giao dịch. Hãy mở ứng dụng để kiểm tra khoản thanh toán.
          </p>
        )}
      </Panel>
    </div>
  );
}
