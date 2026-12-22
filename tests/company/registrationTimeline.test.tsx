import { render, screen, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { RegistrationTimeline } from '@/features/company/components/RegistrationTimeline';

vi.mock('@/shared/ui/FilePreview', () => ({ FilePreviewButton: () => null }));

test('review history keeps removed files in their original submission only', () => {
  render(
    <RegistrationTimeline
      registrationId="r1"
      registration={{ submittedAt: '2026-12-02T00:00:00Z' }}
      history={[{ toStatus: 'SUBMITTED', changedAt: '2026-12-05T00:00:00Z' }]}
      documents={[
        {
          documentId: 'a',
          fileName: 'old.pdf',
          uploadedAt: '2026-12-01T00:00:00Z',
          removedAt: '2026-12-03T00:00:00Z',
        },
        { documentId: 'b', fileName: 'kept.pdf', uploadedAt: '2026-12-01T00:00:00Z' },
        { documentId: 'c', fileName: 'new.pdf', uploadedAt: '2026-12-04T00:00:00Z' },
      ]}
    />,
  );
  const [first, second] = screen.getAllByText('Giấy tờ đã gửi (2)').map((label) => {
    const details = label.closest('details');
    if (!details) throw new Error('Missing submission details');
    return within(details);
  });
  if (!first || !second) throw new Error('Expected both submissions in the timeline');
  expect(first.getByText(/old.pdf/)).toBeInTheDocument();
  expect(first.queryByText('new.pdf')).toBeNull();
  expect(second.queryByText(/old.pdf/)).toBeNull();
  expect(second.getByText('new.pdf')).toBeInTheDocument();
  expect(screen.getAllByText('kept.pdf')).toHaveLength(2);
});
