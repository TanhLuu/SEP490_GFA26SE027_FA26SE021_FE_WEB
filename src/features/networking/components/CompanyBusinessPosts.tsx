import { useState } from 'react';
import { Link } from 'react-router';
import { useResource } from '@/shared/hooks/useResource';
import { Panel } from '@/shared/ui';
import { PageControls, ResourceFeedback } from '@/shared/ui/RecordView';
import { b2bOwnerApi } from '../api/b2bApi';
import type { B2BPage, BusinessNeedView } from '../model/contracts';
import { networkingPaths } from '../networkingPaths';

export function CompanyBusinessPosts({
  companyId,
  tenantId,
}: {
  companyId: string;
  tenantId: string;
}) {
  const [page, setPage] = useState(1);
  const posts = useResource<B2BPage<BusinessNeedView>>(
    (signal) => b2bOwnerApi.discoverNeeds(tenantId, { page, pageSize: 10, companyId }, signal),
    [tenantId, page, companyId],
  );
  return (
    <Panel title="Bài mua / bán" description="Bài đang hiển thị trong hiệp hội bạn đã chọn.">
      <ResourceFeedback {...posts} />
      <ul className="divide-y divide-border">
        {(posts.data?.items ?? []).map((post) => (
          <li key={post.businessNeedId} className="flex items-center justify-between gap-3 py-3">
            <Link
              className="font-medium text-primary"
              to={networkingPaths.need(post.businessNeedId)}
            >
              {post.title}
            </Link>
            <span>{post.needType === 'BUY' ? 'Muốn mua' : 'Muốn bán'}</span>
          </li>
        ))}
      </ul>
      {posts.data?.items.length === 0 ? <p>Chưa có bài mua / bán.</p> : null}
      {posts.data && posts.data.totalCount > 10 ? (
        <PageControls
          page={page}
          pageSize={10}
          total={posts.data.totalCount}
          onPage={setPage}
          disabled={posts.loading}
        />
      ) : null}
    </Panel>
  );
}
