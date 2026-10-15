import { useState } from 'react';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, CheckboxField, Panel, TextField } from '@/shared/ui';
import { insightsApi } from '../api/insightsApi';
import type {
  EngagementPolicy,
  EngagementPolicyInput,
  InsightsScope,
  SignalDefinition,
} from '../model/contracts';
import { insightsErrorMessage } from '../model/insightsModel';

type Draft = Record<string, string>;
type Flags = { autoAnalysisEnabled: boolean; notifyOnHighRisk: boolean };
type Rows = Record<string, { included: boolean; weight: string; cap: string }>;

const FIELDS: { key: keyof EngagementPolicyInput & string; label: string; hint: string }[] = [
  {
    key: 'lowThreshold',
    label: 'Ngưỡng hoạt động cao',
    hint: 'Điểm từ mức này trở lên được xếp hoạt động cao.',
  },
  {
    key: 'mediumThreshold',
    label: 'Ngưỡng hoạt động trung bình',
    hint: 'Điểm từ mức này đến dưới ngưỡng Cao là trung bình; thấp hơn là hoạt động thấp.',
  },
  {
    key: 'expiringWithinDays',
    label: 'Cảnh báo gói sắp hết hạn (ngày)',
    hint: 'Chỉ dùng để nhắc gia hạn, không trừ điểm hoạt động.',
  },
  {
    key: 'analysisIntervalHours',
    label: 'Chu kỳ tự động phân tích (giờ)',
    hint: 'Mỗi hội viên được tính lại sau khoảng thời gian này.',
  },
];

function draftOf(policy: EngagementPolicy): Draft {
  return Object.fromEntries(
    FIELDS.map(({ key }) => [key, String(policy[key as keyof EngagementPolicy])]),
  );
}
function rowsOf(policy: EngagementPolicy, signals: SignalDefinition[]): Rows {
  return Object.fromEntries(
    signals.map((signal) => {
      const weight = policy.weights.find((x) => x.code === signal.code);
      return [
        signal.code,
        { included: !!weight, weight: String(weight?.weight ?? 0), cap: String(weight?.cap ?? 1) },
      ];
    }),
  );
}

/**
 * Engagement scoring policy editor. Tenant scope edits the association's override (or starts one from
 * the platform default it inherits); admin scope edits the platform default. Every value is data.
 */
