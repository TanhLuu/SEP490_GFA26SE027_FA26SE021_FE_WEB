import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { currentSessionId } from '@/core/auth';
import { tabSessionStore } from '@/core/storage';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Button, ConfirmDialog } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { legalApi } from '../api/legalApi';

const LEGAL_PAGE = '/association/legal-documents';
// The requested types are part of the key: a type the platform adds to the same request shows the dialog again.
const seenKey = (verificationId: string, types: string[]) =>
  `bizconnect.legal-request-popup.${currentSessionId() ?? 'anonymous'}.${verificationId}.${[...types].sort().join(',')}`;

const LegalRequestButtonContext = createContext<ReactNode>(null);

/** The top-bar button of the request. The shell may show its actions twice (phone and desktop bars). */
export function LegalRequestButton() {
  return useContext(LegalRequestButtonContext);
}

/**
 * Reminds the association that the platform asked for legal documents, with the deadline after which a request that
 * may suspend does so: a dialog once per sign-in, then a compact button in the top bar (`LegalRequestButton`) that
 * opens the legal-documents page (its full text on hover) instead of a banner pushing every page down. Wraps the
 * workspace once, so the dialog exists once however many bars show the button. `tenantId` null reads nothing (staff,
 * a suspended association, or the legal-documents page itself).
 */
export function LegalRequestNotice({
  tenantId,
  children,
}: {
  tenantId: string | null;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const loader = useCallback(
    (signal: AbortSignal) =>
      tenantId ? legalApi.get({ kind: 'tenant', tenantId }, signal) : Promise.resolve(null),
    [tenantId],
  );
  // Read again on every page change, so a request raised or extended while signed in shows up without a reload.
  const legal = useAsyncResource(loader, pathname);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const request = tenantId ? legal.data?.current : null;
  const item = request?.verification;
  if (
    !request ||
    !item ||
    item.kind !== 'REVERIFICATION' ||
    !(item.status === 'DRAFT' || item.status === 'NEED_MORE_INFO')
  )
    return (
      <>
        {null}
        <LegalRequestButtonContext value={null}>{children}</LegalRequestButtonContext>
      </>
    );
  const due = formatDateTime(item.dueAt);
  const deadline = due ? (request.overdue ? ` (đã quá hạn ${due})` : ` trước ${due}`) : '';
  const consequence =
    item.severity === 'SUSPEND' && !request.overdue
      ? ' Quá hạn mà chưa gửi, hiệp hội sẽ bị tạm đình chỉ.'
      : '';
  // Once per sign-in: the key carries the IAM session, so the next sign-in shows it again.
  const key = seenKey(item.verificationId, item.requestedDocumentTypes);
  const popup = dismissed !== key && !tabSessionStore.get(key);
  const message = `Nền tảng yêu cầu hiệp hội bổ sung hồ sơ pháp lý${deadline}.${consequence}`;
  const shortDue = item.dueAt
    ? new Date(item.dueAt).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })
    : null;
  const close = (open: boolean) => {
    tabSessionStore.set(key, '1');
    setDismissed(key);
    if (open) navigate(LEGAL_PAGE);
  };
  return (
    <>
      <ConfirmDialog
        open={popup}
        title="Cần bổ sung hồ sơ pháp lý"
        description={message}
        confirmLabel="Bổ sung giấy tờ"
        cancelLabel="Để sau"
        confirmVariant="primary"
        onConfirm={() => close(true)}
        onCancel={() => close(false)}
      >
        {item.reason ? <p className="text-body text-fg-secondary">Lý do: {item.reason}</p> : null}
      </ConfirmDialog>
      <LegalRequestButtonContext
        value={
          <Button
            variant={request.overdue ? 'danger' : 'warning'}
            title={message}
            aria-label={message}
            onClick={() => navigate(LEGAL_PAGE)}
          >
            <span
              aria-hidden="true"
              className="size-2 shrink-0 rounded-full bg-current opacity-70"
            />
            {request.overdue
              ? 'Quá hạn bổ sung hồ sơ'
              : shortDue
                ? `Bổ sung hồ sơ · hạn ${shortDue}`
                : 'Bổ sung hồ sơ pháp lý'}
          </Button>
        }
      >
        {children}
      </LegalRequestButtonContext>
    </>
  );
}
