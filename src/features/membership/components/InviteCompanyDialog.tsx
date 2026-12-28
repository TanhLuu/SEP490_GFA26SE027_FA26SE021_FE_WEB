import { useEffect, useId, useState, type FormEvent } from 'react';

import { normalizeError } from '@/core/errors';

import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import type { ServerPage } from '@/shared/types/serverRecords';
import { Alert, Button, FormDialog, StatusBadge, TextField } from '@/shared/ui';

import { invitationApi } from '../api/membershipApi';
import {
  errorText,
  localDay,
  MAX_INVITATION_DAYS,
  RELATION,
  type CompanySuggestion,
} from '../model/invitationForm';

export function InviteCompanyDialog({
  open,
  tenantId,
  onClose,
  onInvited,
}: {
  open: boolean;
  tenantId: string;
  onClose: () => void;
  onInvited: (companyName: string) => void;
}) {
  const action = useSubmitAction((signal, body: Record<string, unknown>) =>
    invitationApi.invite(tenantId, body, { signal }),
  );
  return (
    <FormDialog
      open={open}
      title="Mời doanh nghiệp"
      description="Doanh nghiệp được mời sẽ nhận thông báo trên ứng dụng và có thể chấp nhận để gửi hồ sơ gia nhập."
      busy={action.pending}
      onClose={onClose}
    >
      {open ? (
        <InviteForm
          tenantId={tenantId}
          pending={action.pending}
          onCancel={onClose}
          onSubmit={async (body, name) => {
            const outcome = await action.run(body);
            if (outcome.status === 'success') {
              onInvited(name);
              onClose();
              return undefined;
            }
            return outcome.status === 'error'
              ? errorText(normalizeError(outcome.error))
              : undefined;
          }}
        />
      ) : null}
    </FormDialog>
  );
}

export function InviteForm({
  tenantId,
  pending,
  onCancel,
  onSubmit,
}: {
  tenantId: string;
  pending: boolean;
  onCancel: () => void;
  onSubmit: (body: Record<string, unknown>, name: string) => Promise<string | undefined>;
}) {
  // One id per opened form: a retried submit after a network error cannot create a second invitation.
  const [requestId] = useState(() => crypto.randomUUID());
  const [company, setCompany] = useState<CompanySuggestion | null>(null);
  // Response deadline: at most the 30th day from today (the default), or an earlier day the AA chooses.
  const [tomorrow] = useState(() => localDay(1));
  const [latest] = useState(() => localDay(MAX_INVITATION_DAYS));
  const [expiresOn, setExpiresOn] = useState(latest);
  const [error, setError] = useState<string>();

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!company) return setError('Vui lòng chọn doanh nghiệp cần mời.');
    if (!expiresOn || expiresOn < tomorrow || expiresOn > latest)
      return setError(
        `Hạn phản hồi phải từ ngày mai đến tối đa ${MAX_INVITATION_DAYS} ngày kể từ hôm nay.`,
      );
    setError(
      await onSubmit(
        {
          clientRequestId: requestId,
          companyId: company.companyId,
          // End of the chosen day in the administrator's time zone.
          expiresAt: new Date(`${expiresOn}T23:59:59+07:00`).toISOString(),
        },
        company.displayName,
      ),
    );
  }

  return (
    <form
      className="flex flex-col gap-5"
      aria-label="Mời doanh nghiệp"
      onSubmit={(e) => void submit(e)}
    >
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {company ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-primary bg-primary-subtle px-4 py-3">
          <div className="min-w-0">
            <p className="text-caption text-fg-muted">Doanh nghiệp được mời</p>
            <p className="font-semibold text-fg">{company.displayName}</p>
            {company.ownerEmail ? (
              <p className="text-caption text-fg-secondary">{company.ownerEmail}</p>
            ) : null}
          </div>
          <Button variant="ghost" disabled={pending} onClick={() => setCompany(null)}>
            Đổi
          </Button>
        </div>
      ) : (
        <CompanyCombobox tenantId={tenantId} onSelect={setCompany} />
      )}
      <div>
        <TextField
          label="Hạn phản hồi"
          type="date"
          required
          min={tomorrow}
          max={latest}
          hint={`Mặc định ${MAX_INVITATION_DAYS} ngày, có thể chọn ngày sớm hơn.`}
          value={expiresOn}
          onChange={(e) => setExpiresOn(e.target.value)}
        />
      </div>
      <div className="management-form-actions">
        <Button variant="outline" disabled={pending} onClick={onCancel}>
          Hủy
        </Button>
        <Button type="submit" loading={pending} disabled={pending || !company}>
          Gửi lời mời
        </Button>
      </div>
    </form>
  );
}

/** Suggestions appear while typing (name, legal name or owner email); members and open invitations cannot be picked. */
function CompanyCombobox({
  tenantId,
  onSelect,
}: {
  tenantId: string;
  onSelect: (company: CompanySuggestion) => void;
}) {
  const listId = useId();
  const [term, setTerm] = useState('');
  const [state, setState] = useState<{
    term: string;
    items: CompanySuggestion[];
    error?: string;
  }>({ term: '', items: [] });
  const query = term.trim();
  const ready = query.length >= 2;

  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      invitationApi
        .companyLookup<ServerPage<CompanySuggestion>>(
          tenantId,
          { search: query, page: 1, pageSize: 8 },
          controller.signal,
        )
        .then((page) => setState({ term: query, items: page.items }))
        .catch((error: unknown) => {
          if (!controller.signal.aborted)
            setState({ term: query, items: [], error: errorText(normalizeError(error)) });
        });
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [tenantId, query, ready]);

  const settled = ready && state.term === query;
  return (
    <div className="flex flex-col gap-2">
      <TextField
        label="Doanh nghiệp"
        required
        role="combobox"
        aria-expanded={settled && state.items.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        placeholder="Nhập tên doanh nghiệp hoặc email chủ doanh nghiệp"
        hint="Nhập từ 2 ký tự. Chỉ doanh nghiệp đang hoạt động trên BizConnect mới được mời."
        maxLength={200}
        value={term}
        onChange={(e) => setTerm(e.target.value)}
      />
      {ready && !settled ? <p className="text-caption text-fg-muted">Đang tìm…</p> : null}
      {settled && state.error ? <Alert tone="danger">{state.error}</Alert> : null}
      {settled && !state.error && state.items.length === 0 ? (
        <p className="text-body text-fg-secondary">
          Không tìm thấy doanh nghiệp đang hoạt động phù hợp.
        </p>
      ) : null}
      {settled && state.items.length > 0 ? (
        <ul
          id={listId}
          role="listbox"
          aria-label="Gợi ý doanh nghiệp"
          className="max-h-72 divide-y divide-border overflow-y-auto rounded-lg border border-border bg-surface shadow-card"
        >
          {state.items.map((c) => {
            const blocked = c.relationship ? RELATION[c.relationship] : undefined;
            return (
              <li key={c.companyId} role="option" aria-selected={false} aria-disabled={!!blocked}>
                <button
                  type="button"
                  disabled={!!blocked}
                  onClick={() => onSelect(c)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span className="min-w-0">
                    <span className="block font-medium text-fg">{c.displayName}</span>
                    {c.ownerEmail ? (
                      <span className="block text-caption text-fg-secondary">{c.ownerEmail}</span>
                    ) : null}
                  </span>
                  {blocked ? <StatusBadge label={blocked} tone="neutral" /> : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
