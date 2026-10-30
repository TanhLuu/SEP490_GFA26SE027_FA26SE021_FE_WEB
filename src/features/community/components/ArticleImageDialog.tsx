import { useState } from 'react';
import { Button, FormDialog } from '@/shared/ui';
import type { ArticleEditorImage } from '../model/articleMedia';
import { ArticleImage } from './ArticleContent';
import { ArticleUploads, type UploadedArticleFile } from './ArticleUploads';

export interface ArticleImageLibrary {
  tenantId: string;
  images: ArticleEditorImage[];
  disabled: boolean;
  canUpload: boolean;
  onUploaded: (file: UploadedArticleFile) => void;
  onBusy: (busy: boolean) => void;
}

export function ArticleImageDialog({
  library,
  onInsert,
  onClose,
}: {
  library: ArticleImageLibrary;
  onInsert: (fileId: string, fileName: string) => void;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState(library.images[0]?.fileId ?? '');
  const image = library.images.find((item) => item.fileId === selected);
  return (
    <FormDialog
      open
      title="Chèn ảnh vào bài"
      busy={busy}
      onClose={onClose}
      description="Ảnh sẽ được đặt tại vị trí con trỏ. Tải ảnh mới hoặc chọn ảnh đã có."
    >
      <div className="space-y-4">
        <ArticleUploads
          tenantId={library.tenantId}
          imagesOnly
          label="Tải ảnh mới và chèn vào bài"
          disabled={library.disabled || !library.canUpload}
          onBusy={(next) => {
            setBusy(next);
            library.onBusy(next);
          }}
          onUploaded={(file) => {
            library.onUploaded(file);
            onInsert(file.fileId, file.fileName);
          }}
        />
        {!library.canUpload ? (
          <p className="text-caption text-fg-secondary">
            Bài đã có tối đa 50 tệp và liên kết. Bạn vẫn có thể chèn lại ảnh đã có.
          </p>
        ) : null}
        {library.images.length ? (
          <>
            <fieldset
              className="space-y-2 border-t border-border pt-4"
              disabled={busy || library.disabled}
            >
              <legend className="text-body font-medium">Ảnh đã tải lên</legend>
              <div className="max-h-40 overflow-y-auto space-y-2">
                {library.images.map((item) => (
                  <label key={item.fileId} className="flex items-center gap-2 text-body text-fg">
                    <input
                      type="radio"
                      name="article-inline-image"
                      checked={selected === item.fileId}
                      onChange={() => setSelected(item.fileId)}
                      className="accent-primary"
                    />
                    <span className="break-all">{item.fileName}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            {image ? (
              <ArticleImage key={image.fileId} path={image.previewPath} alt={image.fileName} />
            ) : null}
          </>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button variant="outline" disabled={busy} onClick={onClose}>
            Hủy
          </Button>
          <Button
            disabled={!image || busy || library.disabled}
            onClick={() => {
              if (image) onInsert(image.fileId, image.fileName);
            }}
          >
            Chèn ảnh đã chọn
          </Button>
        </div>
      </div>
    </FormDialog>
  );
}
