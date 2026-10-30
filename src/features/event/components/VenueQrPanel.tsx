import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { isAbortError, normalizeError, type AppError } from '@/core/errors';
import { communityErrorMessage } from '@/features/community/model/communityErrors';
import { Alert, Button, Panel } from '@/shared/ui';
import { checkInApi } from '../api/eventApi';

type VenueState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'shown'; image: string; refreshAfter: number }
  | { status: 'error'; error: AppError };

/**
 * Staff display of the rotating venue QR. Registered members scan it with the BizConnect app to
 * check in themselves; the code changes every 30 seconds, so a forwarded photo stops working.
 * Codes are fetched only while the panel is shown and are never kept after it is hidden.
 */
export function VenueQrPanel({ tenantId, eventId }: { tenantId: string; eventId: string }) {
  const [shown, setShown] = useState(false);
  const [state, setState] = useState<VenueState>({ status: 'idle' });
  const frame = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!shown) return;
    const controller = new AbortController();
    let timer: number | undefined;
    const load = async () => {
      try {
        const venue = await checkInApi.venueCode(tenantId, eventId, controller.signal);
        const image = await QRCode.toDataURL(venue.code, {
          margin: 1,
          width: 320,
          errorCorrectionLevel: 'M',
        });
        if (controller.signal.aborted) return;
        setState({ status: 'shown', image, refreshAfter: venue.refreshAfterSeconds });
        timer = window.setTimeout(() => void load(), Math.max(1, venue.refreshAfterSeconds) * 1000);
      } catch (error) {
        if (controller.signal.aborted || isAbortError(error)) return;
        setState({ status: 'error', error: normalizeError(error) });
      }
    };
    void load();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [shown, tenantId, eventId]);

  const hide = () => {
    setShown(false);
    setState({ status: 'idle' });
  };

  return (
    <Panel
      title="Mã QR điểm danh tại sự kiện"
      description="Chiếu mã này tại địa điểm. Hội viên đã đăng ký mở ứng dụng BizConnect và quét mã để tự điểm danh. Mã tự đổi sau mỗi 30 giây."
    >
      {!shown ? (
        <Button
          variant="primary"
          onClick={() => {
            setState({ status: 'loading' });
            setShown(true);
          }}
        >
          Hiện mã QR điểm danh
        </Button>
      ) : (
        <div className="flex flex-col items-start gap-4">
          {state.status === 'error' ? (
            <Alert tone="danger">
              {communityErrorMessage(state.error, {
                forbidden: 'Bạn không có quyền điểm danh cho sự kiện này.',
                notFound: 'Không tìm thấy sự kiện.',
                conflict:
                  'Chưa thể hiển thị mã: sự kiện chưa công bố, đã kết thúc hoặc điểm danh tại địa điểm chưa được cấu hình.',
              })}
            </Alert>
          ) : (
            <div
              ref={frame}
              className="flex flex-col items-center gap-3 rounded-md border border-border bg-surface p-4"
            >
              {state.status === 'shown' ? (
                <img
                  src={state.image}
                  width={320}
                  height={320}
                  alt="Mã QR điểm danh sự kiện (tự đổi sau mỗi 30 giây)"
                />
              ) : (
                <div
                  role="status"
                  aria-label="Đang tạo mã QR"
                  className="h-80 w-80 animate-pulse rounded-md bg-subtle"
                />
              )}
              <p className="text-caption text-fg-muted">
                Quét bằng ứng dụng BizConnect · Sự kiện → Quét QR điểm danh
              </p>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {state.status === 'shown' && document.fullscreenEnabled ? (
              <Button variant="outline" onClick={() => void frame.current?.requestFullscreen()}>
                Toàn màn hình
              </Button>
            ) : null}
            <Button variant="ghost" onClick={hide}>
              Ẩn mã
            </Button>
          </div>
        </div>
      )}
    </Panel>
  );
}
