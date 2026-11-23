import { render, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { AssistantAnswerContent } from '@/features/aiAssistant/components/AssistantAnswerContent';
import { readingProgress } from '@/features/aiAssistant/api/aiAssistantApi';

test('paragraph citations show only the supporting document and retain partial coverage', () => {
  const { container } = render(
    <AssistantAnswerContent
      text={'Rule A.\n\nRule B.'}
      coverage={{
        documentsSelected: 2,
        documentsRead: 2,
        chunksRead: 4,
        chunksAvailable: 8,
        readCalls: 2,
        partial: true,
      }}
      citations={['A', 'B'].map((name) => ({
        sourceType: 'ASSOCIATION_DOCUMENT',
        externalSourceId: 'tenant',
        externalDocumentId: name,
        sourceVersion: '1',
        title: `Source ${name}`,
        excerpt: `Original ${name}`,
        score: 1,
        supports: [`Rule ${name}.`],
      }))}
    />,
  );
  const sources = container.querySelectorAll('details');
  expect(sources).toHaveLength(3);
  expect(within(sources[0] as HTMLElement).getByText('Source A')).toBeInTheDocument();
  expect(within(sources[0] as HTMLElement).queryByText('Source B')).toBeNull();
  expect(screen.getByText(/Chưa bao quát toàn bộ/)).toBeInTheDocument();
});

test('progress accepts only bounded known stages', () => {
  expect(readingProgress({ stage: 'READING', completed: 1, total: 2 })?.completed).toBe(1);
  for (const value of [
    null,
    { stage: 'ACCOUNT', completed: 0, total: 0 },
    { stage: 'READING', completed: 3, total: 2 },
    { stage: 'READING', completed: 1, total: 1000 },
  ])
    expect(readingProgress(value)).toBeUndefined();
});
