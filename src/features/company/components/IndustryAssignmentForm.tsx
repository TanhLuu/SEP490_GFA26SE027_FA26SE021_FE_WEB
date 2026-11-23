import { useState } from 'react';
import { Alert, Button } from '@/shared/ui';
import { type Row } from '@/shared/types/records';
import { IndustryPicker } from './IndustryPicker';

export function IndustryAssignmentForm({
  busy,
  onSave,
}: {
  busy: boolean;
  onSave: (body: Row) => Promise<void>;
}) {
  const [industry, setIndustry] = useState<{ industryId: string; name: string } | undefined>(
    () => undefined,
  );
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (industry) void onSave({ industryId: industry.industryId });
      }}
    >
      <IndustryPicker value={industry} onChange={setIndustry} disabled={busy} />
      {!industry ? <Alert>Chọn ngành nghề trong danh mục trước khi lưu.</Alert> : null}
      <Button type="submit" disabled={busy || !industry}>
        Lưu ngành nghề
      </Button>
    </form>
  );
}
