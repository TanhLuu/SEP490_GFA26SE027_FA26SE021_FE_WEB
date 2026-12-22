import { reviewWait } from '../utils/reviewWait';

/** How long a submission has waited for the Super Admin. Never shown to the company or the association. */
export function ReviewWait({ submittedAt }: { submittedAt: string | null | undefined }) {
  const wait = reviewWait(submittedAt);
  if (!wait) return null;
  return (
    <span
      className={`block text-xs ${wait.late ? 'font-semibold text-danger' : 'text-fg-secondary'}`}
    >
      {wait.text}
    </span>
  );
}
