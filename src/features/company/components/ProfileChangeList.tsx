import { useResource } from '@/shared/hooks/useResource';
import { text, type Row } from '@/shared/types/records';
import { ResourceFeedback } from '@/shared/ui/RecordView';

import { adminCompanyApi } from '../api/companyApi';
import {
  formatDate,
  formatDay,
  historyFieldLabels,
  publicSettingsChange,
  list,
} from '../model/verification';

/** Applied profile changes of a company, as the Super Admin reads them. */
export function ProfileChangeList({ companyId }: { companyId: string }) {
  const resource = useResource<Row[]>(
    (signal) => adminCompanyApi.profileChanges(companyId, signal),
    [companyId],
  );
  const items = list(resource.data);
  const show = (field: string, value: string) =>
    field === 'FOUNDED_DATE' && value ? formatDay(value) : value || '—';
  return (
    <>
      <ResourceFeedback {...resource} />
      {items.length === 0 && !resource.loading ? (
        <p className="text-body text-fg-secondary">Chưa có thay đổi nào được ghi nhận.</p>
      ) : (
        <ul className="divide-y divide-border">
          {items.map((change) => (
            <li key={text(change, 'changeId')} className="py-3 text-body break-words">
              <p className="font-medium">
                {historyFieldLabels[text(change, 'field')] ?? text(change, 'field')}
                <span className="text-caption font-normal text-fg-secondary">
                  {' '}
                  · {formatDate(change.changedAt)} ·{' '}
                  {text(change, 'source') === 'CASE_APPROVED'
                    ? 'Đã được nền tảng duyệt'
                    : 'Doanh nghiệp tự cập nhật'}
                </span>
              </p>
              {text(change, 'field') === 'DESCRIPTION' ? (
                <p className="text-caption text-fg-secondary">
                  Nội dung giới thiệu đã được cập nhật.
                </p>
              ) : text(change, 'field') === 'PUBLIC_SETTINGS' ? (
                <p className="text-caption text-fg-secondary">
                  {publicSettingsChange(text(change, 'oldValue'), text(change, 'newValue'))}
                </p>
              ) : (
                <p className="text-caption text-fg-secondary">
                  {show(text(change, 'field'), text(change, 'oldValue'))} →{' '}
                  {show(text(change, 'field'), text(change, 'newValue'))}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
