import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button, Icon, StatusBadge } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import type { AuditCategory, AuditEvent, AuditResult } from '../model/contracts';

interface AuditDetailModalProps {
  event: AuditEvent | null;
  onClose: () => void;
  actorLabel: (event: AuditEvent) => string;
  categoryLabels: Record<AuditCategory, string>;
  resultLabels: Record<AuditResult, string>;
  resultTones: Record<AuditResult, 'success' | 'danger' | 'warning'>;
  actionLabels: Record<string, string>;
  actorLabels: Record<string, string>;
  resourceLabels: Record<string, string>;
}

export function AuditDetailModal({
  event,
  onClose,
  actorLabel,
  categoryLabels,
  resultLabels,
  resultTones,
  actionLabels,
  actorLabels,
  resourceLabels,
}: AuditDetailModalProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!event) return;
    const previous = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (previous?.isConnected) previous.focus();
    };
  }, [event, onClose]);

  if (!event) return null;

  async function copyToClipboard(text: string | null | undefined, key: string) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Fallback if clipboard API is blocked
    }
  }

  // Parse metadata if valid JSON for formatted viewing
  let formattedMetadata = event.metadata;
  let isJsonMetadata = false;
  if (event.metadata) {
    try {
      const parsed = JSON.parse(event.metadata);
      formattedMetadata = JSON.stringify(parsed, null, 2);
      isJsonMetadata = true;
    } catch {
      isJsonMetadata = false;
    }
  }

  const resultTone = resultTones[event.result] ?? 'neutral';
  const toneBg =
    resultTone === 'success'
      ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
      : resultTone === 'danger'
        ? 'bg-rose-500/10 text-rose-600 border-rose-500/20'
        : 'bg-amber-500/10 text-amber-600 border-amber-500/20';

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-[calc(100dvh-2rem)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl animate-in zoom-in-95 duration-150 focus:outline-none"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 bg-slate-50/70 px-6 py-5">
          <div className="flex items-start gap-3.5">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${toneBg}`}
            >
              <Icon name="shield" className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 id={titleId} className="text-lg font-semibold text-fg">
                  {actionLabels[event.action] ?? event.action}
                </h2>
                <StatusBadge label={resultLabels[event.result] ?? event.result} tone={resultTone} />
              </div>
              <p className="mt-1 text-caption text-fg-secondary">
                {categoryLabels[event.category] ?? event.category} ·{' '}
                {resourceLabels[event.resourceType] ?? event.resourceType}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
          >
            <Icon name="close" className="h-5 w-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* Quick Summary Grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-border/80 bg-subtle/40 p-3.5">
              <span className="text-caption font-medium text-fg-muted">Thời điểm phát sinh</span>
              <div className="mt-1 text-sm font-semibold text-fg">
                {formatDateTime(event.occurredAt) ?? '—'}
              </div>
              <div className="mt-0.5 text-caption text-fg-muted">
                Đồng bộ lúc: {formatDateTime(event.ingestedAt) ?? '—'}
              </div>
            </div>

            <div className="rounded-xl border border-border/80 bg-subtle/40 p-3.5">
              <span className="text-caption font-medium text-fg-muted">Người thực hiện</span>
              <div
                className="mt-1 text-sm font-semibold text-fg truncate"
                title={actorLabel(event)}
              >
                {actorLabel(event)}
              </div>
              <div className="mt-0.5 text-caption text-fg-muted">
                Loại: {actorLabels[event.actorType] ?? event.actorType}
              </div>
            </div>

            <div className="rounded-xl border border-border/80 bg-subtle/40 p-3.5">
              <span className="text-caption font-medium text-fg-muted">Địa chỉ mạng & Bảo mật</span>
              <div className="mt-1 font-mono text-sm font-semibold text-fg">
                {event.ipAddress ? `IP ${event.ipAddress}` : 'Không ghi nhận IP'}
              </div>
              <div className="mt-0.5 text-caption text-fg-muted">
                Danh mục: {categoryLabels[event.category] ?? event.category}
              </div>
            </div>

            <div className="rounded-xl border border-border/80 bg-subtle/40 p-3.5">
              <span className="text-caption font-medium text-fg-muted">Phạm vi tác động</span>
              <div className="mt-1 text-sm font-semibold text-fg">
                {event.tenantId ? 'Hiệp hội' : 'Toàn hệ thống (Nền tảng)'}
              </div>
              <div className="mt-0.5 text-caption text-fg-muted">
                Tài nguyên: {resourceLabels[event.resourceType] ?? event.resourceType}
              </div>
            </div>
          </div>

          {/* Technical Identifiers */}
          <div className="rounded-xl border border-border bg-surface p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-fg-muted mb-3">
              Thông tin kỹ thuật & Mã định danh
            </h3>
            <div className="divide-y divide-border/60 text-caption">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between py-2 gap-1.5">
                <span className="text-fg-secondary font-medium shrink-0">Mã hành động</span>
                <div className="flex items-center gap-2">
                  <code className="rounded-md bg-subtle px-2 py-0.5 font-mono text-xs text-primary font-semibold">
                    {event.action}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(event.action, 'action')}
                    className="text-fg-muted hover:text-primary transition-colors"
                    title="Sao chép"
                  >
                    {copiedKey === 'action' ? (
                      <Icon name="check" className="h-3.5 w-3.5 text-emerald-500" />
                    ) : (
                      <span className="text-[11px] underline">Sao chép</span>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between py-2 gap-1.5">
                <span className="text-fg-secondary font-medium shrink-0">Mã sự kiện kiểm toán</span>
                <div className="flex items-center gap-2">
                  <code className="rounded-md bg-subtle px-2 py-0.5 font-mono text-xs text-fg break-all">
                    {event.auditEventId}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(event.auditEventId, 'auditEventId')}
                    className="text-fg-muted hover:text-primary transition-colors shrink-0"
                    title="Sao chép"
                  >
                    {copiedKey === 'auditEventId' ? (
                      <Icon name="check" className="h-3.5 w-3.5 text-emerald-500" />
                    ) : (
                      <span className="text-[11px] underline">Sao chép</span>
                    )}
                  </button>
                </div>
              </div>

              {event.correlationId ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between py-2 gap-1.5">
                  <span className="text-fg-secondary font-medium shrink-0">
                    Mã tương quan (Trace ID)
                  </span>
                  <div className="flex items-center gap-2">
                    <code className="rounded-md bg-subtle px-2 py-0.5 font-mono text-xs text-fg break-all">
                      {event.correlationId}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(event.correlationId, 'correlationId')}
                      className="text-fg-muted hover:text-primary transition-colors shrink-0"
                      title="Sao chép"
                    >
                      {copiedKey === 'correlationId' ? (
                        <Icon name="check" className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <span className="text-[11px] underline">Sao chép</span>
                      )}
                    </button>
                  </div>
                </div>
              ) : null}

              {event.actorId ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between py-2 gap-1.5">
                  <span className="text-fg-secondary font-medium shrink-0">
                    Mã người thực hiện (Actor ID)
                  </span>
                  <div className="flex items-center gap-2">
                    <code className="rounded-md bg-subtle px-2 py-0.5 font-mono text-xs text-fg break-all">
                      {event.actorId}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(event.actorId, 'actorId')}
                      className="text-fg-muted hover:text-primary transition-colors shrink-0"
                      title="Sao chép"
                    >
                      {copiedKey === 'actorId' ? (
                        <Icon name="check" className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <span className="text-[11px] underline">Sao chép</span>
                      )}
                    </button>
                  </div>
                </div>
              ) : null}

              {event.resourceId ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between py-2 gap-1.5">
                  <span className="text-fg-secondary font-medium shrink-0">
                    Mã tài nguyên (Resource ID)
                  </span>
                  <div className="flex items-center gap-2">
                    <code className="rounded-md bg-subtle px-2 py-0.5 font-mono text-xs text-fg break-all">
                      {event.resourceId}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(event.resourceId, 'resourceId')}
                      className="text-fg-muted hover:text-primary transition-colors shrink-0"
                      title="Sao chép"
                    >
                      {copiedKey === 'resourceId' ? (
                        <Icon name="check" className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <span className="text-[11px] underline">Sao chép</span>
                      )}
                    </button>
                  </div>
                </div>
              ) : null}

              {event.tenantId ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between py-2 gap-1.5">
                  <span className="text-fg-secondary font-medium shrink-0">
                    Mã hiệp hội (Tenant ID)
                  </span>
                  <div className="flex items-center gap-2">
                    <code className="rounded-md bg-subtle px-2 py-0.5 font-mono text-xs text-fg break-all">
                      {event.tenantId}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(event.tenantId, 'tenantId')}
                      className="text-fg-muted hover:text-primary transition-colors shrink-0"
                      title="Sao chép"
                    >
                      {copiedKey === 'tenantId' ? (
                        <Icon name="check" className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <span className="text-[11px] underline">Sao chép</span>
                      )}
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          {/* Metadata Section */}
          <div className="rounded-xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
                  Dữ liệu bổ sung (Metadata)
                </h3>
                {isJsonMetadata ? (
                  <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                    JSON
                  </span>
                ) : null}
              </div>
              {formattedMetadata ? (
                <button
                  type="button"
                  onClick={() => copyToClipboard(formattedMetadata, 'metadata')}
                  className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                >
                  {copiedKey === 'metadata' ? (
                    <>
                      <Icon name="check" className="h-3.5 w-3.5 text-emerald-500" />
                      <span className="text-emerald-600">Đã sao chép</span>
                    </>
                  ) : (
                    <>Sao chép dữ liệu</>
                  )}
                </button>
              ) : null}
            </div>

            {formattedMetadata ? (
              <div className="rounded-lg border border-border/70 bg-subtle p-3.5 overflow-x-auto max-h-56">
                <pre className="font-mono text-xs text-fg leading-relaxed whitespace-pre-wrap break-all">
                  {formattedMetadata}
                </pre>
              </div>
            ) : (
              <p className="text-caption text-fg-muted italic">
                Không có dữ liệu metadata bổ sung được đính kèm cho sự kiện này.
              </p>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between border-b-0 border-t border-border bg-subtle/30 px-6 py-4">
          <button
            type="button"
            onClick={() => copyToClipboard(JSON.stringify(event, null, 2), 'all')}
            className="inline-flex items-center gap-1.5 text-caption font-medium text-fg-secondary hover:text-primary transition-colors"
          >
            {copiedKey === 'all' ? (
              <>
                <Icon name="check" className="h-4 w-4 text-emerald-500" />
                <span className="text-emerald-600 font-semibold">Đã sao chép toàn bộ JSON!</span>
              </>
            ) : (
              <>Sao chép sự kiện dạng JSON</>
            )}
          </button>
          <Button variant="outline" onClick={onClose}>
            Đóng
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
