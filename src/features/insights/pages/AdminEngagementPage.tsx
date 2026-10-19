import { ManagementWorkspace, ManagementGuide } from '@/shared/ui/ManagementWorkspace';
import { useCallback, useState } from 'react';
import { ResourceView } from '@/features/community/components/CommunityUi';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, PageHeader, Panel, FormDialog, SelectField, TextField } from '@/shared/ui';
import { insightsApi } from '../api/insightsApi';
import { EngagementPolicyPanel } from '../components/EngagementPolicyPanel';
import type {
  EngagementPolicy,
  InsightsScope,
  SignalDefinition,
  SignalDefinitionInput,
} from '../model/contracts';
import { insightsErrorMessage } from '../model/insightsModel';
import { adminInsightsPaths } from '../insightsPaths';

const ADMIN: InsightsScope = { type: 'admin' };
const describe = (error: unknown) => insightsErrorMessage(error);

/** `/admin/insights/engagement`: SA manages the signal catalog and the platform default scoring policy. */
export function AdminEngagementPage() {
  const loader = useCallback(async (signal: AbortSignal) => {
    const [policy, signals] = await Promise.all([
      insightsApi.policy(ADMIN, signal),
      insightsApi.signals(ADMIN, signal),
    ]);
    return { policy, signals };
  }, []);
  const config = useAsyncResource(loader);
  const [saved, setSaved] = useState<EngagementPolicy | null>(null);
  return (
    <ManagementWorkspace
      category="Chính sách báo cáo"
      icon="compass"
      header={
        <>
          <PageHeader
            title="Cấu hình điểm hoạt động"
            description="Năm tiêu chí hoạt động và chính sách mặc định. Tình trạng gia hạn được theo dõi riêng."
            breadcrumbs={[
              { label: 'Thống kê nền tảng', to: adminInsightsPaths.home },
              { label: 'Cấu hình điểm hoạt động' },
            ]}
          />
        </>
      }
      aside={
        <>
          <ManagementGuide title="Điểm hoạt động">
            Đối chiếu các tiêu chí trước khi lưu chính sách mặc định. Tình trạng gia hạn được theo
            dõi riêng với điểm hoạt động.
          </ManagementGuide>
        </>
      }
    >
      <ResourceView resource={config} describe={describe}>
        {(data) => (
          <>
            <SignalCatalog
              signals={data.signals}
              onChanged={() => {
                setSaved(null);
                config.reload();
              }}
            />
            <EngagementPolicyPanel
              key={`${data.policy.version}:${data.signals.map((s) => s.code + s.version).join()}`}
              scope={ADMIN}
              policy={saved ?? data.policy}
              signals={data.signals}
              onSaved={setSaved}
            />
          </>
        )}
      </ResourceView>
    </ManagementWorkspace>
  );
}

function SignalCatalog({
  signals,
  onChanged,
}: {
  signals: SignalDefinition[];
  onChanged: () => void;
}) {
  const [editing, setEditing] = useState<SignalDefinition | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const save = useSubmitAction((signal, value: SignalDefinition) => {
    const input: SignalDefinitionInput = {
      expectedVersion: value.version,
      name: value.name,
      description: value.description,
      sourceService: value.sourceService,
      direction: value.direction,
      status: value.status,
      displayOrder: value.displayOrder,
    };
    return insightsApi.saveSignal(value.code, input, signal);
  });
  async function submit() {
    if (!editing) return;
    setNotice(null);
    const outcome = await save.run(editing);
    if (outcome.status === 'success') {
      setEditing(null);
      setNotice({ tone: 'success', text: 'Đã lưu tiêu chí.' });
      onChanged();
    } else if (outcome.status === 'error')
      setNotice({ tone: 'danger', text: insightsErrorMessage(outcome.error) });
  }
  const set = (change: Partial<SignalDefinition>) =>
    setEditing((current) => (current ? { ...current, ...change } : current));
  return (
    <Panel
      title="Tiêu chí được hỗ trợ"
      description="Số liệu được đo tại dịch vụ thực thi. Sửa tên hoặc trạng thái không tạo thêm cách đo mới."
    >
      <div className="flex flex-col gap-4">
        <ul className="divide-y divide-border">
          {signals.map((signal) => (
            <li
              key={signal.code}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-fg">{signal.name}</p>
                <p className="text-caption text-fg-secondary">
                  {signal.description}
                  {signal.status === 'INACTIVE' ? ' · Ngừng áp dụng' : ''}
                </p>
              </div>
              <Button variant="outline" onClick={() => setEditing(signal)}>
                Sửa
              </Button>
            </li>
          ))}
        </ul>
        {editing ? (
          <FormDialog
            open
            title="Chỉnh sửa tiêu chí hoạt động"
            busy={save.pending}
            onClose={() => setEditing(null)}
          >
            <div className="management-form-fields">
              <TextField
                label="Tên hiển thị"
                value={editing.name}
                onChange={(event) => set({ name: event.target.value })}
              />
              <TextField
                label="Mô tả"
                value={editing.description ?? ''}
                onChange={(event) => set({ description: event.target.value || null })}
              />
              <SelectField
                label="Trạng thái"
                value={editing.status}
                options={[
                  { value: 'ACTIVE', label: 'Đang dùng' },
                  { value: 'INACTIVE', label: 'Ngừng áp dụng' },
                ]}
                onChange={(event) =>
                  set({ status: event.target.value as SignalDefinition['status'] })
                }
              />
              <TextField
                label="Thứ tự hiển thị"
                type="number"
                value={String(editing.displayOrder)}
                onChange={(event) => set({ displayOrder: Number(event.target.value) })}
              />
              <div className="flex items-end gap-3">
                <Button loading={save.pending} onClick={() => void submit()}>
                  Lưu tiêu chí
                </Button>
                <Button variant="ghost" onClick={() => setEditing(null)}>
                  Hủy
                </Button>
              </div>
            </div>
          </FormDialog>
        ) : null}
        {notice ? <Alert tone={notice.tone}>{notice.text}</Alert> : null}
      </div>
    </Panel>
  );
}
