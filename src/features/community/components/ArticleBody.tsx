import { Panel } from '@/shared/ui';
import type { ArticleResponse } from '../model/contracts';

/** Article content as plain text (no HTML is rendered from server data) plus safe media links. */
export function ArticleBody({ article }: { article: ArticleResponse }) {
  return (
    <Panel title="Nội dung">
      {article.summary ? (
        <p className="text-body-lg font-medium text-fg">{article.summary}</p>
      ) : null}
      <div className="whitespace-pre-wrap break-words text-body-lg text-fg">{article.body}</div>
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
                ) : (
                  <span className="text-fg-secondary">
                    {media.mediaType === 'IMAGE' ? 'Hình ảnh' : 'Tệp'}:{' '}
                    {media.fileName || 'không tên'}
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
