import { Alert, Icon } from '@/shared/ui';
import type { RegistrationDocumentChecklist } from '../model/documentTypes';
export function DocumentChecklistNotice({
  checklist,
}: {
  checklist?: RegistrationDocumentChecklist;
}) {
  if (!checklist)
    return (
      <Alert tone="warning">Chưa kiểm tra được giấy tờ bắt buộc. Vui lòng tải lại hồ sơ.</Alert>
    );
  const missing = new Set(checklist.missingTypes.map((x) => x.code));
  const required = checklist.types.filter((x) => x.isRequired);
  if (required.length === 0 && checklist.isComplete)
    return (
      <Alert tone="info">
        Hiện không có loại giấy tờ bắt buộc. Bạn có thể tiếp tục và nộp hồ sơ.
      </Alert>
    );
  return (
    <div
      className="space-y-3 rounded-xl border border-border bg-page p-4"
      aria-label="Giấy tờ bắt buộc"
    >
      <h3 className="font-semibold">
        Giấy tờ bắt buộc · Đã tải {required.length - missing.size}/{required.length}
      </h3>
      <ul className="space-y-2">
        {required.map((type) => (
          <li key={type.code} className="flex items-start gap-2 text-body">
            <Icon
              name={missing.has(type.code) ? 'clock' : 'check'}
              className={`mt-1 h-4 w-4 shrink-0 ${missing.has(type.code) ? 'text-fg-muted' : 'text-success'}`}
            />
            <span className="min-w-0 flex-1 break-words">{type.name}</span>
            <span className="shrink-0 text-caption text-fg-secondary">
              {missing.has(type.code) ? 'Chưa tải' : 'Đã tải'}
            </span>
          </li>
        ))}
      </ul>
      {!checklist.isComplete ? (
        <p role="status" className="text-caption text-fg-secondary">
          Cần tải đủ từng loại giấy tờ bắt buộc mới có thể tiếp tục.
        </p>
      ) : null}
    </div>
  );
}
