import { changedMessage } from '@/core/errors';
import { useState } from 'react';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, ConfirmDialog, SelectField, TextAreaField } from '@/shared/ui';
import { checkInApi } from '../api/eventApi';
import { communityErrorMessage } from '../model/communityErrors';

const reasons = [
  { value: 'wrong', label: 'Điểm danh nhầm doanh nghiệp' },
  { value: 'absent', label: 'Người tham dự chưa có mặt' },
  { value: 'other', label: 'Khác' },
];

interface Props {
  tenantId: string;
  eventId: string;
  registrationId: string;
  attendanceId: string;
  participant: string;
  onDone: () => void;
}

export function RevokeCheckIn({
  tenantId,
  eventId,
  registrationId,
  attendanceId,
  participant,
  onDone,
}: Props) {
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const reason = choice === 'other' ? note.trim() : reasons.find((r) => r.value === choice)?.label;
  const submit = useSubmitAction((signal, text: string) =>
    checkInApi.revokeManual(tenantId, eventId, registrationId, attendanceId, text, signal),
  );

  async function confirm() {
    if (!reason) return;
    setError('');
    const result = await submit.run(reason);
    if (result.status === 'error') {
      setError(
        communityErrorMessage(result.error, {
          conflict: changedMessage('Lượt điểm danh'),
        }),
      );
    } else if (result.status === 'success') {
      setOpen(false);
      onDone();
    }
  }

  return (
    <>
      <Button
        variant="outline"
        onClick={() => {
          setChoice('');
          setNote('');
          setError('');
          setOpen(true);
        }}
      >
        Hủy điểm danh
      </Button>
      <ConfirmDialog
        open={open}
        title="Hủy điểm danh thủ công?"
        description={`Hủy điểm danh của ${participant}. Doanh nghiệp sẽ nhận thông báo và vẫn có thể điểm danh lại trong thời gian diễn ra sự kiện.`}
        confirmLabel="Hủy điểm danh"
        confirmVariant="danger"
        busy={submit.pending}
        confirmDisabled={!reason}
        onCancel={() => setOpen(false)}
        onConfirm={() => void confirm()}
      >
        <SelectField
          label="Lý do hủy"
          placeholder="Chọn lý do"
          required
          options={reasons}
          value={choice}
          onChange={(e) => setChoice(e.target.value)}
        />
        {choice === 'other' && (
          <TextAreaField
            required
            label="Lý do khác"
            rows={3}
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        )}
        {error && <Alert tone="danger">{error}</Alert>}
      </ConfirmDialog>
    </>
  );
}
