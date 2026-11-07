import { Link } from 'react-router';
import type { CompanyRecommendationView } from '../model/contracts';
import { networkingPaths } from '../networkingPaths';
export function RelatedPost({ item }: { item: CompanyRecommendationView }) {
  if (!item.relatedPost) return null;
  return (
    <>
      <p className="text-body text-fg-secondary">
        Bài đăng liên quan:{' '}
        <Link
          className="text-primary hover:underline"
          to={networkingPaths.need(item.relatedPost.businessNeedId)}
        >
          {item.relatedPost.title}
        </Link>
      </p>
      {item.relatedPost.specification ? (
        <p className="text-caption text-fg-secondary">
          Quy cách của đối tác: {item.relatedPost.specification}
        </p>
      ) : null}
    </>
  );
}
