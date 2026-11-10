import { useState } from 'react';
import { useSearchParams } from 'react-router';

import { useResource } from '@/shared/hooks/useResource';
import { text, type Row } from '@/shared/types/records';
import {
  Alert,
  Button,
  CheckboxField,
  EmptyBlock,
  FormDialog,
  SelectField,
  TextField,
} from '@/shared/ui';
import { ResourceFeedback, PageControls } from '@/shared/ui/RecordView';

import { adminCompanyApi } from '../api/companyApi';
import { verificationCounts } from '../model/useVerificationCases';

import {
  formatDate,
  list,
  kindLabels,
  statusLabels,
  verificationFailureMessage,
} from '../model/verification';
import { CaseBadges, CaseSubject } from './VerificationCaseParts';
import { awaitsDecision } from '../model/verificationCase';
import { VerificationCaseReview } from './VerificationAdmin';

/** Platform queue of verification cases (those waiting for a decision by default). */
export function VerificationQueue() {
  const [params, setParams] = useSearchParams();
  const [kind, setKind] = useState('');
  // Default: only what waits for a platform decision; drafts still being prepared stay out of the way.
  const [status, setStatus] = useState('REVIEW');
  const [overdue, setOverdue] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const selected = params.get('case');
  const query = {
    kind: kind || undefined,
    status: status && status !== 'REVIEW' ? status : undefined,
    review: status === 'REVIEW' ? 'true' : undefined,
    overdue: overdue ? 'true' : undefined,
    search: search.trim() || undefined,
    page,
    pageSize: 20,
  };
  const resource = useResource<Row>((signal) => adminCompanyApi.cases(query, signal), [query]);
  const items = list(resource.data?.items);
  const counts = verificationCounts(items);
  const pending = counts.submitted + counts.underReview;
  const [notice, setNotice] = useState('');
  const open = (caseId: string | null) =>
    setParams(caseId ? { tab: 'verification', case: caseId } : { tab: 'verification' });
  return (
    <div className="sa-filter-results space-y-5">
      {notice ? <Alert tone="success">{notice}</Alert> : null}
      <div className="sa-filter-section grid gap-4 rounded-xl border border-border bg-surface p-4 md:grid-cols-4">
        <SelectField
          label="Loại hồ sơ"
          value={kind}
          onChange={(event) => {
            setKind(event.target.value);
            setPage(1);
          }}
          options={[
            { value: '', label: 'Tất cả' },
            ...Object.entries(kindLabels).map(([value, label]) => ({ value, label })),
          ]}
        />
        <SelectField
          label="Trạng thái"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
          options={[
            { value: 'REVIEW', label: 'Cần bạn duyệt' },
            { value: '', label: 'Tất cả đang mở' },
            ...Object.entries(statusLabels).map(([value, label]) => ({ value, label })),
          ]}
        />
        <TextField
          label="Tìm doanh nghiệp"
          placeholder="Tên hoặc mã số thuế đầy đủ"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
        <div className="flex items-end pb-2">
          <CheckboxField
            label="Chỉ hồ sơ quá hạn"
            checked={overdue}
            onChange={(value) => {
              setOverdue(value);
              setPage(1);
            }}
          />
        </div>
      </div>
      <ResourceFeedback {...resource} message={verificationFailureMessage(resource.error?.code)} />
      {resource.data && !resource.loading && !resource.error ? (
        <p className="text-caption text-fg-secondary" role="status">
          <span className="rounded-full bg-subtle px-2 py-0.5 font-semibold">{pending}</span> hồ sơ
          chờ duyệt trong {items.length} hồ sơ trên trang này.
        </p>
      ) : null}
      {items.length === 0 && !resource.loading ? (
        <EmptyBlock
          title={status === 'REVIEW' ? 'Không có hồ sơ nào chờ duyệt' : 'Không có hồ sơ phù hợp'}
          description={
            status === 'REVIEW'
              ? 'Khi doanh nghiệp gửi yêu cầu thay đổi thông tin hoặc nộp hồ sơ xác minh lại, hồ sơ sẽ xuất hiện ở đây.'
              : 'Hồ sơ mới sẽ xuất hiện khi doanh nghiệp gửi yêu cầu hoặc khi bạn yêu cầu xác minh lại.'
          }
        />
      ) : (
        <div className="sa-results-section overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-left text-body">
            <thead className="bg-page text-caption text-fg-secondary">
              <tr>
                <th className="px-4 py-3 font-medium">Doanh nghiệp</th>
                <th className="px-4 py-3 font-medium">Nội dung cần duyệt</th>
                <th className="px-4 py-3 font-medium">Trạng thái</th>
                <th className="px-4 py-3 font-medium">Gửi lúc</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((item) => (
                <tr key={text(item, 'caseId')}>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{text(item, 'companyDisplayName')}</p>
                    <p className="text-caption text-fg-secondary">
                      {text(item, 'companyLegalName')}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <CaseSubject item={item} />
                  </td>
                  <td className="px-4 py-3">
                    <CaseBadges item={item} overdue={item.overdue === true} />
                  </td>
                  <td className="px-4 py-3">{formatDate(item.submittedAt ?? item.updatedAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      variant={awaitsDecision(item) ? 'primary' : 'outline'}
                      onClick={() => open(text(item, 'caseId'))}
                    >
                      {awaitsDecision(item) ? 'Xem & duyệt' : 'Xem'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <PageControls
        page={page}
        pageSize={20}
        total={Number(resource.data?.total ?? 0)}
        onPage={setPage}
      />
      {selected ? (
        <FormDialog open title="Xem xét hồ sơ xác minh" size="xl" onClose={() => open(null)}>
          <VerificationCaseReview
            key={selected}
            caseId={selected}
            onChanged={resource.reload}
            onDecided={(message) => {
              setNotice(message);
              open(null);
            }}
          />
        </FormDialog>
      ) : null}
    </div>
  );
}
