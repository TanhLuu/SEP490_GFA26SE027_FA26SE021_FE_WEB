import { render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { AppError } from '@/core/errors';
import { ResourceView } from '@/features/community/components/CommunityUi';
import { communityErrorMessage } from '@/features/community/model/communityErrors';

test('Suspension hides content retained from a previous successful read', () => {
  const error = new AppError({ category: 'forbidden', status: 403, code: 'TENANT_NOT_ACTIVE' });
  render(
    <ResourceView
      resource={{ status: 'error', data: { title: 'Bài đã tải trước đó' }, error, reload: vi.fn() }}
    >
      {(data) => <p>{data.title}</p>}
    </ResourceView>,
  );
  expect(screen.queryByText('Bài đã tải trước đó')).not.toBeInTheDocument();
  expect(screen.getByText(/Hiệp hội đang tạm ngưng/)).toBeVisible();
});

test('A suspension code takes precedence over a generic permission message', () => {
  const error = new AppError({ category: 'forbidden', status: 403, code: 'TENANT_NOT_ACTIVE' });
  expect(communityErrorMessage(error, { forbidden: 'Không có quyền đọc bài.' })).toContain(
    'Hiệp hội đang tạm ngưng',
  );
});
