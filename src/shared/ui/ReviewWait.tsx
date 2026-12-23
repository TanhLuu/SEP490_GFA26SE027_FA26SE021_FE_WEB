import { reviewWait } from '../utils/reviewWait';

const TONES = {
  normal: 'text-fg-secondary',
  soon: 'font-semibold text-warning',
  late: 'font-semibold text-danger',
};

/** The Super Admin's deadline to decide a submission and the time left. Never shown to the company or the association. */
export function ReviewWait({ submittedAt }: { submittedAt: string | null | undefined }) {
  const wait = reviewWait(submittedAt);
  if (!wait) return null;
  return <span className={`block text-xs ${TONES[wait.tone]}`}>{wait.text}</span>;
}
