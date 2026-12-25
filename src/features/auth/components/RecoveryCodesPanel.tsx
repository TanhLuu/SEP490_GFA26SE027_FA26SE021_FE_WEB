import { useId, useState } from 'react';
import { Alert, Button } from '@/shared/ui';

export interface RecoveryCodesPanelProps {
  codes: readonly string[];
  onContinue: () => void;
  continuing: boolean;
}

/**
 * Shows the one-time recovery codes returned by IAM. They exist only in component memory and are
 * never persisted or logged; the user must confirm they stored them before continuing.
 */
export function RecoveryCodesPanel({ codes, onContinue, continuing }: RecoveryCodesPanelProps) {
  const checkboxId = useId();
  const [acknowledged, setAcknowledged] = useState(false);
  const [copied, setCopied] = useState(false);

  async function copyCodes() {
    try {
      await navigator.clipboard.writeText(codes.join('\n'));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  function downloadCodes() {
    const text = [
      'Mã khôi phục BizConnect',
      'Mỗi mã chỉ dùng được một lần. Cất tệp ở nơi riêng tư, không gửi cho người khác.',
      '',
      ...codes,
      '',
    ].join('\r\n');
    // The byte order mark lets Windows Notepad read the Vietnamese text.
    const url = URL.createObjectURL(
      new Blob(['\uFEFF', text], { type: 'text/plain;charset=utf-8' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = 'bizconnect-ma-khoi-phuc.txt';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <Alert tone="warning" title="Lưu mã khôi phục ngay bây giờ">
        Mỗi mã dùng được một lần khi bạn không truy cập được ứng dụng xác thực. Các mã này sẽ không
        được hiển thị lại.
      </Alert>
      <ol
        aria-label="Mã khôi phục"
        className="grid min-w-0 grid-cols-2 gap-2 rounded-md border border-border bg-subtle p-3 font-mono text-sm text-fg"
      >
        {codes.map((code) => (
          <li
            key={code}
            className="min-w-0 break-all rounded-sm border border-border bg-surface px-2 py-1.5 select-all"
          >
            {code}
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" onClick={downloadCodes}>
          Tải tệp mã
        </Button>
        <Button variant="outline" onClick={() => void copyCodes()}>
          Sao chép mã
        </Button>
        {copied ? (
          <span role="status" className="text-caption text-success">
            Đã sao chép.
          </span>
        ) : null}
      </div>
      <div className="flex items-start gap-2">
        <input
          id={checkboxId}
          type="checkbox"
          checked={acknowledged}
          onChange={(event) => setAcknowledged(event.target.checked)}
          className="mt-1 h-4 w-4 rounded-none accent-primary"
        />
        <label htmlFor={checkboxId} className="text-body text-fg">
          Tôi đã lưu các mã khôi phục ở nơi an toàn.
        </label>
      </div>
      <Button onClick={onContinue} disabled={!acknowledged} loading={continuing} fullWidth>
        Đã lưu mã khôi phục
      </Button>
    </div>
  );
}
