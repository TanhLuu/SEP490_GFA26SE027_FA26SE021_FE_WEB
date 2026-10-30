import { useEffect, useRef, useState } from 'react';
import { Button, FormDialog, TextField } from '@/shared/ui';
import {
  articleTables,
  formatArticleLines,
  serializeArticleTable,
  type EditableArticleTable,
  type EditorSelection,
} from '../model/articleEditing';
import { ArticleTableDialog } from './ArticleTableDialog';
import { ArticleImageDialog, type ArticleImageLibrary } from './ArticleImageDialog';
import { articleImageMarkup } from '../model/articleMedia';

export function ArticleRichEditor({
  value,
  onChange,
  error,
  onFormat,
  imageLibrary,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string;
  onFormat: () => void;
  imageLibrary?: ArticleImageLibrary;
}) {
  const input = useRef<HTMLTextAreaElement>(null);
  const pendingSelection = useRef<EditorSelection | null>(null);
  const [imagePosition, setImagePosition] = useState<EditorSelection | null>(null);
  const [table, setTable] = useState<{
    range: EditorSelection;
    cells: string[][];
    editing: boolean;
  } | null>(null);
  const [link, setLink] = useState<{ range: EditorSelection; label: string; url: string } | null>(
    null,
  );
  const [linkError, setLinkError] = useState('');
  const tables = articleTables(value);
  useEffect(() => {
    const selection = pendingSelection.current;
    if (!selection || table || link || imagePosition) return;
    input.current?.focus();
    input.current?.setSelectionRange(selection.start, selection.end);
    pendingSelection.current = null;
  });
  const selection = (): EditorSelection => ({
    start: input.current?.selectionStart ?? value.length,
    end: input.current?.selectionEnd ?? value.length,
  });
  const replace = (range: EditorSelection, text: string, selected?: EditorSelection) => {
    onFormat();
    pendingSelection.current = selected ?? {
      start: range.start + text.length,
      end: range.start + text.length,
    };
    onChange(value.slice(0, range.start) + text + value.slice(range.end));
  };
  const inline = (marker: string) => {
    const range = selection();
    const selected = value.slice(range.start, range.end);
    const before = value.slice(0, range.start).match(/\*+$/)?.[0].length ?? 0;
    const after = value.slice(range.end).match(/^\*+/)?.[0].length ?? 0;
    const wrapped =
      marker.length === 2 ? before >= 2 && after >= 2 : before % 2 === 1 && after % 2 === 1;
    if (selected && wrapped) {
      const start = range.start - marker.length;
      replace({ start, end: range.end + marker.length }, selected, {
        start,
        end: start + selected.length,
      });
    } else if (
      selected.startsWith(marker) &&
      selected.endsWith(marker) &&
      (marker.length === 2 || (!selected.startsWith('**') && !selected.endsWith('**'))) &&
      selected.length > marker.length * 2
    ) {
      const text = selected.slice(marker.length, -marker.length);
      replace(range, text, { start: range.start, end: range.start + text.length });
    } else {
      const text = selected || 'Nội dung';
      replace(range, marker + text + marker, {
        start: range.start + marker.length,
        end: range.start + marker.length + text.length,
      });
    }
  };
  const list = (numbered: boolean) => {
    const change = formatArticleLines(value, selection(), numbered);
    replace(change, change.text, { start: change.start, end: change.start + change.text.length });
  };
  const heading = () => {
    const range = selection();
    const start = range.start === 0 ? 0 : value.lastIndexOf('\n', range.start - 1) + 1;
    const selectionEnd =
      range.end > range.start && value[range.end - 1] === '\n' ? range.end - 1 : range.end;
    const nextBreak = value.indexOf('\n', selectionEnd);
    const end = nextBreak < 0 ? value.length : nextBreak;
    const lines = value.slice(start, end).split('\n');
    const remove = lines.every((line) => /^#{1,3} /.test(line));
    const text = lines
      .map((line) =>
        remove ? line.replace(/^#{1,3} /, '') : `## ${line.replace(/^#{1,3} /, '') || 'Tiêu đề'}`,
      )
      .join('\n');
    replace({ start, end }, text, { start, end: start + text.length });
  };
  const openLink = () => {
    const range = selection();
    setLinkError('');
    setLink({ range, label: value.slice(range.start, range.end), url: '' });
  };
  const openTable = (existing?: EditableArticleTable) => {
    const range = selection();
    const found =
      existing ?? tables.find((item) => range.start >= item.start && range.end <= item.end);
    setTable(
      found
        ? { range: found, cells: found.cells, editing: true }
        : {
            range,
            cells: [
              ['', ''],
              ['', ''],
              ['', ''],
            ],
            editing: false,
          },
    );
  };
  return (
    <div className="space-y-2">
      <div
        role="toolbar"
        aria-label="Định dạng bài viết"
        className="flex flex-wrap gap-2 rounded-md border border-border bg-subtle p-2"
      >
        <Button variant="outline" onClick={() => inline('**')} title="Ctrl+B">
          Đậm
        </Button>
        <Button variant="outline" onClick={() => inline('*')} title="Ctrl+I">
          Nghiêng
        </Button>
        <Button variant="outline" onClick={heading}>
          Tiêu đề
        </Button>
        <Button variant="outline" onClick={() => list(false)}>
          Danh sách
        </Button>
        <Button variant="outline" onClick={() => list(true)}>
          Đánh số
        </Button>
        <Button variant="outline" onClick={openLink} title="Ctrl+K">
          Liên kết
        </Button>
        <Button variant="outline" onClick={() => openTable()}>
          Bảng
        </Button>
        {imageLibrary ? (
          <Button
            variant="outline"
            disabled={imageLibrary.disabled}
            onClick={() => {
              const range = selection();
              setImagePosition({ start: range.start, end: range.start });
            }}
          >
            Chèn ảnh
          </Button>
        ) : null}
      </div>
      {tables.length ? (
        <div className="flex flex-wrap items-center gap-2 text-caption text-fg-secondary">
          <span>Bảng trong bài:</span>
          {tables.map((item, index) => (
            <Button key={item.start} variant="outline" onClick={() => openTable(item)}>
              Sửa bảng {index + 1} ({item.cells[0]?.length} cột)
            </Button>
          ))}
        </div>
      ) : null}
      <label className="block text-body font-medium">
        Nội dung <span aria-hidden="true">*</span>
        <textarea
          ref={input}
          required
          value={value}
          maxLength={1000000}
          rows={14}
          aria-invalid={!!error}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(event) => {
            if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
            const action = { b: () => inline('**'), i: () => inline('*'), k: openLink }[
              event.key.toLowerCase()
            ];
            if (action) {
              event.preventDefault();
              action();
            }
          }}
          className="mt-2 block w-full rounded-md border border-border bg-surface p-3 text-body text-fg focus:outline-primary"
        />
      </label>
      {error ? (
        <p role="alert" className="text-caption text-danger">
          {error}
        </p>
      ) : null}
      <p className="text-caption text-fg-secondary">
        Bôi đen chữ để định dạng. Nhập bảng bằng hộp thoại; bấm Xem trước để xem bài.
      </p>
      {imagePosition && imageLibrary ? (
        <ArticleImageDialog
          library={imageLibrary}
          onClose={() => setImagePosition(null)}
          onInsert={(fileId, fileName) => {
            const before = value.slice(0, imagePosition.start);
            const after = value.slice(imagePosition.end);
            const prefix =
              before && !before.endsWith('\n\n') ? (before.endsWith('\n') ? '\n' : '\n\n') : '';
            const suffix = after.startsWith('\n\n') ? '' : after.startsWith('\n') ? '\n' : '\n\n';
            replace(imagePosition, prefix + articleImageMarkup(fileId, fileName) + suffix);
            setImagePosition(null);
          }}
        />
      ) : null}
      {table ? (
        <ArticleTableDialog
          initial={table.cells}
          editing={table.editing}
          onClose={() => setTable(null)}
          onSave={(cells) => {
            const text = serializeArticleTable(cells);
            const before = value.slice(0, table.range.start);
            const after = value.slice(table.range.end);
            const prefix =
              !table.editing && before && !before.endsWith('\n\n')
                ? before.endsWith('\n')
                  ? '\n'
                  : '\n\n'
                : '';
            const suffix = !table.editing
              ? after.startsWith('\n\n')
                ? ''
                : after.startsWith('\n')
                  ? '\n'
                  : '\n\n'
              : '';
            replace(table.range, prefix + text + suffix);
            setTable(null);
          }}
        />
      ) : null}
      {link ? (
        <FormDialog
          open
          title="Thêm liên kết"
          description="Nhập chữ hiển thị và địa chỉ trang muốn dẫn đến."
          onClose={() => setLink(null)}
        >
          <form
            className="space-y-4"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              event.stopPropagation();
              let url: URL;
              try {
                url = new URL(link.url.trim());
                if (url.protocol !== 'https:' || url.username || url.password)
                  throw new Error('url');
              } catch {
                setLinkError('Nhập địa chỉ HTTPS hợp lệ, ví dụ https://example.com.');
                return;
              }
              const label = link.label.trim() || url.hostname;
              if (label.includes('[') || label.includes(']') || /[\r\n]/.test(label)) {
                setLinkError('Chữ hiển thị không được chứa dấu [ ], hoặc xuống dòng.');
                return;
              }
              const href = url.href.replace(/\(/g, '%28').replace(/\)/g, '%29');
              replace(link.range, `[${label}](${href})`);
              setLink(null);
            }}
          >
            <TextField
              label="Chữ hiển thị"
              value={link.label}
              placeholder="Ví dụ: Xem thông tin chi tiết"
              onChange={(e) => setLink({ ...link, label: e.target.value })}
            />
            <TextField
              label="Địa chỉ liên kết"
              required
              type="url"
              placeholder="https://example.com"
              value={link.url}
              onChange={(e) => {
                setLink({ ...link, url: e.target.value });
                setLinkError('');
              }}
            />
            {linkError ? (
              <p role="alert" className="text-caption text-danger">
                {linkError}
              </p>
            ) : null}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setLink(null)}>
                Hủy
              </Button>
              <Button type="submit">Chèn liên kết</Button>
            </div>
          </form>
        </FormDialog>
      ) : null}
    </div>
  );
}
