import { useCallback, useState } from 'react';
import { apiRequest, platformTenantPath } from '@/core/api';
import { portalUrls } from '@/core/tenantSite';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  ErrorBlock,
  LoadingBlock,
  Panel,
  TEXT_LINK_CLASS,
  TextField,
} from '@/shared/ui';
import { platformErrorMessage } from '../model/platformErrors';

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

const path = (tenantId: string) =>
  platformTenantPath(`/api/admin/tenants/${encodeURIComponent(tenantId)}/site`);

/** Super Admin assigns or clears the association's portal subdomain (`<subdomain>.<base domain>`). */
export function TenantSitePanel({ tenantId }: { tenantId: string }) {
  const loader = useCallback(
    (signal: AbortSignal) =>
      apiRequest<TenantSubdomain>(path(tenantId), { authenticated: true, signal }),
    [tenantId],
  );
  const site = useAsyncResource(loader);
  const [draft, setDraft] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const save = useSubmitAction(
    (signal, body: { subdomain: string | null; expectedVersion: number }) =>
      apiRequest<TenantSubdomain>(path(tenantId), {
        method: 'PUT',
        authenticated: true,
        replayOnUnauthorized: false,
        body,
        signal,
      }),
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
    <Panel
      className="sa-tenant-site"
      title="Cổng riêng của hiệp hội"
      description="Hội viên mở địa chỉ riêng để đăng nhập trên trang mang tên hiệp hội. Chỉ hiệp hội đang hoạt động mới mở được cổng."
    >
      <div className="flex flex-col gap-3">
        {!canManage ? (
          <Alert>
            Chỉ được tạo và lưu subdomain khi hiệp hội đã hoàn tất khởi tạo và đang hoạt động.
          </Alert>
        ) : null}
        <TextField
          label="Subdomain"
          hint="Chữ thường, số và dấu gạch ngang; 3–63 ký tự. Để trống rồi lưu để gỡ."
          value={value}
          disabled={!canManage || save.pending}
          placeholder={current.suggestedSubdomain ?? undefined}
          onChange={(event) => setDraft(event.target.value.toLowerCase())}
        />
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
        <div className="flex flex-wrap gap-3">
          <Button
            className="sa-subdomain-save"
            loading={save.pending}
            disabled={
              !canManage || site.status !== 'success' || value.trim() === (current.subdomain ?? '')
            }
            onClick={() => void submit(value.trim() || null)}
          >
            Lưu subdomain
          </Button>
        </div>
        {notice ? <Alert tone={notice.tone}>{notice.text}</Alert> : null}
      </div>
    </Panel>
  );
}
