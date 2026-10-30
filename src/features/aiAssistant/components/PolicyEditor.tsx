import { useState, type ReactNode } from 'react';
import { Alert, Button, ConfirmDialog } from '@/shared/ui';
import { RecordPanel, ResourceFeedback } from '@/shared/ui/RecordView';
import { useResource } from '@/shared/hooks/useResource';
import { KNOWLEDGE_API, type AiPolicy } from '../model/knowledgeContracts';

export function PolicyEditor({ tenant }: { tenant: string }) {
  const path = KNOWLEDGE_API + '/association/ai-policy';
  const query = { tenantId: tenant };
  const resource = useResource<AiPolicy>(path, query);
  const [editing, setEditing] = useState<AiPolicy>();
  const [saved, setSaved] = useState('');
  return (
    <RecordPanel title="Thông báo trong chat AI">
      <p className="mb-3 text-sm text-fg-secondary">
        Các nội dung này hiển thị cho người dùng khi chat với trợ lý AI về hiệp hội.
      </p>
      <ResourceFeedback {...resource} />
      {saved ? <Alert tone="success">{saved}</Alert> : null}
      {resource.data ? (
        <>
          {resource.data.inherited ? (
            <p className="mb-3 text-sm text-fg-muted">Đang dùng nội dung mặc định của hệ thống.</p>
          ) : null}
          <dl className="space-y-3">
            <div>
              <dt className="font-medium">Lưu ý khi sử dụng câu trả lời AI</dt>
              <dd className="whitespace-pre-wrap text-fg-secondary">{resource.data.disclaimer}</dd>
            </div>
            <div>
              <dt className="font-medium">Thông báo khi không tìm thấy thông tin</dt>
              <dd className="whitespace-pre-wrap text-fg-secondary">
                {resource.data.noEvidenceMessage}
              </dd>
            </div>
          </dl>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button
              disabled={!resource.writable}
              onClick={() => {
                setSaved('');
                setEditing(resource.data);
              }}
            >
              Chỉnh sửa thông báo
            </Button>
            {!resource.data.inherited ? (
              <Button
                variant="outline"
                disabled={!resource.writable}
                onClick={async () => {
                  const result = await resource.mutate(
                    path,
                    { version: resource.data?.version },
                    'DELETE',
                    query,
                  );
                  if (result.status === 'success') setSaved('Đã dùng lại thông báo mặc định.');
                }}
              >
                Dùng thông báo mặc định
              </Button>
            ) : null}
          </div>
        </>
      ) : null}
      {editing ? (
        <PolicyDialog
          initial={editing}
          busy={resource.busy || resource.loading}
          blocked={!resource.writable}
          feedback={<ResourceFeedback {...resource} />}
          onCancel={() => setEditing(undefined)}
          onSave={async (values) => {
            const result = await resource.mutate(
              path,
              { ...values, version: resource.data?.version },
              'PUT',
              query,
            );
            if (result.status === 'success') {
              setEditing(undefined);
              setSaved('Đã lưu thông báo của hiệp hội.');
            }
          }}
        />
      ) : null}
    </RecordPanel>
  );
}
function PolicyDialog({
  initial,
  busy,
  blocked,
  feedback,
  onCancel,
  onSave,
}: {
  initial: AiPolicy;
  busy: boolean;
  blocked: boolean;
  feedback: ReactNode;
  onCancel: () => void;
  onSave: (values: { disclaimer: string; noEvidenceMessage: string }) => Promise<void>;
}) {
  const [disclaimer, setDisclaimer] = useState(initial.disclaimer);
  const [noEvidenceMessage, setNoEvidenceMessage] = useState(initial.noEvidenceMessage);
  const [error, setError] = useState('');
  return (
    <ConfirmDialog
      open
      title="Chỉnh sửa thông báo AI"
      confirmLabel="Lưu thay đổi"
      confirmVariant="primary"
      busy={busy}
      confirmDisabled={blocked}
      onCancel={onCancel}
      onConfirm={() => {
        if (!disclaimer.trim() || !noEvidenceMessage.trim()) {
          setError('Vui lòng nhập đầy đủ hai nội dung thông báo.');
          return;
        }
        setError('');
        void onSave({ disclaimer: disclaimer.trim(), noEvidenceMessage: noEvidenceMessage.trim() });
      }}
    >
      {feedback}
      {error ? <Alert tone="warning">{error}</Alert> : null}
      <label>
        Lưu ý khi sử dụng câu trả lời AI
        <textarea
          className="mt-1 min-h-24 w-full border border-border bg-surface p-3"
          required
          maxLength={4000}
          disabled={busy}
          value={disclaimer}
          onChange={(event) => setDisclaimer(event.target.value)}
        />
      </label>
      <label>
        Thông báo khi không tìm thấy thông tin
        <textarea
          className="mt-1 min-h-24 w-full border border-border bg-surface p-3"
          required
          maxLength={4000}
          disabled={busy}
          value={noEvidenceMessage}
          onChange={(event) => setNoEvidenceMessage(event.target.value)}
        />
      </label>
    </ConfirmDialog>
  );
}
