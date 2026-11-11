import { useState } from 'react';
import { Link } from 'react-router';
import { useResource } from '@/shared/hooks/useResource';
import { Panel } from '@/shared/ui';
import { PageControls, ResourceFeedback } from '@/shared/ui/RecordView';
import { b2bOwnerApi } from '../api/b2bApi';
import type { B2BPage, BusinessNeedView } from '../model/contracts';
import { groupProducts } from '../model/productCatalog';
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
    (signal) =>
      b2bOwnerApi.discoverNeeds(
        tenantId,
        { page, pageSize: 10, companyId, needType: 'SELL' },
        signal,
      ),
    [tenantId, page, companyId],
  );
  return (
    <Panel
      title="Sản phẩm/Dịch vụ"
      description="Tin bán đang hoạt động trong hiệp hội bạn đã chọn."
    >
      <ResourceFeedback {...posts} />
      {groupProducts(posts.data?.items ?? []).map((group) => (
        <section key={group.id} className="mt-4">
          <h3 className="font-semibold text-fg">{group.label}</h3>
          <ul className="divide-y divide-border">
            {group.posts.map((post) => (
              <li
                key={post.businessNeedId}
                className="flex items-center justify-between gap-3 py-3"
              >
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
        </section>
      ))}
      {posts.data?.items.length === 0 ? <p>Chưa có sản phẩm/dịch vụ đang hoạt động.</p> : null}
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
