import { registrationStatusLabels, registrationDate } from '../model/registrationPresentation';
import { useState } from 'react';

import { Link } from 'react-router';

import { useResource } from '@/shared/hooks/useResource';
import { rows, text, type Row } from '@/shared/types/records';
import { Button, EmptyBlock, Icon, StatusBadge, type StatusTone } from '@/shared/ui';
import { ResourceFeedback, PageControls } from '@/shared/ui/RecordView';

import { registrationApi } from '../api/companyApi';

const queueStatusTones: Record<string, StatusTone> = {
  NEED_MORE_INFO: 'warning',
  SUBMITTED: 'info',
  UNDER_REVIEW: 'info',
};

export function RegistrationQueuePage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const resource = useResource<Row>(
    (signal) => registrationApi.queue({ page, pageSize: 20, status: status || null }, signal),
    [page, status],
  );

  const items = resource.data ? rows(resource.data.items) : [];
  const total = Number(resource.data?.total ?? 0);

  return (
    <div className="sa-filter-results space-y-5">
      {/* Filter Toolbar */}
      <div className="sa-filter-section flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <label className="text-sm font-medium text-fg flex items-center gap-2">
            <span>Trạng thái hồ sơ:</span>
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-800 hover:border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/10 shadow-xs"
            >
              <option value="">Tất cả hồ sơ chờ xử lý</option>
              {['SUBMITTED', 'UNDER_REVIEW', 'NEED_MORE_INFO'].map((s) => (
                <option key={s} value={s}>
                  {registrationStatusLabels[s]}
                </option>
              ))}
            </select>
          </label>

          {status ? (
            <Button
              variant="ghost"
              className="text-xs"
              onClick={() => {
                setStatus('');
                setPage(1);
              }}
            >
              Xóa bộ lọc
            </Button>
          ) : null}
        </div>

        <div className="text-xs text-fg-muted font-medium">
          Tìm thấy <span className="font-bold text-fg">{total}</span> hồ sơ
        </div>
      </div>

      <ResourceFeedback {...resource} />

      {resource.data ? (
        <div className="sa-results-section rounded-xl border border-border bg-surface shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <h2 className="text-title font-semibold text-fg">Hồ sơ đăng ký chờ xử lý</h2>
          </div>

          {items.length === 0 ? (
            <div className="p-8">
              <EmptyBlock
                icon="document"
                title="Không có hồ sơ chờ xử lý"
                description="Không có hồ sơ đã gửi, đang xét duyệt hoặc cần bổ sung theo bộ lọc hiện tại. Doanh nghiệp đã duyệt được quản lý ở tab riêng."
              />
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[calc(100dvh-20rem)] overflow-y-auto relative rounded-b-xl">
              <table className="w-full text-left text-sm min-w-[700px]">
                <thead className="sticky top-0 z-10 bg-subtle/95 backdrop-blur-xs text-fg-muted font-semibold text-xs uppercase tracking-wider border-b border-border shadow-xs">
                  <tr>
                    <th className="px-5 py-3.5 min-w-[240px]">Doanh nghiệp</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">Mã số thuế</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">Trạng thái</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">Ngày gửi</th>
                    <th className="px-5 py-3.5 text-right whitespace-nowrap">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {items.map((r) => {
                    const rName =
                      text(r, 'displayName') || text(r, 'legalName') || 'Hồ sơ doanh nghiệp';
                    const rTax = text(r, 'taxId');
                    const rStatus = text(r, 'status');
                    const rId = text(r, 'registrationId');

                    return (
                      <tr key={rId} className="hover:bg-subtle/50 transition-colors">
                        <td className="px-5 py-4 min-w-[240px]">
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold text-sm">
                              {rName.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0 flex-1">
                              <Link
                                to={`/admin/companies/registrations/${encodeURIComponent(rId)}`}
                                title={rName}
                                className="font-semibold text-fg hover:text-primary transition-colors text-left break-words line-clamp-2 block w-full"
                              >
                                {rName}
                              </Link>
                              {text(r, 'legalName') &&
                              text(r, 'displayName') !== text(r, 'legalName') ? (
                                <p
                                  title={text(r, 'legalName')}
                                  className="text-xs text-fg-muted text-left break-words line-clamp-1 mt-0.5"
                                >
                                  {text(r, 'legalName')}
                                </p>
                              ) : null}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap">
                          <span className="font-mono text-xs px-2 py-1 rounded bg-subtle border border-border text-fg font-medium">
                            {rTax || '—'}
                          </span>
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap">
                          <StatusBadge
                            label={registrationStatusLabels[rStatus] ?? 'Chưa xác định'}
                            tone={queueStatusTones[rStatus] ?? 'neutral'}
                          />
                        </td>
                        <td className="px-4 py-4 text-xs text-fg-secondary whitespace-nowrap">
                          {registrationDate(r.submittedAt)}
                        </td>
                        <td className="px-5 py-4 text-right whitespace-nowrap">
                          <Link
                            to={`/admin/companies/registrations/${encodeURIComponent(rId)}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold text-primary hover:bg-primary/10 transition-colors whitespace-nowrap"
                            aria-label={`Xem xét hồ sơ ${rName}`}
                          >
                            <span>Xem xét hồ sơ</span>
                            <Icon name="arrowRight" className="h-3.5 w-3.5 shrink-0" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="p-4 border-t border-border">
            <PageControls
              page={page}
              total={total}
              onPage={(value) => {
                setPage(value);
              }}
              disabled={resource.loading || resource.busy}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
