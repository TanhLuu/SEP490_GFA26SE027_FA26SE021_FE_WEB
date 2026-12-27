import { text, type Row } from '@/shared/types/records';
import { formatDate } from '@/shared/utils/formatDateTime';

const DAY = 24 * 60 * 60 * 1000;

/** How the company's earlier membership in this association ended, for the AA reviewing a request to rejoin. */
export function priorMembershipNote(prior: Row | null | undefined): {
  tone: 'info' | 'warning';
  text: string;
} | null {
  if (!prior || !text(prior, 'endedAt')) return null;
  const joined = formatDate(text(prior, 'joinedAt'));
  const ended = formatDate(text(prior, 'endedAt'));
  const terminated = text(prior, 'ending') === 'TERMINATED';
  const reason = text(prior, 'reason');
  let note = terminated
    ? `Doanh nghiệp từng là hội viên từ ${joined}; hiệp hội đã chấm dứt tư cách hội viên ngày ${ended}${reason ? ` (lý do: ${reason})` : ''}.`
    : `Doanh nghiệp từng là hội viên từ ${joined} và tự rời hội ngày ${ended}.`;
  const suspendedAt = text(prior, 'suspendedAt');
  if (suspendedAt) {
    const why = text(prior, 'suspensionReason');
    note += ` Lúc đó doanh nghiệp đang bị tạm ngưng từ ${formatDate(suspendedAt)}${why ? ` (lý do: ${why})` : ''}.`;
  }
  return { tone: terminated || suspendedAt ? 'warning' : 'info', text: note };
}

/** What a termination takes away: the running term with its days left and every prepaid term (never refunded). */
export function terminationImpact(terms: Row[], now: number): string[] {
  const paid = terms.filter((term) => text(term, 'status') === 'PAID' && !text(term, 'replacedAt'));
  const lines: string[] = [];
  for (const term of paid) {
    const starts = Date.parse(text(term, 'startsAt'));
    const ends = Date.parse(text(term, 'endsAt'));
    if (Number.isNaN(ends) || ends <= now) continue;
    const name = text(term, 'packageName') || 'Gói hội viên';
    if (starts <= now) {
      const left = Math.ceil((ends - now) / DAY);
      lines.push(
        `${name} đang dùng, còn hiệu lực đến ${formatDate(text(term, 'endsAt'))} (còn ${left} ngày).`,
      );
    } else {
      lines.push(
        `Kỳ đã trả trước ${name} từ ${formatDate(text(term, 'startsAt'))} đến ${formatDate(text(term, 'endsAt'))}.`,
      );
    }
  }
  return lines;
}
