import { useState } from 'react';
import { Alert, Button, FormDialog, Icon } from '@/shared/ui';
import type { AssistantDocument } from '../api/aiAssistantApi';

interface Props {
  documents: AssistantDocument[];
  selected: string[] | null;
  loading: boolean;
  failed: boolean;
  disabled: boolean;
  onRefresh: () => void;
  onApply: (ids: string[] | null) => Promise<boolean>;
}

export function AssistantDocumentControl(props: Props) {
  const [open, setOpen] = useState(false);
  const usable =
    props.selected === null ||
    props.selected.every((id) => props.documents.some((d) => d.documentId === id));
  return (
    <div className="shrink-0 space-y-2 border-b border-border px-4 py-2 sm:px-6">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          disabled={props.disabled || props.loading || props.failed || !props.documents.length}
          onClick={() => setOpen(true)}
        >
          <Icon name="document" className="h-4 w-4" />
          {props.loading
            ? 'Đang tải tài liệu…'
            : props.selected === null
              ? `Tất cả tài liệu (${props.documents.length})`
              : `Đã chọn ${props.selected.length}/${props.documents.length} tài liệu`}
        </Button>
        <Button
          variant="ghost"
          disabled={props.disabled || props.loading}
          onClick={props.onRefresh}
        >
          Tải lại tài liệu
        </Button>
      </div>
      {props.selected !== null ? (
        <p className="truncate text-caption text-fg-muted">
          {props.documents
            .filter((d) => props.selected?.includes(d.documentId))
            .map((d) => d.title)
            .join(' · ')}
        </p>
      ) : null}
      {props.failed ? (
        <Alert tone="warning">Chưa tải được tài liệu. Vui lòng tải lại.</Alert>
      ) : !props.loading && !props.documents.length ? (
        <p className="text-caption text-fg-muted">Hiệp hội chưa có tài liệu đang hoạt động.</p>
      ) : !usable ? (
        <Alert tone="warning">Tài liệu đã chọn không còn khả dụng. Vui lòng chọn lại.</Alert>
      ) : null}
      {props.disabled && !props.loading ? (
        <p className="text-caption text-fg-muted">
          Hoàn tất hoặc kiểm tra lại câu hỏi đang chờ trước khi đổi tài liệu.
        </p>
      ) : null}
      {open ? <DocumentPicker {...props} onClose={() => setOpen(false)} /> : null}
    </div>
  );
}

function DocumentPicker({
  documents,
  selected,
  onApply,
  onClose,
}: Props & { onClose: () => void }) {
  const [chosen, setChosen] = useState(
    () =>
      new Set(
        (selected ?? documents.map((d) => d.documentId)).filter((id) =>
          documents.some((d) => d.documentId === id),
        ),
      ),
  );
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const visible = documents.filter((d) =>
    d.title.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
  );
  async function apply() {
    setSaving(true);
    setError(false);
    try {
      if (await onApply(chosen.size === documents.length ? null : [...chosen].sort())) {
        onClose();
        return;
      }
      setError(true);
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }
  return (
    <FormDialog
      open
      title="Chọn tài liệu"
      size="md"
      busy={saving}
      onClose={onClose}
      description="Đổi bộ tài liệu sẽ bắt đầu cuộc trò chuyện mới. Nội dung đang nhập được giữ lại."
    >
      <div className="space-y-3">
        <label className="block text-body">
          Tìm tài liệu
          <input
            className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3 text-fg"
            value={search}
            disabled={saving}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="ghost"
            disabled={saving}
            onClick={() => setChosen(new Set(documents.map((d) => d.documentId)))}
          >
            Chọn tất cả
          </Button>
          <Button variant="ghost" disabled={saving} onClick={() => setChosen(new Set())}>
            Bỏ chọn tất cả
          </Button>
        </div>
        <div className="max-h-72 space-y-1 overflow-y-auto">
          {!visible.length ? <p>Không tìm thấy tài liệu.</p> : null}
          {visible.map((document) => (
            <label
              key={document.documentId}
              className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg p-2 hover:bg-subtle"
            >
              <input
                type="checkbox"
                checked={chosen.has(document.documentId)}
                disabled={saving}
                onChange={(e) => {
                  const next = new Set(chosen);
                  if (e.target.checked) next.add(document.documentId);
                  else next.delete(document.documentId);
                  setChosen(next);
                }}
              />
              <span>
                <span className="block">{document.title}</span>
                <span className="text-caption text-fg-muted">
                  Phiên bản {document.sourceVersion}
                </span>
              </span>
            </label>
          ))}
        </div>
        {error ? <Alert tone="warning">Chưa đổi được tài liệu. Vui lòng thử lại.</Alert> : null}
        {!chosen.size ? <p>Vui lòng chọn ít nhất một tài liệu.</p> : null}
        {chosen.size > 5 && chosen.size !== documents.length ? (
          <p>Chỉ chọn tối đa 5 tài liệu.</p>
        ) : null}
        <div className="flex flex-wrap items-center justify-end gap-2">
          <span className="mr-auto text-caption">
            Đã chọn {chosen.size}/{documents.length}
          </span>
          <Button variant="outline" disabled={saving} onClick={onClose}>
            Hủy
          </Button>
          <Button
            disabled={
              saving || !chosen.size || (chosen.size > 5 && chosen.size !== documents.length)
            }
            onClick={() => void apply()}
          >
            Áp dụng
          </Button>
        </div>
      </div>
    </FormDialog>
  );
}
