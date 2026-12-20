import { Button, Panel } from '@/shared/ui';
import type { ArticleEditorImage } from '../model/articleMedia';
import { ArticleImage } from './ArticleContent';
import { ArticleUploads, type UploadedArticleFile } from './ArticleUploads';

export function ArticleCover({
  tenantId,
  coverObjectKey,
  images,
  body,
  disabled,
  canUpload,
  onBusy,
  onUploaded,
  onChange,
}: {
  tenantId: string;
  coverObjectKey: string | null;
  images: ArticleEditorImage[];
  body: string;
  disabled: boolean;
  canUpload: boolean;
  onBusy: (busy: boolean) => void;
  onUploaded: (file: UploadedArticleFile) => void;
  onChange: (fileId: string | null) => void;
}) {
  const cover = images.find((image) => image.fileId === coverObjectKey);
  const bodyImages = images.filter((image) => body.includes(`file:${image.fileId}`));
  return (
    <Panel title="Ảnh bìa" description="Hiện ở đầu bài và trong danh sách tin tức.">
      {cover ? (
        <div className="aspect-video overflow-hidden rounded-xl bg-subtle">
          <ArticleImage
            key={cover.fileId}
            file={cover.preview}
            alt={cover.fileName}
            className="h-full w-full object-cover"
          />
        </div>
      ) : null}
      <ArticleUploads
        tenantId={tenantId}
        imagesOnly
        variant={cover ? 'button' : 'dropzone'}
        label={cover ? 'Đổi ảnh' : 'Tải ảnh bìa (PNG, JPEG, WebP)'}
        disabled={disabled || !canUpload}
        onBusy={onBusy}
        onUploaded={onUploaded}
      />
      {coverObjectKey ? (
        <Button variant="outline" disabled={disabled} onClick={() => onChange(null)}>
          Bỏ ảnh bìa
        </Button>
      ) : null}
      {!canUpload ? (
        <p className="text-caption text-fg-secondary">
          Đã đạt giới hạn. Gỡ bớt tệp hoặc chọn ảnh có sẵn trong bài.
        </p>
      ) : null}
      {bodyImages.length ? (
        <div className="space-y-2 border-t border-border pt-3">
          <p className="text-caption text-fg-secondary">Hoặc chọn ảnh trong bài</p>
          <div className="grid grid-cols-3 gap-2">
            {bodyImages.map((image) => {
              const chosen = image.fileId === coverObjectKey;
              return (
                <button
                  key={image.fileId}
                  type="button"
                  disabled={disabled}
                  aria-label={`Chọn ảnh bìa: ${image.fileName}`}
                  aria-pressed={chosen}
                  title={image.fileName}
                  onClick={() => onChange(image.fileId)}
                  className={`aspect-video min-w-0 overflow-hidden rounded-lg border-2 disabled:opacity-60 ${chosen ? 'border-primary' : 'border-transparent hover:border-border'}`}
                >
                  <ArticleImage
                    file={image.preview}
                    alt={image.fileName}
                    className="h-full w-full object-cover"
                  />
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </Panel>
  );
}
