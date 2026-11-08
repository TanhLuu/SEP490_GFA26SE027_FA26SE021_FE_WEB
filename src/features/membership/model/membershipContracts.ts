import { row, text, type Row } from '@/shared/types/records';
function applicationComplete(view: Row): boolean {
  return (
    row(view.approvedBusinessRegistration ?? {}).status === 'APPROVED' &&
    row(view.company ?? {}).status === 'ACTIVE'
  );
}
export function canSubmitApplication(view: Row): boolean {
  return text(row(view.application), 'status') === 'DRAFT' && applicationComplete(view);
}
