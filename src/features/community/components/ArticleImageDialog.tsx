import { articleFileApi } from '../api/articleFileApi';
import { useState } from 'react';
import { Button, FormDialog } from '@/shared/ui';
import type { ArticleEditorImage } from '../model/articleMedia';
import { ArticleImage } from './ArticleContent';
import { ArticleUploads, type UploadedArticleFile } from './ArticleUploads';

export interface ArticleImageLibrary {
  tenantId: string;
  images: ArticleEditorImage[];
  disabled: boolean;
  slots: number;
  onUploaded: (file: UploadedArticleFile) => void;
  /** Takes an image used neither in the text nor as cover out of the article. */
  onRemove: (fileId: string) => void;
  onBusy: (busy: boolean) => void;
}

const USAGE_NOTE = {
  used: null,
  attached: 'ảnh đính kèm riêng',
  unused: 'ảnh mới',
} as const;

/**
 * Uploading a new image and choosing an existing one work the same way: the image becomes the selection
 * and "Chèn ảnh" places it at the cursor. The actions stay visible below the scrolling list and preview.
 */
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
  // Stage all changes until confirmation. Closing the dialog leaves the draft intact.
  const [removed, setRemoved] = useState<string[]>([]);
  const [uploads, setUploads] = useState<UploadedArticleFile[]>([]);
  const images = library.images.filter((item) => !removed.includes(item.fileId));
  for (const file of uploads) {
    images.push({
      fileId: file.fileId,
      fileName: file.fileName,
      usage: 'unused',
      preview: articleFileApi.pending(library.tenantId, file.fileId),
    });
  }
  const image = images.find((item) => item.fileId === selected);
  const freed = library.images.filter(
    (item) => item.usage === 'attached' && removed.includes(item.fileId),
  ).length;
  const full = library.slots + freed <= 0;
  const applyRemovals = () => removed.forEach((id) => library.onRemove(id));
  return (
    <FormDialog
      open
      title="Chèn ảnh vào bài"
      busy={busy}
      dismissOnBackdrop={false}
      onClose={onClose}
      description="Ảnh sẽ được chèn tại vị trí con trỏ."
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" disabled={busy} onClick={onClose}>
            Hủy
          </Button>
          {removed.length > 0 && (
            <Button
              variant="outline"
              disabled={busy || library.disabled}
              onClick={() => {
                applyRemovals();
                onClose();
              }}
            >
              Chỉ gỡ ảnh ({removed.length})
            </Button>
          )}
          <Button
            disabled={!image || busy || library.disabled || (full && image.usage === 'unused')}
            onClick={() => {
              if (!image) return;
              applyRemovals();
              const file = uploads.find((item) => item.fileId === selected);
              if (file) library.onUploaded(file);
              onInsert(image.fileId, image.fileName);
            }}
          >
            {removed.length ? 'Gỡ và chèn ảnh' : 'Chèn ảnh'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <ArticleUploads
          tenantId={library.tenantId}
          imagesOnly
          variant="button"
          label="Thêm tệp"
          disabled={library.disabled || full}
          onBusy={(next) => {
            setBusy(next);
            library.onBusy(next);
          }}
          onUploaded={(file) => {
            setUploads((current) => [...current, file]);
            setSelected(file.fileId);
          }}
        />
        {full ? (
          <p className="text-caption text-fg-secondary">
            Đã đạt giới hạn. Bạn có thể chèn lại ảnh đang dùng hoặc gỡ bớt tệp trước khi thêm ảnh
            khác.
          </p>
        ) : null}
        {images.length ? (
          <>
            <fieldset
              className="space-y-2 border-t border-border pt-4"
              disabled={busy || library.disabled}
            >
              <legend className="text-body font-medium">Ảnh của bài</legend>
              <div className="max-h-40 space-y-2 overflow-y-auto">
                {images.map((item) => (
                  <div key={item.fileId} className="flex items-center gap-2">
                    <label className="flex min-w-0 flex-1 items-center gap-2 text-body text-fg">
                      <input
                        type="radio"
                        name="article-inline-image"
                        disabled={full && item.usage === 'unused'}
                        checked={selected === item.fileId}
                        onChange={() => setSelected(item.fileId)}
                        className="accent-primary"
                      />
                      <span className="truncate" title={item.fileName}>
                        {item.fileName}
                      </span>
                      {USAGE_NOTE[item.usage] ? (
                        <span className="shrink-0 text-caption text-fg-secondary">
                          ({USAGE_NOTE[item.usage]})
                        </span>
                      ) : null}
                    </label>
                    {item.usage !== 'used' ? (
                      <Button
                        variant="ghost"
                        aria-label={`Gỡ ${item.fileName} khỏi bài`}
                        onClick={() => {
                          if (uploads.some((file) => file.fileId === item.fileId)) {
                            setUploads((current) =>
                              current.filter((file) => file.fileId !== item.fileId),
                            );
                          } else {
                            setRemoved((current) => [...current, item.fileId]);
                          }
                          if (selected === item.fileId) setSelected('');
                        }}
                      >
                        Gỡ
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            </fieldset>
            {image ? (
              <ArticleImage
                className="mx-auto max-h-48 max-w-full rounded-lg object-contain"
                key={image.fileId}
                file={image.preview}
                alt={image.fileName}
              />
            ) : null}
          </>
        ) : null}
      </div>
    </FormDialog>
  );
}
