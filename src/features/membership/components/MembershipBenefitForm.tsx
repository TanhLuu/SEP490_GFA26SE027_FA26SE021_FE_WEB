import { useState, type ComponentProps } from 'react';
import { NamedRecordForm as RecordForm } from '@/features/directory/components/NamedRecordForm';
import { Alert } from '@/shared/ui';
import { row, rows } from '@/shared/types/records';
import type { BenefitDefinition } from '../model/benefitContracts';

type Selection = { included: boolean; limit: string };
export function MembershipBenefitForm({
  definitions,
  ...props
}: ComponentProps<typeof RecordForm> & { definitions: BenefitDefinition[] }) {
  const [choices, setChoices] = useState<Record<string, Selection>>(() =>
    Object.fromEntries(
      rows(props.initial?.benefitLimits ?? []).map((item) => [
        String(item.benefitCode),
        {
          included: item.included === true,
          limit: item.limitValue == null ? '' : String(item.limitValue),
        },
      ]),
    ),
  );
  const [error, setError] = useState<string>();
  function selection(definition: BenefitDefinition): Selection {
    return (
      choices[definition.code] ?? {
        included: definition.defaultWhenUnset === 'UNLIMITED',
        limit: '',
      }
    );
  }
  return (
    <div className="space-y-5">
      <fieldset className="space-y-3" disabled={props.busy}>
        <legend className="font-semibold">Quyền lợi và hạn mức của gói</legend>
        <p className="text-caption text-fg-muted">
          Để trống hạn mức để không giới hạn. Kỳ đã mua giữ cấu hình phiên bản cũ.
        </p>
        {definitions.length === 0 ? <Alert>Chưa có danh mục quyền lợi.</Alert> : null}
        {definitions.map((definition) => {
          const selected = selection(definition);
          // A benefit SA stopped offering keeps the package's current configuration unchanged.
          const offered = definition.status === 'ACTIVE';
          return (
            <div key={definition.code} className="rounded-md border border-border p-3 space-y-2">
              <label className="flex gap-3 items-center">
                <input
                  type="checkbox"
                  aria-label={'Bao gồm ' + definition.name}
                  checked={selected.included}
                  disabled={!offered}
                  onChange={(event) =>
                    setChoices((current) => ({
                      ...current,
                      [definition.code]: { ...selected, included: event.target.checked },
                    }))
                  }
                />
                <span>{definition.name}</span>
              </label>
              {definition.description ? (
                <p className="text-caption text-fg-muted">{definition.description}</p>
              ) : null}
              {definition.status !== 'ACTIVE' ? (
                <p className="text-caption text-warning">
                  Quyền lợi đã ngừng bán: gói giữ nguyên cấu hình hiện có, không thể thêm hoặc đổi
                  hạn mức.
                </p>
              ) : null}
              <label className="flex flex-wrap gap-3 items-center">
                <span>Hạn mức ({definition.unit})</span>
                <input
                  className="rounded-sm border border-border bg-surface p-2"
                  type="number"
                  min="0"
                  step="1"
                  aria-label={'Hạn mức ' + definition.name}
                  disabled={!offered || !selected.included}
                  value={selected.limit}
                  onChange={(event) =>
                    setChoices((current) => ({
                      ...current,
                      [definition.code]: { ...selected, limit: event.target.value },
                    }))
                  }
                />
              </label>
            </div>
          );
        })}
      </fieldset>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <RecordForm
        {...props}
        onSave={async (fields) => {
          const benefitLimits = definitions.map((definition) => {
            const selected = selection(definition);
            return {
              benefitCode: definition.code,
              included: selected.included,
              limitValue:
                !selected.included || selected.limit.trim() === '' ? null : Number(selected.limit),
            };
          });
          if (
            benefitLimits.some(
              (item) =>
                item.limitValue !== null &&
                (!Number.isSafeInteger(item.limitValue) || item.limitValue < 0),
            )
          ) {
            setError('Hạn mức phải là số nguyên không âm hợp lệ.');
            return;
          }
          setError(undefined);
          await props.onSave({ ...row(fields), benefitLimits });
        }}
      />
    </div>
  );
}
