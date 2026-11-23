import { Button, Icon, type IconName } from '@/shared/ui';
import type { ConnectionKind, ConnectionOutcome } from '../model/connectionOutcome';
import { useConnectionCheck } from './useConnectionCheck';

const TONES: Record<ConnectionOutcome['tone'], { icon: IconName; className: string }> = {
  success: { icon: 'check', className: 'border-success/40! bg-success/10! text-success!' },
  warning: { icon: 'help', className: 'border-warning/40! bg-warning/10! text-warning!' },
  danger: { icon: 'close', className: 'border-danger/40! bg-danger/10! text-danger!' },
};

/**
 * Tests a provider or model connection. The button itself shows the result and keeps a fixed
 * width, so a table row never grows or shifts; the full message is in its tooltip.
 */
export function ConnectionCheck({
  kind,
  code,
  providerCode,
  compact = false,
}: {
  kind: ConnectionKind;
  code: string;
  providerCode?: string;
  /** Smaller button for table rows; next to other header buttons it keeps their size. */
  compact?: boolean;
}) {
  const check = useConnectionCheck(kind, code, providerCode);
  const outcome = check.pending ? null : check.outcome;
  const tone = outcome ? TONES[outcome.tone] : null;
  return (
    <>
      <Button
        variant="outline"
        title={outcome?.message}
        className={[
          'shrink-0',
          compact ? 'min-h-8 w-44 px-3 py-1 text-caption' : 'w-52',
          tone?.className ?? '',
        ].join(' ')}
        disabled={check.pending || check.unavailable}
        loading={check.pending}
        onClick={check.run}
      >
        {check.pending ? null : (
          <Icon name={tone?.icon ?? 'refresh'} className="h-4 w-4 shrink-0" />
        )}
        <span className="truncate">
          {check.pending ? 'Đang kiểm tra…' : (outcome?.label ?? 'Kiểm tra kết nối')}
        </span>
      </Button>
      <span role="status" className="sr-only">
        {outcome?.message ?? ''}
      </span>
    </>
  );
}
