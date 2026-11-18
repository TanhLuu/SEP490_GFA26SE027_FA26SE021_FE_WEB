import { AiMarkdown } from '@/shared/ui/AiMarkdown';
import type { AssistantCitation, AssistantReadCoverage } from '../api/aiAssistantApi';
import { AssistantSources } from './AssistantSources';

export function AssistantAnswerContent({
  text,
  citations = [],
  coverage,
}: {
  text: string;
  citations?: AssistantCitation[];
  coverage?: AssistantReadCoverage | null;
}) {
  const mapped = citations.some((source) => source.supports?.length);
  return (
    <>
      {mapped ? (
        text.split('\n\n').map((paragraph, index) => (
          <div key={index}>
            <AiMarkdown>{paragraph}</AiMarkdown>
            <AssistantSources
              citations={citations.filter((source) => source.supports?.includes(paragraph))}
            />
          </div>
        ))
      ) : (
        <AiMarkdown>{text}</AiMarkdown>
      )}
      {coverage ? (
        <p className="mt-3 text-caption text-fg-muted">
          Đã đọc {coverage.documentsRead}/{coverage.documentsSelected} tài liệu ·{' '}
          {coverage.chunksRead} đoạn
          {coverage.partial ? ' · Chưa bao quát toàn bộ' : ''}
        </p>
      ) : null}
      <AssistantSources citations={citations} />
    </>
  );
}
