import { useCallback, useState } from 'react';
import { portalUrls } from '@/core/tenantSite';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, ErrorBlock, LoadingBlock, TEXT_LINK_CLASS, TextField } from '@/shared/ui';
import { ScrollPanel } from '@/shared/ui/ScrollPanel';
import { platformErrorMessage, platformApi } from '@/features/platform';

interface TenantSubdomain {
  tenantId: string;
  tenantCode: string;
  subdomain: string | null;
  version: number;
  canManageSubdomain: boolean;
  shortName?: string | null;
  /** Only while no subdomain is set: from the short name, else the tenant code; free and not reserved. */
  suggestedSubdomain?: string | null;
}

/** Super Admin assigns or clears the association's portal subdomain (`<subdomain>.<base domain>`). */
export function TenantSitePanel({ tenantId }: { tenantId: string }) {
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.tenantSite<TenantSubdomain>(tenantId, signal),
    [tenantId],
  );
  const site = useAsyncResource(loader);
  const [draft, setDraft] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const save = useSubmitAction(
    (signal, body: { subdomain: string | null; expectedVersion: number }) =>
      platformApi.saveTenantSite<TenantSubdomain>(tenantId, body, signal),
  );
  if (site.status === 'loading' && !site.data) return <LoadingBlock />;
  if (!site.data)
    return site.error ? <ErrorBlock error={site.error} onRetry={site.reload} /> : <LoadingBlock />;
  const current = site.data;
  const canManage = current.canManageSubdomain === true;
  const value = draft ?? current.subdomain ?? '';

  async function submit(subdomain: string | null) {
    if (!canManage) return;
    setNotice(null);
    const outcome = await save.run({ subdomain, expectedVersion: current.version });
    if (outcome.status === 'success') {
      setDraft(null);
      setNotice({ tone: 'success', text: subdomain ? 'Đã lưu subdomain.' : 'Đã gỡ subdomain.' });
      site.reload();
    } else if (outcome.status === 'error')
      setNotice({
        tone: 'danger',
        text: platformErrorMessage(outcome.error, {
          conflict:
            'Subdomain đã được hiệp hội khác dùng hoặc hiệp hội vừa được cập nhật. Hãy tải lại rồi thử lại.',
        }),
      });
  }

  return (
    <ScrollPanel title="Cổng riêng của hiệp hội" className="shrink-0">
      <div className="flex flex-col gap-3">
        {!canManage ? (
          <Alert>
            Chỉ được tạo và lưu subdomain khi hiệp hội đã hoàn tất khởi tạo và đang hoạt động.
          </Alert>
        ) : null}
        <div className="flex items-end gap-2">
          <TextField
            label="Subdomain"
            className="min-w-0 flex-1"
            value={value}
            disabled={!canManage || save.pending}
            placeholder={current.suggestedSubdomain ?? undefined}
            onChange={(event) => setDraft(event.target.value.toLowerCase())}
          />
          <Button
            className="shrink-0"
            loading={save.pending}
            disabled={
              !canManage || site.status !== 'success' || value.trim() === (current.subdomain ?? '')
            }
            onClick={() => void submit(value.trim() || null)}
          >
            Lưu
          </Button>
        </div>
        <p className="-mt-1 text-xs text-fg-muted">
          3–63 ký tự: chữ thường, số, gạch ngang. Để trống rồi lưu để gỡ.
        </p>
        {current.subdomain ? (
          <ul className="text-body">
            {portalUrls(current.subdomain).map((url) => (
              <li key={url}>
                {canManage ? (
                  <a className={TEXT_LINK_CLASS} href={url} target="_blank" rel="noreferrer">
                    {url}
                  </a>
                ) : (
                  <span>{url}</span>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex flex-wrap items-center gap-2 text-caption text-fg-secondary">
            <span>Hiệp hội chưa có cổng riêng.</span>
            {canManage && current.suggestedSubdomain ? (
              <>
                <span>
                  Gợi ý{' '}
                  {current.shortName ? `từ tên viết tắt “${current.shortName}”` : 'từ mã hiệp hội'}:{' '}
                  <strong className="text-fg">{current.suggestedSubdomain}</strong>
                </span>
                <Button
                  variant="outline"
                  onClick={() => setDraft(current.suggestedSubdomain ?? null)}
                >
                  Dùng gợi ý
                </Button>
              </>
            ) : null}
          </div>
        )}
        {notice ? <Alert tone={notice.tone}>{notice.text}</Alert> : null}
      </div>
    </ScrollPanel>
  );
}
