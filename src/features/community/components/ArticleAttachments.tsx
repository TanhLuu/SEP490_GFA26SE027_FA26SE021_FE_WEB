import { MAX_ARTICLE_FILES } from '../model/articleDraft';
import { useState } from 'react';
import { Video } from 'lucide-react';
import { Button, FormDialog, Icon, Panel, TextField } from '@/shared/ui';
import { RowIconButton } from '@/shared/ui/ListToolbar';
import type { ArticleMediaDraft } from '../model/articleMedia';
import { ArticleUploads, type UploadedArticleFile } from './ArticleUploads';

export function ArticleAttachments({
  tenantId,
  media,
  full,
  fileCount,
  mediaFull,
  disabled,
  error,
  onBusy,
  onUploaded,
  onChange,
}: {
  tenantId: string;
  media: ArticleMediaDraft[];
  fileCount: number;
  mediaFull: boolean;
  full: boolean;
  disabled: boolean;
  error?: string;
  onBusy: (busy: boolean) => void;
  onUploaded: (file: UploadedArticleFile) => void;
  onChange: (media: ArticleMediaDraft[]) => void;
}) {
  const [video, setVideo] = useState<ArticleMediaDraft | null>(null);
  const [videoError, setVideoError] = useState('');
  const attachments = media.filter((item) => item.mediaType !== 'IMAGE');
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
        actions={
          <span
            className="text-caption font-medium text-fg-secondary"
            title="Gồm ảnh bìa, ảnh trong bài và tài liệu"
          >
            {fileCount}/{MAX_ARTICLE_FILES} tệp
          </span>
        }
      >
        <div className="grid grid-cols-2 items-start gap-2">
          <ArticleUploads
            tenantId={tenantId}
            label="Tải tài liệu"
            variant="button"
            documentsOnly
            disabled={disabled || full}
            onBusy={onBusy}
            onUploaded={onUploaded}
          />
          <Button variant="outline" disabled={disabled || mediaFull} onClick={addVideo}>
            Thêm video
          </Button>
        </div>
        <p className="text-caption text-fg-secondary">
          PDF, DOCX, XLSX · Tối đa 10 MB/tệp. Số tệp gồm cả ảnh và không tính liên kết video.
        </p>
        {mediaFull ? (
          <p className="text-caption text-fg-secondary">Bài đã có tối đa 50 tệp và liên kết.</p>
        ) : null}
        {attachments.length ? (
          <ul className="min-w-0 space-y-2">
            {attachments.map((item) => (
              <li
                key={item.key}
                className="flex min-w-0 items-center gap-2 rounded-lg border border-border p-2"
              >
                {item.mediaType === 'VIDEO_LINK' ? (
                  <Video aria-hidden="true" className="h-5 w-5 shrink-0 text-fg-muted" />
                ) : (
                  <Icon name="document" className="h-5 w-5 shrink-0 text-fg-muted" />
                )}
                <div className="min-w-0 flex-1">
                  <p
                    className="truncate text-sm font-medium text-fg"
                    title={item.fileName || item.externalUrl}
                  >
                    {item.fileName || (item.mediaType === 'VIDEO_LINK' ? 'Video' : 'Tệp không tên')}
                  </p>
                  <p
                    className="truncate text-caption text-fg-secondary"
                    title={item.externalUrl || undefined}
                  >
                    {item.mediaType === 'VIDEO_LINK'
                      ? 'Video · HTTPS'
                      : `Tài liệu${item.fileName.includes('.') ? ` · ${item.fileName.split('.').at(-1)?.toUpperCase()}` : ''}`}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1">
                  {item.mediaType === 'VIDEO_LINK' ? (
                    <RowIconButton
                      icon="edit"
                      label={`Sửa video ${item.fileName || ''}`.trim()}
                      disabled={disabled}
                      onClick={() => {
                        setVideoError('');
                        setVideo({ ...item });
                      }}
                    />
                  ) : null}
                  <RowIconButton
                    icon="trash"
                    tone="danger"
                    disabled={disabled}
                    label={`Gỡ ${item.fileName || 'tệp'}`}
                    onClick={() => onChange(media.filter((other) => other.key !== item.key))}
                  />
                </div>
              </li>
            ))}
          </ul>
        ) : null}
        {error ? (
          <p role="alert" className="text-caption text-danger">
            {error}
          </p>
        ) : null}
        {video ? (
          <FormDialog
            open
            title={media.some((item) => item.key === video.key) ? 'Sửa video' : 'Thêm video'}
            dismissOnBackdrop={false}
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
                if (!existing && mediaFull) {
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
              <div className="management-form-actions">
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
      </Panel>
    </div>
  );
}
