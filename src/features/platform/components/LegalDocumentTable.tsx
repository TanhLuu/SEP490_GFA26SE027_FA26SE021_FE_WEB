import { useState } from 'react';
import { Alert, Button, DataTable, Panel, StatusBadge, type StatusTone } from '@/shared/ui';
import { FilePreviewButton } from '@/shared/ui/FilePreview';
import { SideSheet } from '@/shared/ui/SideSheet';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { legalApi } from '../api/legalApi';
import {
  SELF_SUBMISSION_BLOCKS,
  type AssociationLegalView,
  type LegalDocumentItem,
  type LegalScope,
} from '../model/legalVerification';

const PROGRESS: Record<
  NonNullable<LegalDocumentItem['progress']>,
  { label: string; tone: StatusTone }
> = {
  REQUESTED: { label: 'Nền tảng đang yêu cầu', tone: 'warning' },
  DRAFT: { label: 'Đang soạn, chưa gửi', tone: 'neutral' },
  NEEDS_MORE: { label: 'Cần bổ sung', tone: 'warning' },
  IN_REVIEW: { label: 'Chờ duyệt', tone: 'info' },
};

/** Status is computed for display: the approved version stays valid while a newer one is prepared or reviewed. */
function DocumentStatus({ item }: { item: LegalDocumentItem }) {
  const progress = item.progress ? PROGRESS[item.progress] : null;
  if (item.approvedAt)
    return (
      <span className="flex flex-col items-start gap-1">
        <StatusBadge tone="success" label="Đã duyệt" />
        {progress ? (
          <span className="text-xs text-fg-secondary">
            Bản mới: {progress.label.charAt(0).toLowerCase() + progress.label.slice(1)}
          </span>
        ) : null}
      </span>
    );
  return <StatusBadge {...(progress ?? { label: 'Chưa cung cấp', tone: 'neutral' })} />;
}

/**
 * Every document type of the association's dossier. Optional ones can be added at any time; nothing is created until the
 * first file is uploaded.
 */
export function LegalDocumentTable({
  scope,
  view,
  canWrite,
  busy,
  onAdd,
}: {
  scope: LegalScope;
  view: AssociationLegalView;
  canWrite: boolean;
  busy: boolean;
  onAdd: (item: LegalDocumentItem) => void;
}) {
  const [shown, setShown] = useState<string | null>(null);
  const items = view.documents ?? [];
  const open = items.find((item) => item.code === shown) ?? null;
  const blocked = view.selfSubmissionBlocked;
  return (
    <Panel
      title="Giấy tờ của hiệp hội"
      description="Giấy tờ không bắt buộc có thể tự bổ sung bất cứ lúc nào, không ảnh hưởng đến hoạt động của hiệp hội. Sau khi tải tệp đầu tiên, hiệp hội có 14 ngày để gửi duyệt."
    >
      {blocked && canWrite && items.some((item) => !item.required) ? (
        <Alert tone="info">
          {SELF_SUBMISSION_BLOCKS[blocked] ?? 'Hiện chưa thể tự bổ sung giấy tờ.'}
        </Alert>
      ) : null}
      {items.length === 0 ? (
        <p className="text-body text-fg-secondary">
          Nền tảng chưa có loại giấy tờ nào cho hiệp hội.
        </p>
      ) : (
        <DataTable<LegalDocumentItem>
          caption="Giấy tờ của hiệp hội"
          rows={items}
          rowKey={(item) => item.code}
          columns={[
            {
              header: 'Loại giấy tờ',
              cell: (item) => (
                <div className="min-w-0">
                  <p className="font-medium">{item.name}</p>
                  {item.description ? (
                    <p className="text-caption text-fg-secondary">{item.description}</p>
                  ) : null}
                </div>
              ),
            },
            {
              header: 'Phân loại',
              cell: (item) => (item.required ? 'Bắt buộc' : 'Không bắt buộc'),
            },
            { header: 'Trạng thái', cell: (item) => <DocumentStatus item={item} /> },
            {
              header: 'Thao tác',
              cell: (item) => (
                <div className="flex flex-wrap gap-2">
                  {item.approvedFiles.length > 0 ? (
                    <Button
                      variant="ghost"
                      aria-label={`Xem ${item.name}`}
                      onClick={() => setShown(item.code)}
                    >
                      Xem
                    </Button>
                  ) : null}
                  {canWrite && item.canAdd ? (
                    <Button
                      variant="outline"
                      disabled={busy}
                      aria-label={`${item.approvedAt ? 'Nộp bản mới' : 'Bổ sung'} ${item.name}`}
                      onClick={() => onAdd(item)}
                    >
                      {item.approvedAt ? 'Nộp bản mới' : 'Bổ sung'}
                    </Button>
                  ) : null}
                </div>
              ),
            },
          ]}
        />
      )}
      <SideSheet
        open={open !== null}
        onClose={() => setShown(null)}
        eyebrow="Bản đang có hiệu lực"
        title={open?.name ?? ''}
        subtitle={open?.approvedAt ? `Duyệt lúc ${formatDateTime(open.approvedAt)}` : undefined}
      >
        <ul className="divide-y divide-border rounded-xl border border-border">
          {(open?.approvedFiles ?? []).map((file) => (
            <li key={file.documentId} className="flex items-center gap-3 px-4 py-2.5">
              <span className="min-w-0 flex-1 truncate text-sm" title={file.fileName}>
                {file.fileName}
              </span>
              <FilePreviewButton
                compact
                load={(signal, page) => legalApi.viewDocument(scope, file.documentId, signal, page)}
                name={file.fileName}
              />
            </li>
          ))}
        </ul>
      </SideSheet>
    </Panel>
  );
}
