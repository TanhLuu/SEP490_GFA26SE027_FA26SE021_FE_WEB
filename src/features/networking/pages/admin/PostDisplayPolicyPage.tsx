import { useCallback, useState, type FormEvent } from 'react';
import { postPolicyApi, type PostDisplayPolicy } from '../../api/postPolicyApi';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { ResourceView } from '@/features/community/components/CommunityUi';
import { Alert, Button, PageHeader, Panel, TextField } from '@/shared/ui';
import { b2bErrorMessage } from '../../model/b2bModel';
export function PostDisplayPolicyPage() {
  const load = useCallback((signal: AbortSignal) => postPolicyApi.read(true, signal), []);
  const policy = useAsyncResource(load);
  const [saved, setSaved] = useState(false);
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <PageHeader
        title="Thời hạn bài đăng B2B"
        description="Thời hạn mặc định khi doanh nghiệp công bố bài. Người đăng vẫn có thể chọn ngày kết thúc riêng."
      />
      {saved ? <Alert tone="success">Đã lưu thời hạn mặc định.</Alert> : null}
      <ResourceView resource={policy} describe={b2bErrorMessage}>
        {(data) => (
          <PolicyForm
            key={data.version}
            policy={data}
            onSaved={() => {
              setSaved(true);
              policy.reload();
            }}
          />
        )}
      </ResourceView>
    </div>
  );
}
function PolicyForm({ policy, onSaved }: { policy: PostDisplayPolicy; onSaved: () => void }) {
  const [days, setDays] = useState(String(policy.defaultLifetimeDays));
  const [error, setError] = useState<string | null>(null);
  const save = useSubmitAction((signal, value: number) =>
    postPolicyApi.save(value, policy.version, signal),
  );
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const value = Number(days);
    if (!Number.isInteger(value) || value < 1 || value > 365) {
      setError('Nhập số ngày từ 1 đến 365.');
      return;
    }
    const result = await save.run(value);
    if (result.status === 'success') {
      onSaved();
    } else if (result.status === 'error') setError(b2bErrorMessage(result.error));
  }
  return (
    <Panel>
      <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-5">
        <TextField
          label="Số ngày hiển thị mặc định"
          type="number"
          min={1}
          max={365}
          step={1}
          value={days}
          disabled={save.pending}
          onChange={(event) => setDays(event.target.value)}
          hint="Tính từ lúc công bố hoặc khi chủ bài chủ động gia hạn theo mặc định. Thay đổi này không sửa thời hạn của bài đang tồn tại."
        />
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <Button type="submit" disabled={save.pending}>
          {save.pending ? 'Đang lưu…' : 'Lưu cấu hình'}
        </Button>
      </form>
    </Panel>
  );
}
