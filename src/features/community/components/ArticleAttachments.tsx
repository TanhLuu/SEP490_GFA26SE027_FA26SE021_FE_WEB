import { useState } from 'react';
import { Button, ConfirmDialog, FormDialog, Panel, TextField } from '@/shared/ui';
import type { ArticleMediaDraft } from '../model/articleMedia';
import { ArticleUploads, type UploadedArticleFile } from './ArticleUploads';

export function ArticleAttachments({
  tenantId,
  media,
  coverObjectKey,
  body,
  disabled,
  error,
  onBusy,
  onUploaded,
  onChange,
  onCoverChange,
}: {
  tenantId: string;
  media: ArticleMediaDraft[];
  coverObjectKey: string | null;
  body: string;
  disabled: boolean;
  error?: string;
  onBusy: (busy: boolean) => void;
  onUploaded: (file: UploadedArticleFile) => void;
  onChange: (media: ArticleMediaDraft[]) => void;
  onCoverChange: (key: string | null) => void;
}) {
  const [video, setVideo] = useState<ArticleMediaDraft | null>(null);
  const [videoError, setVideoError] = useState('');
  const [removing, setRemoving] = useState<ArticleMediaDraft | null>(null);
  const addVideo = () => {
    setVideoError('');
    setVideo({
      key: crypto.randomUUID(),
      mediaType: 'VIDEO_LINK',
      fileName: '',
      externalUrl: '',
      objectKey: null,
    });
  };
  return (
    <div onSubmit={(event) => event.stopPropagation()}>
      <Panel
        title="Tệp đính kèm"
        description="Tài liệu và video hiện ở cuối bài. Để đặt ảnh giữa các đoạn văn, dùng Chèn ảnh trên thanh công cụ."
        actions={
          <Button variant="outline" disabled={disabled || media.length >= 50} onClick={addVideo}>
            Thêm video
          </Button>
        }
      >
        <ArticleUploads
          tenantId={tenantId}
          label="Thêm tệp đính kèm"
          disabled={disabled || media.length >= 50}
          onBusy={onBusy}
          onUploaded={onUploaded}
        />
        {media.length ? (
          <ul className="space-y-3">
            {media.map((item) => (
              <li
                key={item.key}
                className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="break-all text-body font-medium text-fg">
                    {item.fileName || (item.mediaType === 'VIDEO_LINK' ? 'Video' : 'Tệp không tên')}
                  </p>
                  <p className="break-all text-caption text-fg-secondary">
                    {item.mediaType === 'IMAGE'
                      ? item.objectKey === coverObjectKey
                        ? 'Ảnh bìa · hiển thị trong danh sách tin'
                        : 'Ảnh'
                      : item.mediaType === 'VIDEO_LINK'
                        ? item.externalUrl
                        : 'Tài liệu'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {item.mediaType === 'IMAGE' && item.objectKey ? (
                    <Button
                      variant="outline"
                      disabled={disabled}
                      onClick={() =>
                        onCoverChange(item.objectKey === coverObjectKey ? null : item.objectKey)
                      }
                    >
                      {item.objectKey === coverObjectKey ? 'Bỏ ảnh bìa' : 'Đặt làm ảnh bìa'}
                    </Button>
                  ) : null}
                  {item.mediaType === 'VIDEO_LINK' ? (
                    <Button
                      variant="outline"
                      disabled={disabled}
                      onClick={() => {
                        setVideoError('');
                        setVideo({ ...item });
                      }}
                    >
                      Sửa video
                    </Button>
                  ) : null}
                  <Button
                    variant="ghost"
                    disabled={disabled}
                    aria-label={`Gỡ ${item.fileName || 'tệp'}`}
                    onClick={() => {
                      if (
                        item.objectKey &&
                        (item.objectKey === coverObjectKey ||
                          body.includes(`file:${item.objectKey}`))
                      )
                        setRemoving(item);
                      else onChange(media.filter((other) => other.key !== item.key));
                    }}
                  >
                    Gỡ
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-caption text-fg-secondary">Chưa có tệp đính kèm.</p>
        )}
        {error ? (
          <p role="alert" className="text-caption text-danger">
            {error}
          </p>
        ) : null}
        {video ? (
          <FormDialog
            open
            title={media.some((item) => item.key === video.key) ? 'Sửa video' : 'Thêm video'}
            onClose={() => setVideo(null)}
          >
            <form
              noValidate
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                event.stopPropagation();
                if (disabled) return;
                try {
                  const url = new URL(video.externalUrl.trim());
                  if (
                    url.protocol !== 'https:' ||
                    url.username ||
                    url.password ||
                    video.externalUrl.length > 1000 ||
                    video.fileName.length > 255
                  )
                    throw new Error('video');
                } catch {
                  setVideoError(
                    'Nhập địa chỉ video HTTPS hợp lệ (tối đa 1.000 ký tự); tên video tối đa 255 ký tự.',
                  );
                  return;
                }
                const item = {
                  ...video,
                  externalUrl: video.externalUrl.trim(),
                  fileName: video.fileName.trim(),
                };
                const existing = media.some((current) => current.key === video.key);
                if (!existing && media.length >= 50) {
                  setVideoError('Mỗi bài tối đa 50 tệp và liên kết.');
                  return;
                }
                onChange(
                  existing
                    ? media.map((current) => (current.key === item.key ? item : current))
                    : [...media, item],
                );
                setVideo(null);
              }}
            >
              <TextField
                label="Tên video"
                maxLength={255}
                value={video.fileName}
                placeholder="Ví dụ: Giới thiệu hiệp hội"
                onChange={(event) => setVideo({ ...video, fileName: event.target.value })}
              />
              <TextField
                label="Địa chỉ video"
                required
                type="url"
                maxLength={1000}
                value={video.externalUrl}
                placeholder="https://"
                onChange={(event) => {
                  setVideo({ ...video, externalUrl: event.target.value });
                  setVideoError('');
                }}
              />
              {videoError ? (
                <p role="alert" className="text-caption text-danger">
                  {videoError}
                </p>
              ) : null}
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setVideo(null)}>
                  Hủy
                </Button>
                <Button type="submit" disabled={disabled}>
                  Lưu video
                </Button>
              </div>
            </form>
          </FormDialog>
        ) : null}
        <ConfirmDialog
          open={!!removing}
          title="Gỡ ảnh khỏi bài viết?"
          description="Ảnh này đang được sử dụng. Gỡ ảnh sẽ bỏ cả ảnh bìa và các vị trí chèn ảnh này trong nội dung."
          confirmLabel="Gỡ ảnh"
          onCancel={() => setRemoving(null)}
          confirmDisabled={disabled}
          onConfirm={() => {
            if (!removing || disabled) return;
            onChange(media.filter((item) => item.key !== removing.key));
            setRemoving(null);
          }}
        />
      </Panel>
    </div>
  );
}
