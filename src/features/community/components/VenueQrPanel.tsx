import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { isAbortError, normalizeError, type AppError } from '@/core/errors';
import { communityErrorMessage } from '../model/communityErrors';
import { Alert, Button, FormDialog } from '@/shared/ui';
import { checkInApi } from '../api/eventApi';

type VenueState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'shown'; image: string }
  | { status: 'error'; error: AppError };

/**
 * Staff display of the rotating venue QR, opened from the page header. Registered members scan it
 * with the BizConnect app to check in themselves; the code changes every 30 seconds, so a forwarded
 * photo stops working. Codes are fetched only while the dialog is open and are never kept after.
 */
export function VenueQrButton({ tenantId, eventId }: { tenantId: string; eventId: string }) {
  const [shown, setShown] = useState(false);
  const [state, setState] = useState<VenueState>({ status: 'idle' });
  const frame = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!shown) return;
    const controller = new AbortController();
    let timer: number | undefined;
    const load = async () => {
      setState({ status: 'loading' });
      try {
        const venue = await checkInApi.venueCode(tenantId, eventId, controller.signal);
        const image = await QRCode.toDataURL(venue.code, {
          margin: 1,
          width: 320,
          errorCorrectionLevel: 'M',
        });
        if (controller.signal.aborted) return;
        const remaining = Date.parse(venue.expiresAt) - Date.now();
        if (remaining > 0) setState({ status: 'shown', image });
        timer = window.setTimeout(
          () => void load(),
          remaining > 0 ? Math.min(remaining, venue.refreshAfterSeconds * 1000) : 1000,
        );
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
    <>
      <Button
        variant="primary"
        onClick={() => {
          setState({ status: 'loading' });
          setShown(true);
        }}
      >
        Mã QR điểm danh
      </Button>
      {shown ? (
        <FormDialog
          open
          title="Mã QR điểm danh tại sự kiện"
          description="Chiếu mã này tại địa điểm. Hội viên đã đăng ký mở ứng dụng BizConnect và quét mã để tự điểm danh. Mã đổi mỗi 30 giây. Mã cũ hết hiệu lực ngay khi đổi mã."
          onClose={hide}
          footer={
            <div className="flex w-full justify-end gap-2">
              {state.status === 'shown' && document.fullscreenEnabled ? (
                <Button variant="outline" onClick={() => void frame.current?.requestFullscreen()}>
                  Toàn màn hình
                </Button>
              ) : null}
              <Button variant="outline" onClick={hide}>
                Ẩn mã
              </Button>
            </div>
          }
        >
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
              className="flex flex-col items-center justify-center gap-3 rounded-md border border-border bg-surface p-4 [&:fullscreen]:rounded-none [&:fullscreen]:border-0"
            >
              {state.status === 'shown' ? (
                <img
                  src={state.image}
                  width={320}
                  height={320}
                  className="h-auto max-w-full shrink-0 object-contain [:fullscreen_&]:size-[70vmin] [:fullscreen_&]:[image-rendering:pixelated]"
                  alt="Mã QR điểm danh sự kiện (tự đổi sau mỗi 30 giây)"
                />
              ) : (
                <div
                  role="status"
                  aria-label="Đang tạo mã QR"
                  className="h-80 w-80 animate-pulse rounded-md bg-subtle"
                />
              )}
              <p className="text-center text-caption text-fg-muted">
                Quét bằng ứng dụng BizConnect · Sự kiện → Quét QR điểm danh
              </p>
            </div>
          )}
        </FormDialog>
      ) : null}
    </>
  );
}
