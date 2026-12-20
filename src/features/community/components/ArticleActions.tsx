import { countArticleFiles, MAX_ARTICLE_FILES } from '../model/articleDraft';
import { Link, useNavigate } from 'react-router';
import { normalizeError } from '@/core/errors';
import { buttonClassName } from '@/shared/ui';
import { articleFileApi } from '../api/articleFileApi';
import { contentApi } from '../api/contentApi';
import { communityAdminPaths } from '../communityPaths';
import { ARTICLE_ERRORS } from '../model/articleLabels';
import type { ArticleResponse } from '../model/contracts';
import { visibilityLabel } from '../model/labels';
import { LifecycleActions, type LifecycleAction } from './CommunityUi';

/** Commands share one pending state and stay together in the page action bar. */
export function ArticleActions({
  article,
  canManage,
  onUpdated,
  onRestored,
}: {
  article: ArticleResponse;
  canManage: boolean;
  onUpdated: (article: ArticleResponse) => void;
  onRestored: () => void;
}) {
  const navigate = useNavigate();
  const { tenantId, articleId } = article;
  if (!canManage) return null;
  const actions: LifecycleAction[] = [];
  const overLimit = countArticleFiles(article.media) > MAX_ARTICLE_FILES;
  if (!overLimit && article.status === 'DRAFT') {
    actions.push({
      key: 'publish',
      label: 'Xuất bản',
      variant: 'primary',
      confirm: {
        title: `Xuất bản “${article.title}”?`,
        description: `Bài viết sẽ hiển thị cho: ${visibilityLabel(article.visibility)}. Hệ thống tự gửi thông báo tới hội viên. Có thể chỉnh sửa sau khi xuất bản; hệ thống lưu lịch sử thay đổi.`,
        confirmLabel: 'Xuất bản',
      },
      run: (signal) =>
        contentApi.publishArticle(tenantId, article.articleId, article.version, signal),
    });
  }
  if (!overLimit)
    actions.push({
      key: 'duplicate',
      label: 'Tạo bản sao',
      run: (signal) => contentApi.duplicateArticle(tenantId, article.articleId, signal),
    });
  if (article.status === 'PUBLISHED') {
    actions.push({
      key: 'archive',
      label: 'Lưu trữ',
      variant: 'danger',
      confirm: {
        title: `Lưu trữ “${article.title}”?`,
        description:
          'Bài viết sẽ không còn hiển thị với hội viên. Vẫn có thể chỉnh sửa trong lúc lưu trữ và khôi phục khi cần.',
        confirmLabel: 'Lưu trữ',
        danger: true,
      },
      run: (signal) =>
        contentApi.archiveArticle(tenantId, article.articleId, article.version, signal),
    });
  }

  if (!overLimit && article.status === 'ARCHIVED')
    actions.push({
      key: 'restore',
      label: 'Khôi phục bài viết',
      confirm: {
        title: 'Khôi phục bài viết?',
        description:
          'Bài viết hiển thị lại với nội dung hiện tại và phạm vi đã chọn; không gửi lại thông báo.',
        confirmLabel: 'Khôi phục',
      },
      run: (signal) =>
        contentApi.restoreArticle(article.tenantId, article.articleId, article.version, signal),
    });
  const draft = article.status === 'DRAFT';
  actions.push({
    key: 'delete',
    label: draft ? 'Xóa bản nháp' : 'Xóa vĩnh viễn',
    variant: 'danger',
    confirm: draft
      ? {
          title: 'Xóa bản nháp?',
          description: 'Bản nháp và lịch sử của bài sẽ bị xóa. Không thể hoàn tác.',
          confirmLabel: 'Xóa bản nháp',
          danger: true,
        }
      : {
          title: `Xóa vĩnh viễn “${article.title}”?`,
          description:
            'Bài viết, lượt đọc và lịch sử chỉnh sửa bị xóa hẳn. Hội viên mở thông báo hoặc liên kết cũ sẽ thấy bài không còn. Muốn chỉ ẩn bài, hãy dùng Lưu trữ. Không thể hoàn tác.',
          confirmLabel: 'Xóa vĩnh viễn',
          danger: true,
        },
    run: async (signal) => {
      try {
        return await articleFileApi.deleteArticle(tenantId, articleId, article.version, signal);
      } catch (cause) {
        const error = normalizeError(cause);
        if (error.category === 'network' || error.category === 'server') {
          try {
            await contentApi.article(article.tenantId, article.articleId, signal);
          } catch (verification) {
            if (normalizeError(verification).category === 'not_found') return;
          }
        }
        throw cause;
      }
    },
  });

  return (
    <>
      {overLimit && (
        <span role="status">
          Hãy chỉnh sửa để bài còn tối đa 10 tệp trước khi sao chép, xuất bản hoặc khôi phục.
        </span>
      )}
      <Link
        className={buttonClassName('outline')}
        to={communityAdminPaths.editArticle(article.articleId)}
      >
        Chỉnh sửa
      </Link>

      <LifecycleActions
        actions={actions}
        errorCopy={ARTICLE_ERRORS}
        onDone={(key, result) => {
          if (key === 'delete') void navigate(communityAdminPaths.content);
          else if (key === 'restore') onRestored();
          else {
            const next = result as ArticleResponse;
            if (key === 'duplicate') void navigate(communityAdminPaths.editArticle(next.articleId));
            else onUpdated(next);
          }
        }}
      />
    </>
  );
}
