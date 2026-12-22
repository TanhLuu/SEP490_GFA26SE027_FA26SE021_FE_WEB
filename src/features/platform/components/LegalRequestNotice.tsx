import { useCallback, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { currentSessionId } from '@/core/auth';
import { tabSessionStore } from '@/core/storage';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Button, ConfirmDialog } from '@/shared/ui';
import { formatDeadline } from '@/shared/utils/documentRequest';
import { legalApi } from '../api/legalApi';

const LEGAL_PAGE = '/association/legal-documents';
// The requested types are part of the key: a type the platform adds to the same request shows the dialog again.
const seenKey = (verificationId: string, types: string[]) =>
  `bizconnect.legal-request-popup.${currentSessionId() ?? 'anonymous'}.${verificationId}.${[...types].sort().join(',')}`;

/**
 * Reminds the association that the platform asked for legal documents, with the deadline and what follows it: a dialog once per sign-in, then a compact button in the top bar that opens the legal-documents
 * page (its full text on hover) instead of a banner pushing every page down. Staff who cannot read the dossier simply
 * see nothing.
 */
export function LegalRequestNotice({ tenantId }: { tenantId: string }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const loader = useCallback(
    (signal: AbortSignal) => legalApi.get({ kind: 'tenant', tenantId }, signal),
    [tenantId],
  );
  // Read again on every page change, so a request raised or extended while signed in shows up without a reload.
  const legal = useAsyncResource(loader, pathname);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const request = legal.data?.current;
  const item = request?.verification;
  if (
    !request ||
    !item ||
    item.kind !== 'REVERIFICATION' ||
    // The association's own optional documents are not a request of the platform.
    request.selfSubmitted ||
    !(item.status === 'DRAFT' || item.status === 'NEED_MORE_INFO') ||
    // Optional documents past the deadline: the platform closes the request, nothing is left to do.
    (request.overdue && item.severity !== 'SUSPEND')
  )
    return null;
  const due = formatDeadline(item.dueAt);
  const deadline = due ? (request.overdue ? ` (đã quá hạn ${due})` : ` trước ${due}`) : '';
  const consequence =
    item.severity !== 'SUSPEND'
      ? ' Không nộp sẽ không bị tạm đình chỉ.'
      : request.overdue
        ? ''
        : ' Quá hạn hoặc bị từ chối, hiệp hội sẽ bị tạm đình chỉ.';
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
      <Button
        variant={request.overdue ? 'danger' : 'warning'}
        title={message}
        aria-label={message}
        onClick={() => navigate(LEGAL_PAGE)}
      >
        <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-current opacity-70" />
        {request.overdue
          ? 'Quá hạn bổ sung hồ sơ'
          : shortDue
            ? `Bổ sung hồ sơ · hạn ${shortDue}`
            : 'Bổ sung hồ sơ pháp lý'}
      </Button>
    </>
  );
}
