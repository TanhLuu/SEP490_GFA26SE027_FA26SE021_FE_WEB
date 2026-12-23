import {
  consequenceLines,
  consequenceTone,
  type DecisionConsequence,
} from '../utils/decisionConsequence';
import { Alert } from './Alert';
import { Button } from './Button';

/**
 * What a Super Admin's decision does, as the service computed it. Without it the decision cannot be confirmed, so the
 * reader is told and can load it again.
 */
export function ConsequenceAlert({
  owner,
  consequence,
  selfSubmitted = false,
  loading,
  onRetry,
}: {
  owner: 'Doanh nghiệp' | 'Hiệp hội';
  consequence: DecisionConsequence | null | undefined;
  /** Optional documents the owner added on its own. */
  selfSubmitted?: boolean;
  loading: boolean;
  onRetry: () => void;
}) {
  if (consequence)
    return (
      <Alert tone={consequenceTone(consequence)}>
        {consequenceLines(owner, consequence).map((line) => (
          <p key={line}>{line}</p>
        ))}
        {selfSubmitted ? (
          <p>{`Đây là giấy tờ không bắt buộc ${owner.toLowerCase()} tự bổ sung nên không bao giờ dẫn đến đình chỉ.`}</p>
        ) : null}
      </Alert>
    );
  if (loading)
    return (
      <p role="status" className="text-caption text-fg-secondary">
        Đang kiểm tra hậu quả của thao tác…
      </p>
    );
  return (
    <Alert tone="danger">
      <p>Chưa kiểm tra được hậu quả của thao tác này, hoặc hồ sơ vừa đổi trạng thái.</p>
      <Button variant="outline" className="mt-2" onClick={onRetry}>
        Thử lại
      </Button>
    </Alert>
  );
}
