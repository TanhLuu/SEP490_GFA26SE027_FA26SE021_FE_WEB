import { Alert } from '@/shared/ui';
import type { ActionFeedback } from '../model/useResourceAction';

/** Outcome of the last mutation (success, conflict reload, or uncertain outcome). */
export function ActionFeedbackAlert({ feedback }: { feedback: ActionFeedback | null }) {
  return feedback ? <Alert tone={feedback.tone}>{feedback.message}</Alert> : null;
}
