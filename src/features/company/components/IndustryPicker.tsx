import { useState } from 'react';
import { useResource } from '@/shared/hooks/useResource';
import { rows, text, type Row } from '@/shared/types/records';
import { Button } from '@/shared/ui';
import { ResourceFeedback } from '@/shared/ui/RecordView';
import { companyApi } from '../api/companyApi';

export function IndustryPicker({
  value,
  onChange,
  admin = false,
  excludeId,
  excludeIds = [],
  disabled = false,
}: {
  value?: { industryId: string; name: string };
  onChange: (industry: { industryId: string; name: string } | undefined) => void;
  admin?: boolean;
  excludeId?: string;
  excludeIds?: string[];
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const query = {
    search: search || null,
    page,
    pageSize: 20,
    ...(admin ? { status: 'ACTIVE' } : {}),
  };
  const resource = useResource<Row | Row[]>(
    open ? (signal) => companyApi.industries(admin, query, signal) : null,
    [admin, query],
  );
  const items = Array.isArray(resource.data)
    ? rows(resource.data)
    : rows(resource.data?.items ?? []);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {value ? (
          <span>{value.name}</span>
        ) : (
          <span className="text-fg-muted">Chưa chọn ngành nghề</span>
        )}
        <Button type="button" variant="outline" disabled={disabled} onClick={() => setOpen(true)}>
          {value ? 'Đổi ngành' : 'Chọn ngành nghề'}
        </Button>
        {value ? (
          <Button
            type="button"
            variant="ghost"
            disabled={disabled}
            onClick={() => onChange(undefined)}
          >
            Bỏ chọn
          </Button>
        ) : null}
      </div>
      {open ? (
        <div className="space-y-3 rounded-sm border border-border p-3">
          <label className="block space-y-2">
            Tìm theo tên hoặc mã ngành
            <input
              className="min-h-11 w-full rounded-sm border border-border bg-surface p-2"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <ResourceFeedback {...resource} />
          <ul className="my-4 space-y-2">
            {items
              .filter(
                (x) =>
                  x.industryId !== excludeId &&
                  !excludeIds.includes(text(x, 'industryId')) &&
                  x.status === 'ACTIVE',
              )
              .map((item) => (
                <li key={text(item, 'industryId')}>
                  <Button
                    disabled={!resource.writable}
                    type="button"
                    variant="outline"
                    onClick={() => {
                      onChange({ industryId: text(item, 'industryId'), name: text(item, 'name') });
                      setOpen(false);
                    }}
                  >
                    {text(item, 'name')} · {text(item, 'code')}
                  </Button>
                </li>
              ))}
          </ul>
          {!resource.loading && !items.length ? <p>Không có ngành nghề phù hợp.</p> : null}
          <div className="flex justify-between gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={page === 1 || resource.loading}
              onClick={() => setPage((p) => p - 1)}
            >
              Trang trước
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={items.length < 20 || resource.loading}
              onClick={() => setPage((p) => p + 1)}
            >
              Trang sau
            </Button>
          </div>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
            Đóng danh sách
          </Button>
        </div>
      ) : null}
    </div>
  );
}
