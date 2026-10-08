import { useCallback, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { useQrDataUrl } from '@/features/auth';
import {
  LifecycleActions,
  PagedList,
  ResourceView,
  When,
} from '@/features/community/components/CommunityUi';
import { fromLocalInput } from '@/features/community/model/dateTime';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  DetailList,
  PageHeader,
  Panel,
  StatusBadge,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { b2bOwnerApi } from '../../api/b2bApi';
import { describeB2B, useOwnerScope } from '../../model/ownerScope';
import type { BusinessCardQrView, IssuedBusinessCardView } from '../../model/contracts';
import { b2bErrorMessage } from '../../model/b2bModel';
import { networkingPaths } from '../../networkingPaths';

/** `/business/networking/cards`: digital business cards (QR) of the Company's representatives. */
export function BusinessCardsPage() {
  const { companyId } = useOwnerScope();
  const [page, setPage] = useState(1);
  const loader = useCallback(
    (signal: AbortSignal) => b2bOwnerApi.cards(companyId, { page, pageSize: 20 }, signal),
    [companyId, page],
  );
  const cards = useAsyncResource(loader);
  const [issued, setIssued] = useState<IssuedBusinessCardView | null>(null);
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <PageHeader
        title="Danh thiếp số"
        description="Danh thiếp QR để doanh nghiệp khác xem nhanh thông tin và gửi lời mời kết nối. Khác với mã QR điểm danh sự kiện."
        breadcrumbs={[{ label: 'Giao thương', to: networkingPaths.home }, { label: 'Danh thiếp' }]}
      />
      {issued ? <IssuedCard issued={issued} onClose={() => setIssued(null)} /> : null}
      <Panel title="Phát hành danh thiếp">
        <IssueCard
          onIssued={(value) => {
            setIssued(value);
            cards.reload();
          }}
        />
      </Panel>
      <Panel title="Danh thiếp đã phát hành" flush>
        <ResourceView resource={cards} describe={describeB2B}>
          {(data) => (
            <PagedList
              page={data}
              loading={cards.status === 'loading'}
              onPage={setPage}
              empty={{ icon: 'user', title: 'Chưa phát hành danh thiếp nào' }}
            >
              {(items) => (
                <ul className="divide-y divide-border">
                  {items.map((card) => (
                    <li
                      key={card.businessCardId}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-body-lg font-semibold text-fg">{card.displayName}</p>
                        <p className="text-caption text-fg-secondary">
                          {card.positionTitle ? `${card.positionTitle} · ` : ''}Phát hành{' '}
                          <When value={card.issuedAt} />
                          {card.expiresAt ? (
                            <>
                              {' '}
                              · Hết hạn <When value={card.expiresAt} />
                            </>
                          ) : null}
                        </p>
                      </div>
                      <StatusBadge
                        label={card.status === 'ACTIVE' ? 'Đang hiệu lực' : 'Đã thu hồi'}
                        tone={card.status === 'ACTIVE' ? 'success' : 'neutral'}
                      />
                      {card.status === 'ACTIVE' ? (
                        <LifecycleActions
                          describe={describeB2B}
                          actions={[
                            {
                              key: 'revoke',
                              label: 'Thu hồi',
                              variant: 'danger',
                              confirm: {
                                title: 'Thu hồi danh thiếp?',
                                description: 'Mã QR của danh thiếp này sẽ không còn dùng được.',
                                confirmLabel: 'Thu hồi',
                                danger: true,
                              },
                              run: (signal) =>
                                b2bOwnerApi.revokeCard(companyId, card.businessCardId, signal),
                            },
                          ]}
                          onDone={() => cards.reload()}
                        />
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </PagedList>
          )}
        </ResourceView>
      </Panel>
      <Panel
        title="Mở danh thiếp của doanh nghiệp khác"
        description="Dán mã danh thiếp nhận được (trình duyệt web chưa hỗ trợ quét camera)."
      >
        <ResolveCard />
      </Panel>
    </div>
  );
}

function IssueCard({ onIssued }: { onIssued: (issued: IssuedBusinessCardView) => void }) {
  const { companyId } = useOwnerScope();
  const [draft, setDraft] = useState({ displayName: '', positionTitle: '', expiresAt: '' });
  const [error, setError] = useState<string | null>(null);
  const issue = useSubmitAction((signal) =>
    b2bOwnerApi.issueCard(
      companyId,
      {
        displayName: draft.displayName.trim(),
        positionTitle: draft.positionTitle.trim() || null,
        expiresAt: fromLocalInput(draft.expiresAt),
      },
      signal,
    ),
  );
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!draft.displayName.trim()) return setError('Nhập tên hiển thị trên danh thiếp.');
    const expires = fromLocalInput(draft.expiresAt);
    if (expires && Date.parse(expires) <= Date.now()) return setError('Thời hạn phải ở tương lai.');
    const outcome = await issue.run();
    if (outcome.status === 'success') {
      setDraft({ displayName: '', positionTitle: '', expiresAt: '' });
      onIssued(outcome.value);
    } else if (outcome.status === 'error') {
      setError(b2bErrorMessage(outcome.error));
    }
  }
  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Tên hiển thị"
          required
          maxLength={150}
          value={draft.displayName}
          onChange={(event) => setDraft({ ...draft, displayName: event.target.value })}
        />
        <TextField
          label="Chức danh (không bắt buộc)"
          maxLength={150}
          value={draft.positionTitle}
          onChange={(event) => setDraft({ ...draft, positionTitle: event.target.value })}
        />
        <TextField
          label="Hết hạn (không bắt buộc)"
          type="datetime-local"
          value={draft.expiresAt}
          onChange={(event) => setDraft({ ...draft, expiresAt: event.target.value })}
        />
      </div>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <div>
        <Button type="submit" loading={issue.pending}>
          Phát hành danh thiếp
        </Button>
      </div>
    </form>
  );
}

/** The QR token is returned only once, at issuance; it is kept in memory only and never stored. */
function IssuedCard({ issued, onClose }: { issued: IssuedBusinessCardView; onClose: () => void }) {
  const qr = useQrDataUrl(issued.qrToken);
  const [copied, setCopied] = useState(false);
  return (
    <Panel title={`Danh thiếp: ${issued.card.displayName}`}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        {qr ? (
          <img
            src={qr}
            alt="Mã QR danh thiếp"
            width={192}
            height={192}
            className="rounded-md border border-border"
          />
        ) : (
          <div
            className="h-48 w-48 animate-pulse rounded-md bg-subtle"
            aria-label="Đang tạo mã QR"
          />
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <Alert tone="warning">
            Mã QR chỉ hiển thị một lần. Hãy lưu hoặc chia sẻ ngay; nếu làm mất, thu hồi danh thiếp
            và phát hành danh thiếp mới.
          </Alert>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="outline"
              onClick={() =>
                void navigator.clipboard
                  ?.writeText(issued.qrToken)
                  .then(() => setCopied(true))
                  .catch(() => setCopied(false))
              }
            >
              {copied ? 'Đã sao chép mã' : 'Sao chép mã danh thiếp'}
            </Button>
            {qr ? (
              <a
                className="inline-flex items-center text-primary underline"
                href={qr}
                download="danh-thiep-qr.png"
              >
                Tải ảnh QR
              </a>
            ) : null}
            <Button variant="ghost" onClick={onClose}>
              Đã lưu, đóng
            </Button>
          </div>
        </div>
      </div>
    </Panel>
  );
}

function ResolveCard() {
  const { companyId, tenantId } = useOwnerScope();
  const navigate = useNavigate();
  const [token, setToken] = useState('');
  const [reason, setReason] = useState('');
  const [card, setCard] = useState<BusinessCardQrView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const resolve = useSubmitAction((signal, value: string) =>
    b2bOwnerApi.resolveCard(value, tenantId, signal),
  );
  const connect = useSubmitAction((signal, value: string) =>
    b2bOwnerApi.connectFromCard(
      companyId,
      { qrToken: value, tenantId, reason: reason.trim() || null },
      signal,
    ),
  );
  async function lookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setCard(null);
    const value = token.trim();
    if (!value) return setError('Dán mã danh thiếp.');
    const outcome = await resolve.run(value);
    if (outcome.status === 'success') setCard(outcome.value);
    else if (outcome.status === 'error')
      setError(
        b2bErrorMessage(outcome.error, {
          notFound: 'Mã danh thiếp không hợp lệ, đã bị thu hồi hoặc hết hạn.',
        }),
      );
  }
  async function request() {
    setError(null);
    const outcome = await connect.run(token.trim());
    if (outcome.status === 'success') {
      setToken('');
      void navigate(networkingPaths.connection(outcome.value.connectionId));
    } else if (outcome.status === 'error') {
      setError(b2bErrorMessage(outcome.error));
    }
  }
  const own = card && card.companyId.toLowerCase() === companyId.toLowerCase();
  return (
    <div className="flex flex-col gap-4">
      <form
        noValidate
        onSubmit={(event) => void lookup(event)}
        className="flex flex-wrap items-end gap-3"
      >
        <div className="min-w-60 flex-1">
          <TextField
            label="Mã danh thiếp"
            value={token}
            autoComplete="off"
            onChange={(event) => setToken(event.target.value)}
          />
        </div>
        <Button type="submit" variant="outline" loading={resolve.pending}>
          Xem danh thiếp
        </Button>
      </form>
      {card ? (
        <div className="flex flex-col gap-3 rounded-md border border-border p-4">
          <DetailList
            items={[
              { label: 'Người đại diện', value: card.displayName },
              { label: 'Chức danh', value: card.positionTitle },
              { label: 'Doanh nghiệp', value: card.companyDisplayName, wide: true },
            ]}
          />
          {own ? (
            <p className="text-body text-fg-secondary">Đây là danh thiếp của doanh nghiệp bạn.</p>
          ) : (
            <>
              <TextAreaField
                label="Lời nhắn (không bắt buộc)"
                rows={2}
                maxLength={4000}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
              <div>
                <Button loading={connect.pending} onClick={() => void request()}>
                  Gửi lời mời kết nối
                </Button>
              </div>
            </>
          )}
        </div>
      ) : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}
    </div>
  );
}
