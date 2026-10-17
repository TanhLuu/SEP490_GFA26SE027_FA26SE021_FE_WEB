import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '@/core/auth';
import { useBusinessAssociations } from '@/features/community/model/scopeContext';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  DetailList,
  PageHeader,
  Panel,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { b2bOwnerApi } from '../../api/b2bApi';
import { PersonalBusinessCard } from '../../components/PersonalBusinessCard';
import type { BusinessCardQrView } from '../../model/contracts';
import { b2bErrorMessage } from '../../model/b2bModel';
import { networkingPaths } from '../../networkingPaths';

export function BusinessCardsPage() {
  const { accessContext } = useAuth();
  const workspace = useBusinessAssociations();
  const companyId =
    accessContext.status === 'resolved' &&
    accessContext.scopeType === 'COMPANY' &&
    accessContext.scopeId
      ? (accessContext.scopeId ?? '')
      : '';
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <PageHeader
        title="Danh thiếp của tôi"
        description="Chia sẻ thông tin doanh nghiệp bằng mã QR."
      />
      <PersonalBusinessCard />
      <Panel
        title="Mở danh thiếp của doanh nghiệp khác"
        description="Dán mã danh thiếp nhận được để xem thông tin và gửi lời mời kết nối."
      >
        {workspace?.current ? (
          <ResolveCard
            key={workspace.current.tenantId}
            companyId={companyId}
            tenantId={workspace.current.tenantId}
          />
        ) : (
          <p className="text-body text-fg-secondary">
            Tham gia hiệp hội để sử dụng kết nối B2B.{' '}
            <Link className="text-primary underline" to="/business/membership-applications/new">
              Tìm hiệp hội
            </Link>
          </p>
        )}
      </Panel>
    </div>
  );
}

function ResolveCard({ companyId, tenantId }: { companyId: string; tenantId: string }) {
  const navigate = useNavigate();
  const [token, setToken] = useState('');
  const [reason, setReason] = useState('');
  const [card, setCard] = useState<BusinessCardQrView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const resolve = useSubmitAction((signal, value: string) =>
    b2bOwnerApi.resolveCard(value, signal),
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
