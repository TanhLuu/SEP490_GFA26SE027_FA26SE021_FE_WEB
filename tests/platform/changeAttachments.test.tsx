import { render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { TenantAttachmentList } from '@/features/platform/components/TenantChangeShared';
import type { TenantChangeRequestView } from '@/features/platform/model/tenantChangeRequests';

vi.mock('@/features/platform/api/tenantChangeApi', () => ({ tenantChangeApi: {} }));

const file = (id: string, submitted: boolean, removedAt: string | null = null) => ({
  attachmentId: id,
  fileName: `${id}.pdf`,
  contentType: 'application/pdf',
  size: 2048,
  createdAt: '2026-12-10T03:00:00Z',
  submitted,
  removedAt,
});

const view = {
  request: { requestId: 'request-1' },
  current: {},
  attachments: [file('reviewed', true), file('replaced', true, '2026-12-12T03:00:00Z')],
} as unknown as TenantChangeRequestView;

test('WEB-PLATFORM-CHANGE-01 [N] the association can remove a reviewed file and no longer sees removed ones', () => {
  render(<TenantAttachmentList tenantId="tenant-1" view={view} onRemove={() => undefined} />);

  expect(screen.getByText('reviewed.pdf')).toBeInTheDocument();
  expect(screen.queryByText('replaced.pdf')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Xóa' })).toBeInTheDocument();
});

test('WEB-PLATFORM-CHANGE-02 [N] the platform still sees a removed file, marked as removed', () => {
  render(<TenantAttachmentList tenantId={null} view={view} />);

  expect(screen.getByText('replaced.pdf')).toBeInTheDocument();
  expect(screen.getByText(/Đã gỡ khỏi yêu cầu/)).toBeInTheDocument();
});
