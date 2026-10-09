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

  return (
    <div className="flex flex-col gap-4">
      <Alert tone="warning" title="Lưu mã khôi phục ngay bây giờ">
        Mỗi mã dùng được một lần khi bạn không truy cập được ứng dụng xác thực. Các mã này sẽ không
        được hiển thị lại.
      </Alert>
      <ol
        aria-label="Mã khôi phục"
        className="grid grid-cols-1 gap-2 rounded-none border border-[#E2E7ED] bg-[#F8F9FA] p-4 font-mono text-xs sm:grid-cols-2 text-[#0F1D30]"
      >
        {codes.map((code) => (
          <li key={code} className="select-all">
            {code}
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-3">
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
          className="mt-1 h-4 w-4 rounded-none accent-[#1A56DB]"
        />
        <label htmlFor={checkboxId} className="text-body text-fg">
          Tôi đã lưu các mã khôi phục ở nơi an toàn.
        </label>
      </div>
      <Button onClick={onContinue} disabled={!acknowledged} loading={continuing} fullWidth>
        Tiếp tục
      </Button>
    </div>
  );
}
