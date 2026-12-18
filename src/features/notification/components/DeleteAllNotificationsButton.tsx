import { useState } from 'react';
import { Button, ConfirmDialog, Icon } from '@/shared/ui';
import { notificationsApi } from '../api/notificationsApi';
import { inboxChanged } from '../model/inboxChanges';

export function DeleteAllNotificationsButton({
  before,
  disabled,
  onDeleted,
  onBusyChange,
  compact = false,
}: {
  before?: string;
  disabled?: boolean;
  onDeleted: () => void;
  onBusyChange: (busy: boolean) => void;
  /** An icon button (the bell's popover header); the inbox page keeps the labelled button. */
  compact?: boolean;
}) {
  const [cutoff, setCutoff] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function confirm() {
    if (!cutoff || busy) return;
    setBusy(true);
    setFailed(false);
    onBusyChange(true);
    try {
      await notificationsApi.deleteAll(cutoff);
      onDeleted();
      inboxChanged();
      setCutoff(null);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
      onBusyChange(false);
    }
  }
  const open = () => {
    setFailed(false);
    setCutoff(before ?? null);
  };
  return (
    <>
      {compact ? (
        <button
          type="button"
          disabled={disabled || busy || !before}
          onClick={open}
          aria-label="Xóa tất cả"
          title="Xóa tất cả"
          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-fg-muted hover:bg-subtle hover:text-danger disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Icon name="trash" className="h-4 w-4" />
        </button>
      ) : (
        <Button variant="outline" disabled={disabled || busy || !before} onClick={open}>
          Xóa tất cả
        </Button>
      )}
      <ConfirmDialog
        open={cutoff !== null}
        title="Xóa tất cả thông báo?"
        description="Xóa vĩnh viễn toàn bộ thông báo hiện có trong hộp thư của bạn, gồm đã đọc và chưa đọc, trên mọi trang. Không thể khôi phục."
        confirmLabel="Xóa vĩnh viễn"
        busy={busy}
        onConfirm={() => void confirm()}
        onCancel={() => setCutoff(null)}
      >
        {failed ? (
          <p role="alert" className="text-danger">
            Chưa xóa được thông báo. Bạn có thể thử lại.
          </p>
        ) : null}
      </ConfirmDialog>
    </>
  );
}
