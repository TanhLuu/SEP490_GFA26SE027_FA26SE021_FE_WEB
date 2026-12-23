import { normalizeError } from '@/core/errors';
import { useId, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';

import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Button, Panel, SelectField, TextAreaField, TextField } from '@/shared/ui';
import { votingApi } from '../api/votingApi';
import { communityAdminPaths } from '../communityPaths';
import { MutationError } from './CommunityUi';
import { EditorLayout } from './EditorLayout';

import { communityErrorMessage } from '../model/communityErrors';
import {
  DECISION_RULES,
  RESULT_VISIBILITIES,
  type DecisionRule,
  type ResultVisibility,
  type VotingDto,
  type VotingWriteRequest,
} from '../model/contracts';

import { DECISION_RULE_LABELS, RESULT_VISIBILITY_LABELS } from '../model/labels';

import {
  type VotingDraft,
  optionKey,
  votingDraftFrom,
  validateVoting,
  votingRequest,
} from '../model/votingDraft';
import { VOTING_ERRORS } from '../model/votingLabels';

export function VotingForm({ tenantId, session }: { tenantId: string; session: VotingDto | null }) {
  const navigate = useNavigate();
  const formId = useId();
  const [draft, setDraft] = useState<VotingDraft>(() => votingDraftFrom(session));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const save = useSubmitAction((signal, request: VotingWriteRequest) =>
    session
      ? votingApi.update(tenantId, session.votingSessionId, request, signal)
      : votingApi.create(tenantId, request, signal),
  );
  const set = <K extends keyof VotingDraft>(key: K, value: VotingDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validateVoting(draft);
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length > 0) return;
    const outcome = await save.run(votingRequest(draft));
    if (outcome.status === 'success')
      void navigate(communityAdminPaths.votingSession(outcome.value.votingSessionId));
    else if (outcome.status === 'error') {
      const message = communityErrorMessage(outcome.error, VOTING_ERRORS);
      setFailure(message);
      const field = normalizeError(outcome.error).field;
      if (field)
        setErrors((current) => ({
          ...current,
          [field === 'minimumTurnoutPercent'
            ? 'minimumTurnout'
            : field === 'thresholdPercent'
              ? 'threshold'
              : field]: message,
        }));
    }
  }

  return (
    <form
      id={formId}
      noValidate
      onSubmit={(event) => void submit(event)}
      className="flex flex-col gap-5"
    >
      <EditorLayout
        actions={
          <>
            <Button
              variant="outline"
              disabled={save.pending}
              onClick={() =>
                void navigate(
                  session
                    ? communityAdminPaths.votingSession(session.votingSessionId)
                    : communityAdminPaths.voting,
                )
              }
            >
              Hủy
            </Button>
            <Button type="submit" form={formId} loading={save.pending}>
              Lưu bản nháp
            </Button>
          </>
        }
        notes={failure ? <MutationError message={failure} /> : null}
        main={
          <>
            <Panel title="Thông tin phiên">
              <TextField
                label="Tiêu đề"
                required
                maxLength={250}
                value={draft.title}
                error={errors.title}
                onChange={(event) => set('title', event.target.value)}
              />
              <TextAreaField
                label="Mô tả"
                rows={3}
                maxLength={10000}
                error={errors.description}
                value={draft.description}
                onChange={(event) => set('description', event.target.value)}
              />
            </Panel>
            <Panel
              title={`Phương án (${draft.options.length})`}
              actions={
                <Button
                  variant="outline"
                  disabled={draft.options.length >= 100}
                  onClick={() =>
                    set('options', [...draft.options, { key: optionKey(), optionText: '' }])
                  }
                >
                  Thêm phương án
                </Button>
              }
            >
              {draft.options.map((option, index) => (
                <div key={option.key} className="flex items-end gap-2">
                  <div className="flex-1">
                    <TextField
                      label={`Phương án ${index + 1}`}
                      maxLength={500}
                      value={option.optionText}
                      onChange={(event) =>
                        set(
                          'options',
                          draft.options.map((other) =>
                            other.key === option.key
                              ? { ...other, optionText: event.target.value }
                              : other,
                          ),
                        )
                      }
                    />
                  </div>
                  <Button
                    variant="ghost"
                    aria-label={`Xóa phương án ${index + 1}`}
                    onClick={() =>
                      set(
                        'options',
                        draft.options.filter((other) => other.key !== option.key),
                      )
                    }
                  >
                    ×
                  </Button>
                </div>
              ))}
              {errors.options ? <p className="text-caption text-danger">{errors.options}</p> : null}
              {draft.options.length < 2 ? (
                <p className="text-caption text-fg-secondary">
                  Cần tối thiểu hai phương án để mở phiên.
                </p>
              ) : null}
            </Panel>
          </>
        }
        side={
          <>
            <Panel title="Thời gian">
              <div className="flex flex-col gap-4">
                <TextField
                  label="Mở lúc"
                  type="datetime-local"
                  required
                  value={draft.opensAt}
                  error={errors.opensAt}
                  onChange={(event) => set('opensAt', event.target.value)}
                />
                <TextField
                  label="Đóng lúc"
                  type="datetime-local"
                  required
                  value={draft.closesAt}
                  error={errors.closesAt}
                  onChange={(event) => set('closesAt', event.target.value)}
                />
              </div>
            </Panel>
            <Panel title="Kết quả và quy tắc">
              <TextField
                label="Tỷ lệ tham gia tối thiểu (%)"
                required
                inputMode="decimal"
                value={draft.minimumTurnout}
                error={errors.minimumTurnout}
                hint="Mặc định 50%. Số phiếu tối thiểu được làm tròn lên trên danh sách đủ điều kiện; chỉ sửa khi còn nháp."
                onChange={(event) => set('minimumTurnout', event.target.value)}
              />
              <SelectField
                label="Hiển thị kết quả"
                value={draft.resultVisibility}
                hint={
                  draft.resultVisibility === 'PUBLISHED_AFTER_CLOSE'
                    ? 'Khi phiên đóng, hội viên có tên trong danh sách biểu quyết đã chốt lúc phiên bắt đầu sẽ xem được kết quả.'
                    : undefined
                }
                options={RESULT_VISIBILITIES.map((value) => ({
                  value,
                  label: RESULT_VISIBILITY_LABELS[value],
                }))}
                onChange={(event) =>
                  set('resultVisibility', event.target.value as ResultVisibility)
                }
              />
              <SelectField
                label="Quy tắc quyết định"
                value={draft.decisionRule}
                options={DECISION_RULES.map((value) => ({
                  value,
                  label: DECISION_RULE_LABELS[value],
                }))}
                onChange={(event) => set('decisionRule', event.target.value as DecisionRule)}
              />
              {draft.decisionRule === 'SUPERMAJORITY_PERCENT' ? (
                <TextField
                  label="Ngưỡng thông qua (%)"
                  required
                  inputMode="decimal"
                  value={draft.threshold}
                  error={errors.threshold}
                  hint="Phương án đạt từ ngưỡng này trên tổng số phiếu đã bỏ được xem là thông qua."
                  onChange={(event) => set('threshold', event.target.value)}
                />
              ) : null}
            </Panel>
          </>
        }
      />
    </form>
  );
}
