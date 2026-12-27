import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  Bold,
  Heading2,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Redo2,
  Table2,
  Undo2,
} from 'lucide-react';
import { Button, FormDialog, TextField } from '@/shared/ui';
import { articleFileApi } from '../api/articleFileApi';
import { serializeArticleTable } from '../model/articleEditing';
import { articleToHtml, htmlToArticle } from '../model/articleHtml';
import { ArticleTableDialog } from './ArticleTableDialog';
import { ArticleImageDialog, type ArticleImageLibrary } from './ArticleImageDialog';

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

type Active = { bold: boolean; italic: boolean; heading: boolean; ul: boolean; ol: boolean };
const NONE: Active = { bold: false, italic: false, heading: false, ul: false, ol: false };

function ToolButton({
  label,
  shortcut,
  pressed,
  disabled,
  onRun,
  children,
}: {
  label: string;
  shortcut?: string;
  pressed?: boolean;
  disabled?: boolean;
  onRun: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={shortcut ? `${label} (${shortcut})` : label}
      aria-pressed={pressed}
      disabled={disabled}
      // Keep the caret in the text while clicking the toolbar.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onRun}
      className={`inline-grid size-9 min-h-9! place-items-center rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
        pressed ? 'bg-primary/12 text-primary' : 'text-fg-secondary hover:bg-surface hover:text-fg'
      }`}
    >
      {children}
    </button>
  );
}

/**
 * Visual article editor: what the writer sees is formatted as readers will see it. The stored text
 * keeps the article format (see articleHtml), so readers, previews and the API are unchanged.
 */
