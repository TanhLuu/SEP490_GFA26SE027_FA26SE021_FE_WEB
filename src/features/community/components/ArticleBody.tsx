import { useState } from 'react';
import { articleFileApi } from '../api/articleFileApi';
import { getErrorMessage, normalizeError } from '@/core/errors';
import { Alert, Button, Panel } from '@/shared/ui';
import { ArticleContent, ArticleImage } from './ArticleContent';
import type { ArticleResponse } from '../model/contracts';

export function ArticleBody({
  article,
  mode = 'reader',
  originalFileKeys = [],
}: {
  article: ArticleResponse;
  mode?: 'reader' | 'management' | 'draft' | 'public';
  originalFileKeys?: string[];
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const fileOf = (id: string) =>
    mode === 'draft' && !originalFileKeys.includes(id)
      ? articleFileApi.pending(article.tenantId, id)
      : articleFileApi.published(
          article.tenantId,
          article.articleId,
          id,
          mode === 'draft' ? 'management' : mode,
        );
  const image = (id: string, alt: string) =>
    article.media.some((m) => m.mediaType === 'IMAGE' && m.objectKey === id) ? (
      <ArticleImage key={`${mode}:${id}`} file={fileOf(id)} alt={alt} />
    ) : (
      <span>{alt}</span>
    );
  // Images already shown in the text or as the cover are not listed again as attachments.
  const attachments = article.media.filter(
    (media) =>
      media.mediaType !== 'IMAGE' ||
      (media.objectKey !== article.coverObjectKey &&
        !article.body.includes(`file:${media.objectKey}`)),
  );
  async function download(id: string, name: string) {
    setBusy(id);
    setError(null);
    try {
      const result = await articleFileApi.download(fileOf(id));
      const url = URL.createObjectURL(result.blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = result.fileName || name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) {
      setError(getErrorMessage(normalizeError(cause)));
    } finally {
      setBusy(null);
    }
  }
  return (
    <Panel title="Nội dung">
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {article.coverObjectKey ? image(article.coverObjectKey, article.title) : null}
      {article.summary ? (
        <p className="text-body-lg font-medium text-fg">{article.summary}</p>
      ) : null}
      <ArticleContent body={article.body} format={article.bodyFormat} image={image} />
      {attachments.length > 0 ? (
        <div className="flex flex-col gap-2 border-t border-border pt-4">
          <h3 className="text-body font-semibold text-fg">Tệp & liên kết đính kèm</h3>
          <ul className="flex flex-col gap-1">
            {attachments.map((media) => (
              <li key={media.articleMediaId} className="text-body">
                {media.mediaType === 'VIDEO_LINK' && media.externalUrl?.startsWith('https://') ? (
                  <a
                    href={media.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline"
                  >
                    {media.fileName || 'Video'} (mở trong tab mới)
                  </a>
                ) : media.objectKey && /^[a-f0-9-]{36}$/i.test(media.objectKey) ? (
                  <>
                    {media.mediaType === 'IMAGE' &&
                    media.objectKey !== article.coverObjectKey &&
                    !article.body.includes(`file:${media.objectKey}`)
                      ? image(media.objectKey, media.fileName || 'Ảnh bài viết')
                      : null}
                    <Button
                      variant="ghost"
                      disabled={busy !== null}
                      loading={busy === media.objectKey}
                      onClick={() =>
                        void download(media.objectKey ?? '', media.fileName || 'tai-lieu')
                      }
                    >
                      Tải {media.fileName || 'tệp'}
                    </Button>
                  </>
                ) : (
                  <span className="text-fg-secondary">
                    {media.fileName || 'Tệp cũ'} — chưa có tệp để tải.
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </Panel>
  );
}
