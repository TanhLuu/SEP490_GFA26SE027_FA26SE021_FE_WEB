import type { CompanyRecommendationView } from '../model/contracts';

/** Raw relevance measures are not calibrated probabilities and must not become percentages. */
export function RecommendationScore({ item }: { item: CompanyRecommendationView }) {
  const score = item.lexicalScore;
  const semantic = item.scoreKind === 'EMBEDDING_COSINE';
  const lexical = !item.scoreKind || item.scoreKind === 'LEXICAL_FTS';
  if (!Number.isFinite(score) || score < 0 || (semantic && score > 1) || (!semantic && !lexical))
    return null;
  return (
    <p className="text-caption font-semibold text-primary">
      {semantic ? 'Độ liên quan nội dung: ' : 'Điểm liên quan từ khóa: '}
      {score.toLocaleString('vi-VN', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
      {semantic ? ' / 1' : ''}
    </p>
  );
}
