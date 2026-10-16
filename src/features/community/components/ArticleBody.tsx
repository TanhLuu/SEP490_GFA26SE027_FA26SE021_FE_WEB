import { useState } from 'react';
import { apiDownload } from '@/core/api';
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
  const root = `/community-event/api/${mode === 'public' ? 'public/' : ''}tenants/${encodeURIComponent(article.tenantId)}`;
  const filePath = (id: string) =>
    mode === 'draft' && !originalFileKeys.includes(id)
      ? `${root}/articles/uploads/${encodeURIComponent(id)}`
      : `${root}/${mode === 'reader' ? 'content/feed' : 'articles'}/${encodeURIComponent(article.articleId)}/files/${encodeURIComponent(id)}`;
  const image = (id: string, alt: string) =>
    article.media.some((m) => m.mediaType === 'IMAGE' && m.objectKey === id) ? (
      <ArticleImage
        key={`${mode}:${id}`}
        path={filePath(id)}
        alt={alt}
        authenticated={mode !== 'public'}
      />
    ) : (
      <span>{alt}</span>
    );
  async function download(id: string, name: string) {
    setBusy(id);
    setError(null);
    try {
      const result = await apiDownload(filePath(id), { authenticated: mode !== 'public' });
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
      {article.media.length > 0 ? (
        <div className="flex flex-col gap-2 border-t border-border pt-4">
          <h3 className="text-body font-semibold text-fg">Tệp & liên kết đính kèm</h3>
          <ul className="flex flex-col gap-1">
            {article.media.map((media) => (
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
