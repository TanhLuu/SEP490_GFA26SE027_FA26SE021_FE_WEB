import type { CompanyRecommendationView } from '../model/contracts';

/** Raw relevance measures are not calibrated probabilities and must not become percentages. */
export function RecommendationScore({ item }: { item: CompanyRecommendationView }) {
  const score = item.lexicalScore;
  const bounded = item.scoreKind === 'EMBEDDING_COSINE' || item.scoreKind === 'BASIC_KEYWORD';
  const lexical = !item.scoreKind || item.scoreKind === 'LEXICAL_FTS';
  if (!Number.isFinite(score) || score < 0 || (bounded && score > 1) || (!bounded && !lexical))
    return null;
  const label =
    item.scoreKind === 'EMBEDDING_COSINE'
      ? 'Độ liên quan nội dung: '
      : item.scoreKind === 'BASIC_KEYWORD'
        ? 'Gợi ý cơ bản · mức khớp từ khóa: '
        : 'Điểm liên quan từ khóa: ';
  return (
    <p className="text-caption font-semibold text-primary">
      {label}
      {score.toLocaleString('vi-VN', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
      {bounded ? ' / 1' : ''}
    </p>
  );
}
