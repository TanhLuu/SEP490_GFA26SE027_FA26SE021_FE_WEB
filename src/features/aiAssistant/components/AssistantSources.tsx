import type { AssistantCitation } from '../api/aiAssistantApi';

export function AssistantSources({ citations }: { citations: AssistantCitation[] }) {
  const groups = new Map<string, { citation: AssistantCitation; excerpts: Set<string> }>();
  citations.forEach((citation, index) => {
    const key = JSON.stringify([
      citation.sourceType,
      citation.externalSourceId,
      citation.externalDocumentId || `unknown:${index}`,
      citation.sourceVersion,
    ]);
    const group = groups.get(key) ?? { citation, excerpts: new Set<string>() };
    if (citation.excerpt.trim()) group.excerpts.add(citation.excerpt.trim());
    groups.set(key, group);
  });
  if (groups.size === 0) return null;
  return (
    <details className="mt-3 rounded-xl border border-border p-3 text-body">
      <summary className="cursor-pointer font-medium text-primary">
        Tham khảo ({groups.size} tài liệu)
      </summary>
      <p className="my-3 text-caption text-fg-muted">
        Các đoạn nguồn cấp cho câu trả lời. Hãy đối chiếu khi cần xác nhận.
      </p>
      {[...groups].map(([key, group]) => (
        <section key={key} className="mt-3 space-y-2">
          <h3 className="font-semibold">{group.citation.title || 'Tài liệu tham khảo'}</h3>
          {group.citation.sourceVersion ? (
            <p className="text-caption text-fg-muted">Phiên bản {group.citation.sourceVersion}</p>
          ) : null}
          {[...group.excerpts].map((excerpt) => (
            <p key={excerpt} className="whitespace-pre-wrap break-words text-fg-secondary">
              {excerpt}
            </p>
          ))}
        </section>
      ))}
    </details>
  );
}