export function EngagementPolicyPanel({
  scope,
  policy,
  signals,
  onSaved,
}: {
  scope: InsightsScope;
  policy: EngagementPolicy;
  signals: SignalDefinition[];
  onSaved: (policy: EngagementPolicy) => void;
}) {
  const [draft, setDraft] = useState<Draft>(() => draftOf(policy));
  const [flags, setFlags] = useState<Flags>({
    autoAnalysisEnabled: policy.autoAnalysisEnabled,
    notifyOnHighRisk: policy.notifyOnHighRisk,
  });
  const [rows, setRows] = useState<Rows>(() => rowsOf(policy, signals));
  const [notice, setNotice] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const save = useSubmitAction((signal, input: EngagementPolicyInput) =>
    insightsApi.savePolicy(scope, input, signal),
  );
  const reset = useSubmitAction((signal, version: number) =>
    scope.type === 'tenant'
      ? insightsApi.resetPolicy(scope.tenantId, version, signal)
      : Promise.reject(new Error('platform')),
  );
  const tenant = scope.type === 'tenant';

  async function submit() {
    setNotice(null);
    const selected = Object.entries(rows).filter(([, row]) => row.included);
    if (
      selected.some(
        ([, row]) =>
          !Number.isInteger(Number(row.cap)) || Number(row.cap) < 1 || Number(row.cap) > 1_000_000,
      )
    ) {
      setNotice({ tone: 'danger', text: 'Số lần tối đa phải là số nguyên từ 1 đến 1.000.000.' });
      return;
    }
    const number = (key: string) => Number(draft[key]);
    const input: EngagementPolicyInput = {
      // Saving an inherited default creates this association's own override.
      expectedVersion: tenant && policy.inherited ? null : policy.version,
      windowDays: 30,
      baseScore: 0,
      lowThreshold: number('lowThreshold'),
      mediumThreshold: number('mediumThreshold'),
      expiringWithinDays: number('expiringWithinDays'),
      analysisIntervalHours: number('analysisIntervalHours'),
      ...flags,
      weights: selected.map(([code, row]) => ({
        code,
        weight: Number(row.weight),
        cap: Number(row.cap),
      })),
    };
    const outcome = await save.run(input);
    if (outcome.status === 'success') {
      setNotice({ tone: 'success', text: 'Đã lưu chính sách đánh giá.' });
      onSaved(outcome.value);
    } else if (outcome.status === 'error')
      setNotice({ tone: 'danger', text: insightsErrorMessage(outcome.error) });
  }
  async function restore() {
    setNotice(null);
    const outcome = await reset.run(policy.version);
    if (outcome.status === 'success') {
      setDraft(draftOf(outcome.value));
      setFlags({
        autoAnalysisEnabled: outcome.value.autoAnalysisEnabled,
        notifyOnHighRisk: outcome.value.notifyOnHighRisk,
      });
      setRows(rowsOf(outcome.value, signals));
      setNotice({ tone: 'success', text: 'Đã chuyển về chính sách mặc định của nền tảng.' });
      onSaved(outcome.value);
    } else if (outcome.status === 'error')
      setNotice({ tone: 'danger', text: insightsErrorMessage(outcome.error) });
  }

  return (
    <Panel
      title={tenant ? 'Chính sách đánh giá của hiệp hội' : 'Chính sách đánh giá mặc định'}
      description={
        tenant
          ? policy.inherited
            ? 'Hiệp hội đang dùng chính sách mặc định của nền tảng. Lưu thay đổi để tạo chính sách riêng.'
            : 'Hiệp hội đang dùng chính sách riêng.'
          : 'Áp dụng cho mọi hiệp hội chưa có chính sách riêng.'
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-body text-fg-secondary">
          Kỳ đánh giá cố định 30 ngày, bắt đầu từ 0 điểm. Hệ thống quy đổi phần điểm đạt được về
          thang 100 theo các tiêu chí áp dụng; không trừ điểm do tình trạng gói.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {FIELDS.map((field) => (
            <TextField
              key={field.key}
              label={field.label}
              hint={field.hint}
              type="number"
              inputMode="decimal"
              value={draft[field.key] ?? ''}
              onChange={(event) =>
                setDraft((current) => ({ ...current, [field.key]: event.target.value }))
              }
            />
          ))}
        </div>
        <CheckboxField
          label="Tự động phân tích định kỳ"
          checked={flags.autoAnalysisEnabled}
          onChange={(checked) =>
            setFlags((current) => ({ ...current, autoAnalysisEnabled: checked }))
          }
        />
        <CheckboxField
          label="Thông báo khi hội viên chuyển sang mức hoạt động thấp"
          checked={flags.notifyOnHighRisk}
          onChange={(checked) => setFlags((current) => ({ ...current, notifyOnHighRisk: checked }))}
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[36rem] text-left text-body">
            <thead className="text-caption text-fg-secondary">
              <tr>
                <th className="py-2 pr-3 font-medium">Tiêu chí</th>
                <th className="py-2 pr-3 font-medium">Điểm mỗi lần</th>
                <th className="py-2 font-medium">Tính tối đa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {signals.map((signal) => {
                const row = rows[signal.code] ?? { included: false, weight: '0', cap: '1' };
                const update = (change: Partial<typeof row>) =>
                  setRows((current) => ({ ...current, [signal.code]: { ...row, ...change } }));
                return (
                  <tr key={signal.code}>
                    <td className="py-2 pr-3">
                      <CheckboxField
                        label={signal.name}
                        description={
                          signal.status === 'INACTIVE'
                            ? 'Đang tạm ngưng trên nền tảng'
                            : (signal.description ?? undefined)
                        }
                        checked={row.included}
                        onChange={(checked) => update({ included: checked })}
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <TextField
                        label={`Điểm mỗi lần – ${signal.name}`}
                        type="number"
                        inputMode="decimal"
                        min={0}
                        max={100}
                        step={0.01}
                        disabled={!row.included}
                        value={row.weight}
                        onChange={(event) => update({ weight: event.target.value })}
                      />
                    </td>
                    <td className="py-2">
                      <TextField
                        label={`Tính tối đa – ${signal.name}`}
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={1_000_000}
                        step={1}
                        disabled={!row.included}
                        value={row.cap}
                        onChange={(event) => update({ cap: event.target.value })}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button loading={save.pending} onClick={() => void submit()}>
            Lưu chính sách
          </Button>
          {tenant && !policy.inherited ? (
            <Button variant="outline" loading={reset.pending} onClick={() => void restore()}>
              Dùng lại mặc định của nền tảng
            </Button>
          ) : null}
        </div>
        {notice ? <Alert tone={notice.tone}>{notice.text}</Alert> : null}
      </div>
    </Panel>
  );
}
