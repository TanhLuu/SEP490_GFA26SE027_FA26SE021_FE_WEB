import type { ReactNode } from 'react';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import type { PayoutAccount } from '../model/payoutContracts';
import { bankLabel } from '../model/vietnamBanks';

function Item({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={`min-w-0 border-0! py-0! ${wide ? 'sm:col-span-2' : ''}`}>
      <dt className="mb-0! text-xs text-fg-secondary">{label}</dt>
      <dd className="text-sm font-medium break-words text-fg">{children}</dd>
    </div>
  );
}

/**
 * Bank account of a receiving account: what the submitter declared and what PayOS confirmed for its keys.
 * Accounts saved before bank details were required show only their Client ID.
 */
export function PayoutBankDetails({
  account,
  showCheck = false,
}: {
  account: PayoutAccount;
  /** Show the PayOS confirmation next to the declared holder (review view). */
  showCheck?: boolean;
}) {
  const declared = !!account.accountNumber;
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {declared ? (
        <>
          <Item label="Ngân hàng">{bankLabel(account.bankBin, account.bankName)}</Item>
          <Item label="Số tài khoản">
            <span className="font-mono tabular-nums">{account.accountNumber}</span>
          </Item>
          <Item label="Chủ tài khoản" wide={!showCheck}>
            {account.accountHolder}
          </Item>
          {showCheck ? (
            <Item label="Tên PayOS xác nhận">
              {account.providerAccountName ?? '—'}{' '}
              {account.holderMatches === false ? (
                <span className="text-xs font-semibold text-warning">· khác tên khai báo</span>
              ) : account.holderMatches ? (
                <span className="text-xs font-semibold text-success">· khớp</span>
              ) : null}
            </Item>
          ) : null}
        </>
      ) : (
        <Item label="Ngân hàng" wide>
          <span className="text-fg-muted">
            Chưa khai báo (tài khoản thiết lập trước khi cần duyệt)
          </span>
        </Item>
      )}
      <Item label="Client ID PayOS">
        <span className="font-mono text-xs">{account.merchantId ?? '—'}</span>
      </Item>
      {showCheck && account.providerCheckedAt ? (
        <Item label="Đã đối chiếu với PayOS">{formatDateTime(account.providerCheckedAt)}</Item>
      ) : null}
    </dl>
  );
}