export function ArticleRichEditor({
  value,
  onChange,
  error,
  onFormat,
  imageLibrary,
  disabled = false,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string;
  onFormat: () => void;
  imageLibrary?: ArticleImageLibrary;
  /** Read-only while the article is being saved, so nothing typed meanwhile is lost. */
  disabled?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const emitted = useRef<string | null>(null);
  const range = useRef<Range | null>(null);
  const imageUrls = useRef(new Map<string, string>());
  const library = useRef(imageLibrary);
  const [active, setActive] = useState<Active>(NONE);
  const [link, setLink] = useState<{ label: string; url: string } | null>(null);
  const [linkError, setLinkError] = useState('');
  const [tableOpen, setTableOpen] = useState(false);
  const [imageOpen, setImageOpen] = useState(false);

  /** Shows inserted article images (they need an authenticated download). */
  function showImages() {
    const root = box.current;
    if (!root) return;
    for (const img of Array.from(root.querySelectorAll<HTMLImageElement>('img[data-file-id]'))) {
      const id = img.dataset.fileId ?? '';
      const known = imageUrls.current.get(id);
      if (known) {
        if (img.src !== known) img.src = known;
        continue;
      }
      const source = library.current?.images.find((item) => item.fileId === id);
      if (!source) continue;
      imageUrls.current.set(id, '');
      void articleFileApi
        .download(source.preview)
        .then((file) => {
          const url = URL.createObjectURL(file.blob);
          imageUrls.current.set(id, url);
          box.current
            ?.querySelectorAll<HTMLImageElement>(`img[data-file-id="${CSS.escape(id)}"]`)
            .forEach((node) => (node.src = url));
        })
        .catch(() => imageUrls.current.delete(id));
    }
  }

  // The stored text is drawn into the editor only when it changes from outside (load, removal).
  // Images inserted before their upload reached the library are shown on a later render.
  useLayoutEffect(() => {
    library.current = imageLibrary;
    const root = box.current;
    if (root && emitted.current !== value) {
      root.innerHTML = articleToHtml(value);
      emitted.current = value;
    }
    showImages();
  });

  useEffect(() => {
    const urls = imageUrls.current;
    const track = () => {
      const selection = window.getSelection();
      const root = box.current;
      if (!selection?.rangeCount || !root?.contains(selection.anchorNode)) return;
      range.current = selection.getRangeAt(0).cloneRange();
      const block = String(document.queryCommandValue('formatBlock')).toLowerCase();
      setActive({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        heading: /^h[1-6]$/.test(block),
        ul: document.queryCommandState('insertUnorderedList'),
        ol: document.queryCommandState('insertOrderedList'),
      });
    };
    document.addEventListener('selectionchange', track);
    return () => {
      document.removeEventListener('selectionchange', track);
      urls.forEach((url) => url && URL.revokeObjectURL(url));
    };
  }, []);

  function emit() {
    const root = box.current;
    if (!root) return;
    const next = htmlToArticle(root);
    if (next === emitted.current) return;
    emitted.current = next;
    onFormat();
    onChange(next);
  }

  function restore() {
    const root = box.current;
    if (!root) return;
    root.focus();
    const saved = range.current;
    if (saved && root.contains(saved.startContainer)) {
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(saved);
    }
  }

  function run(command: string, argument?: string) {
    restore();
    document.execCommand('defaultParagraphSeparator', false, 'p');
    document.execCommand(command, false, argument);
    emit();
    showImages();
  }

  const insert = (html: string) => run('insertHTML', html);

  function openLink() {
    restore();
    setLinkError('');
    setLink({ label: window.getSelection()?.toString() ?? '', url: '' });
  }

  const empty = !value.trim();
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-body font-medium text-fg">
        Nội dung <span aria-hidden="true">*</span>
      </span>
      <div
        className={`overflow-hidden rounded-xl border bg-surface ${error ? 'border-danger' : 'border-border focus-within:border-primary'}`}
      >
        <div
          role="toolbar"
          aria-label="Định dạng bài viết"
          inert={disabled}
          className={`flex flex-wrap items-center gap-0.5 border-b border-border bg-subtle/60 px-2 py-1.5 ${disabled ? 'opacity-60' : ''}`}
        >
          <ToolButton
            label="In đậm"
            shortcut="Ctrl+B"
            pressed={active.bold}
            onRun={() => run('bold')}
          >
            <Bold className="h-4 w-4" />
          </ToolButton>
          <ToolButton
            label="In nghiêng"
            shortcut="Ctrl+I"
            pressed={active.italic}
            onRun={() => run('italic')}
          >
            <Italic className="h-4 w-4" />
          </ToolButton>
          <ToolButton
            label="Tiêu đề mục"
            pressed={active.heading}
            onRun={() => run('formatBlock', active.heading ? 'p' : 'h3')}
          >
            <Heading2 className="h-4 w-4" />
          </ToolButton>
          <span aria-hidden="true" className="mx-1 h-5 w-px bg-border" />
          <ToolButton
            label="Danh sách"
            pressed={active.ul}
            onRun={() => run('insertUnorderedList')}
          >
            <List className="h-4 w-4" />
          </ToolButton>
          <ToolButton
            label="Danh sách đánh số"
            pressed={active.ol}
            onRun={() => run('insertOrderedList')}
          >
            <ListOrdered className="h-4 w-4" />
          </ToolButton>
          <span aria-hidden="true" className="mx-1 h-5 w-px bg-border" />
          <ToolButton label="Chèn liên kết" shortcut="Ctrl+K" onRun={openLink}>
            <Link2 className="h-4 w-4" />
          </ToolButton>
          <ToolButton
            label="Chèn bảng"
            onRun={() => {
              restore();
              setTableOpen(true);
            }}
          >
            <Table2 className="h-4 w-4" />
          </ToolButton>
          {imageLibrary ? (
            <ToolButton
              label="Chèn ảnh"
              disabled={imageLibrary.disabled}
              onRun={() => {
                restore();
                setImageOpen(true);
              }}
            >
              <ImagePlus className="h-4 w-4" />
            </ToolButton>
          ) : null}
          <span aria-hidden="true" className="mx-1 h-5 w-px bg-border" />
          <ToolButton label="Hoàn tác" shortcut="Ctrl+Z" onRun={() => run('undo')}>
            <Undo2 className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Làm lại" shortcut="Ctrl+Y" onRun={() => run('redo')}>
            <Redo2 className="h-4 w-4" />
          </ToolButton>
        </div>
        <div className="relative">
          {empty ? (
            <p
              aria-hidden="true"
              className="pointer-events-none absolute top-4 left-5 text-body text-fg-muted"
            >
              Nhập nội dung bài viết…
            </p>
          ) : null}
          <div
            ref={box}
            role="textbox"
            aria-multiline="true"
            aria-label="Nội dung"
            aria-required="true"
            aria-invalid={!!error}
            aria-disabled={disabled || undefined}
            contentEditable={!disabled}
            suppressContentEditableWarning
            onInput={emit}
            onBlur={emit}
            onPaste={(event) => {
              // Pasted text arrives without outside formatting; use the toolbar to format it.
              event.preventDefault();
              document.execCommand('insertText', false, event.clipboardData.getData('text/plain'));
            }}
            onDrop={(event) => event.preventDefault()}
            onKeyDown={(event) => {
              if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
                event.preventDefault();
                openLink();
              }
            }}
            className="min-h-80 px-5 py-4 text-body-lg leading-relaxed break-words text-fg outline-none [&_a]:text-primary [&_a]:underline [&_h3]:mt-4 [&_h3]:mb-2 [&_h3]:text-title [&_h3]:font-semibold [&_img]:my-2 [&_img]:max-h-80 [&_img]:max-w-full [&_img]:rounded-md [&_ol]:ml-6 [&_ol]:list-decimal [&_p]:min-h-6 [&_table]:my-3 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-border [&_td]:p-2 [&_th]:border [&_th]:border-border [&_th]:bg-subtle [&_th]:p-2 [&_th]:text-left [&_ul]:ml-6 [&_ul]:list-disc"
          />
        </div>
      </div>
      {error ? (
        <p role="alert" className="text-caption text-danger">
          {error}
        </p>
      ) : (
        <p className="text-caption text-fg-secondary">
          Bôi đen chữ rồi chọn định dạng trên thanh công cụ. Bấm vào ô trong bảng để sửa trực tiếp.
        </p>
      )}
      {imageOpen && imageLibrary ? (
        <ArticleImageDialog
          library={imageLibrary}
          onClose={() => setImageOpen(false)}
          onInsert={(fileId, fileName) => {
            setImageOpen(false);
            const alt = fileName.replace(/[[\]\r\n]/g, ' ').trim() || 'Ảnh bài viết';
            insert(`<p><img data-file-id="${escape(fileId)}" alt="${escape(alt)}"></p><p><br></p>`);
          }}
        />
      ) : null}
      {tableOpen ? (
        <ArticleTableDialog
          initial={[
            ['', ''],
            ['', ''],
            ['', ''],
          ]}
          onClose={() => setTableOpen(false)}
          onSave={(cells) => {
            setTableOpen(false);
            insert(`${articleToHtml(serializeArticleTable(cells))}<p><br></p>`);
          }}
        />
      ) : null}
      {link ? (
        <FormDialog
          open
          title="Thêm liên kết"
          description="Nhập chữ hiển thị và địa chỉ trang muốn dẫn đến."
          dismissOnBackdrop={false}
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
              const label = link.label.replace(/[[\]\r\n]/g, ' ').trim() || url.hostname;
              const href = url.href.replace(/\(/g, '%28').replace(/\)/g, '%29');
              setLink(null);
              insert(`<a href="${escape(href)}">${escape(label)}</a>`);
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
            <div className="management-form-actions">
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
