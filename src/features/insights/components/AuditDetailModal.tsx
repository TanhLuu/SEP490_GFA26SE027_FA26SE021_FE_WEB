import { useState, type ReactNode } from 'react';

import { Button, DetailList, FormDialog, StatusBadge } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import type { AuditEvent } from '../model/contracts';
import {
  CATEGORY_LABELS,
  RESULT_LABELS,
  RESULT_TONE,
  actionLabel,
  resourceLabel,
} from '../model/auditLabels';

/** One recorded action in plain words; the codes support staff may ask for stay folded. */
export function AuditDetailModal({
  event,
  onClose,
  actorLabel,
  association,
}: {
  event: AuditEvent | null;
  onClose: () => void;
  actorLabel: (event: AuditEvent) => string;
  /** The association's name, only on the platform-wide log. */
  association?: ReactNode;
}) {
  if (!event) return null;
  const codes: [label: string, value: string | null][] = [
    ['Mã hành động', event.action],
    ['Mã nhật ký', event.auditEventId],
    ['Mã người thực hiện', event.actorId],
    ['Mã đối tượng', event.resourceId],
    ['Mã hiệp hội', association ? event.tenantId : null],
    ['Mã truy vết', event.correlationId],
  ];

  return (
    <FormDialog
      open
      title={actionLabel(event.action)}
      onClose={onClose}
      footer={
        <div className="flex justify-end">
          <Button variant="outline" onClick={onClose}>
            Đóng
          </Button>
        </div>
      }
    >
      <div className="management-content space-y-4">
        <StatusBadge
          label={RESULT_LABELS[event.result] ?? event.result}
          tone={RESULT_TONE[event.result] ?? 'neutral'}
        />
        <DetailList
          items={[
            { label: 'Thời điểm', value: formatDateTime(event.occurredAt) },
            { label: 'Người thực hiện', value: actorLabel(event) },
            ...(association ? [{ label: 'Hiệp hội', value: association }] : []),
            { label: 'Đối tượng', value: resourceLabel(event.resourceType) },
            { label: 'Nhóm', value: CATEGORY_LABELS[event.category] ?? event.category },
            { label: 'Địa chỉ IP', value: event.ipAddress ?? 'Không ghi nhận' },
          ]}
        />
        <details className="rounded-xl border border-border bg-surface p-4">
          <summary className="cursor-pointer text-body font-semibold">Mã kỹ thuật</summary>
          <dl className="mt-3 divide-y divide-border/60 text-caption">
            {codes.map(([label, value]) =>
              value ? <CodeRow key={label} label={label} value={value} /> : null,
            )}
          </dl>
        </details>
      </div>
    </FormDialog>
  );
}

function CodeRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      // The clipboard is blocked: the code can still be selected by hand.
    }
  }
  return (
    <div className="flex flex-col justify-between gap-1.5 py-2 sm:flex-row sm:items-center">
      <dt className="shrink-0 font-medium text-fg-secondary">{label}</dt>
      <dd className="flex items-center gap-2">
        <code className="font-mono text-xs break-all text-fg">{value}</code>
        <button
          type="button"
          aria-label={`Sao chép ${label.toLowerCase()}`}
          onClick={() => void copy()}
          className="shrink-0 text-xs text-fg-secondary underline hover:text-primary"
        >
          {copied ? 'Đã chép' : 'Sao chép'}
        </button>
      </dd>
    </div>
  );
}
