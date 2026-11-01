import { useState } from 'react';
import { Link } from 'react-router';
import { useResource } from '@/shared/hooks/useResource';
import { Panel } from '@/shared/ui';
import { PageControls, ResourceFeedback } from '@/shared/ui/RecordView';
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
  const path = `/b2b-networking/api/tenants/${encodeURIComponent(tenantId)}/b2b/needs`;
  const posts = useResource<B2BPage<BusinessNeedView>>(path, {
    page,
    pageSize: 10,
    companyId,
  });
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
