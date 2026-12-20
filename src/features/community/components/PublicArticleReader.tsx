import { useState } from 'react';
import { articleFileApi } from '../api/articleFileApi';
import { getErrorMessage, normalizeError } from '@/core/errors';
import { Alert, Button, Icon } from '@/shared/ui';
import type { ArticleResponse } from '../model/contracts';
import { ArticleContent, ArticleImage } from './ArticleContent';
import { removeArticleImage } from '../model/articleMedia';
import './publicArticle.css';

const DATE = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'long' });
const TIME = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  hour: '2-digit',
  minute: '2-digit',
});
const FILE_ID = /^[a-f0-9-]{36}$/i;

function safeVideo(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

/** Reading layout for anonymous portal visitors; management/member views keep their existing layout. */
export function PublicArticleReader({ article }: { article: ArticleResponse }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const fileOf = (key: string) =>
    articleFileApi.published(article.tenantId, article.articleId, key, 'public');
  const orderedMedia = [...article.media].sort((a, b) => a.sortOrder - b.sortOrder);
  const inlineImages = new Set(
    article.bodyFormat === 'MARKDOWN'
      ? [...article.body.matchAll(/!\[[^\]\n]*\]\(file:([a-f0-9-]{36})\)/gi)].map((match) =>
          match[1]?.toLowerCase(),
        )
      : [],
  );
  const image = (key: string, alt: string) =>
    orderedMedia.some((item) => item.mediaType === 'IMAGE' && item.objectKey === key) ? (
      <ArticleImage key={key} file={fileOf(key)} alt={alt} className="public-news-image" />
    ) : (
      <span>{alt}</span>
    );
  const cover = article.coverObjectKey;
  const gallery = orderedMedia.filter(
    (item) =>
      item.mediaType === 'IMAGE' &&
      item.objectKey &&
      FILE_ID.test(item.objectKey) &&
      item.objectKey !== cover &&
      !inlineImages.has(item.objectKey.toLowerCase()),
  );
  const attachments = orderedMedia.filter((item) => item.mediaType !== 'IMAGE');
  const published = article.publishedAt ? new Date(article.publishedAt) : null;
  const minutes = Math.max(
    1,
    Math.ceil(article.body.trim().split(/\s+/).filter(Boolean).length / 220),
  );

  async function download(key: string, name: string) {
    if (busy) return;
    setBusy(key);
    setError(null);
    try {
      const result = await articleFileApi.download(fileOf(key));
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
    <article className="mx-auto w-full max-w-3xl">
      <div className="mb-7 border-b border-border pb-7">
        <p className="mb-3 text-caption font-semibold uppercase tracking-widest text-primary">
          Bản tin hiệp hội
        </p>
        <h1 className="public-news-title break-words font-serif text-fg">{article.title}</h1>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-caption text-fg-muted">
          {published && !Number.isNaN(published.getTime()) ? (
            <time dateTime={article.publishedAt ?? undefined}>
              {DATE.format(published)} <span aria-hidden="true">·</span> {TIME.format(published)}
            </time>
          ) : null}
          <span className="inline-flex items-center gap-1.5">
            <Icon name="clock" className="h-4 w-4" /> Khoảng {minutes} phút đọc
          </span>
        </div>
      </div>
      {article.summary ? (
        <p className="mb-7 text-body-lg font-medium leading-relaxed text-fg-secondary">
          {article.summary}
        </p>
      ) : null}
      {cover ? (
        <figure className="mb-8 overflow-hidden rounded-xl bg-subtle/50 p-3 sm:p-4">
          {image(cover, article.title)}
        </figure>
      ) : null}
      <div className="public-article-prose text-fg">
        <ArticleContent
          body={
            cover && article.bodyFormat === 'MARKDOWN'
              ? removeArticleImage(article.body, cover)
              : article.body
          }
          format={article.bodyFormat}
          image={image}
        />
      </div>
      {gallery.length > 0 ? (
        <section className="mt-9 border-t border-border pt-6" aria-label="Ảnh trong bài">
          <h2 className="mb-4 text-body font-semibold">Ảnh trong bài</h2>
          <div className="grid gap-4">
            {gallery.map((item) => (
              <figure key={item.articleMediaId} className="rounded-xl bg-subtle/50 p-3">
                {item.objectKey ? image(item.objectKey, item.fileName || 'Ảnh bài viết') : null}
              </figure>
            ))}
          </div>
        </section>
      ) : null}
      {attachments.length > 0 ? (
        <section className="mt-9 border-t border-border pt-6" aria-label="Tài liệu đính kèm">
          <h2 className="mb-1 text-body font-semibold">Tài liệu & liên kết</h2>
          <p className="mb-4 text-caption text-fg-muted">
            Thông tin bổ sung được hiệp hội đính kèm trong bài viết.
          </p>
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <ul className="flex flex-col gap-3">
            {attachments.map((item) => {
              const video = item.mediaType === 'VIDEO_LINK' ? safeVideo(item.externalUrl) : null;
              return (
                <li
                  key={item.articleMediaId}
                  className="flex items-center gap-3 rounded-xl border border-border bg-subtle/30 p-3 sm:p-4"
                >
                  <Icon name="document" className="h-5 w-5 shrink-0 text-primary" />
                  <span className="min-w-0 flex-1 break-words text-body font-medium">
                    {item.fileName || (video ? 'Video đính kèm' : 'Tài liệu đính kèm')}
                  </span>
                  {video ? (
                    <a
                      href={video}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 text-body font-semibold text-primary underline underline-offset-4"
                    >
                      Xem video <span className="sr-only">(mở trong tab mới)</span>
                    </a>
                  ) : item.mediaType === 'FILE' &&
                    item.objectKey &&
                    FILE_ID.test(item.objectKey) ? (
                    <Button
                      variant="secondary"
                      disabled={busy !== null}
                      loading={busy === item.objectKey}
                      onClick={() => {
                        if (item.objectKey)
                          void download(item.objectKey, item.fileName || 'tai-lieu');
                      }}
                    >
                      Tải về
                    </Button>
                  ) : (
                    <span className="text-caption text-fg-muted">Không khả dụng</span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </article>
  );
}
