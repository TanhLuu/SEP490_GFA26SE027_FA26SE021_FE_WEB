import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { AssistantSources } from '@/features/aiAssistant/components/AssistantSources';
import type { AssistantCitation } from '@/features/aiAssistant/api/aiAssistantApi';

const source: AssistantCitation = {
  sourceType: 'ASSOCIATION_DOCUMENT',
  externalSourceId: 'tenant',
  externalDocumentId: 'document',
  sourceVersion: '1',
  title: 'Quy chế',
  excerpt: 'Đoạn thứ nhất.',
  score: 1,
};

test('groups the same source version while retaining every distinct excerpt', () => {
  const ending = 'Đoạn nguồn thứ hai. '.repeat(40) + 'Thông tin ở cuối đoạn.';
  render(
    <AssistantSources
      citations={[
        source,
        source,
        { ...source, excerpt: ending },
        { ...source, sourceVersion: '2' },
      ]}
    />,
  );
  expect(screen.getByText('Tham khảo (2 tài liệu)')).toBeInTheDocument();
  expect(screen.getByText('Phiên bản 1')).toBeInTheDocument();
  expect(screen.getByText('Phiên bản 2')).toBeInTheDocument();
  expect(screen.getAllByText('Đoạn thứ nhất.')).toHaveLength(2);
  expect(screen.getByText(ending.replace(/\s+/g, ' ').trim())).toBeInTheDocument();
});

test('empty sources never invent a reference', () => {
  const view = render(<AssistantSources citations={[]} />);
  expect(view.container).toBeEmptyDOMElement();
});
