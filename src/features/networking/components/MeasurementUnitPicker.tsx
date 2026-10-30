import { useCallback, useState } from 'react';
import { Alert, Button, FormDialog, Pagination, TextField } from '@/shared/ui';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { measurementUnitsApi } from '../api/measurementUnitsApi';
import { b2bErrorMessage } from '../model/b2bModel';
interface Props {
  id: string;
  name: string;
  disabled: boolean;
  error?: string;
  onChange: (id: string, name: string) => void;
}
export function MeasurementUnitPicker(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <p className="text-xs font-semibold text-fg-secondary">Đơn vị tính</p>
      <Button
        type="button"
        variant="outline"
        disabled={props.disabled}
        aria-label={`Đơn vị tính: ${props.name || 'Chưa chọn'}`}
        aria-invalid={!!props.error}
        className="w-full justify-between"
        onClick={() => setOpen(true)}
      >
        <span className="min-w-0 truncate">{props.name || 'Chọn đơn vị'}</span>
        <span aria-hidden="true">▾</span>
      </Button>
      {props.error ? (
        <p role="alert" className="text-caption text-danger">
          {props.error}
        </p>
      ) : null}
      {open ? <UnitChoices {...props} onClose={() => setOpen(false)} /> : null}
    </div>
  );
}
function UnitChoices({ id, onChange, onClose }: Props & { onClose: () => void }) {
  const [query, setQuery] = useState({ search: '', page: 1, pageSize: 20 });
  const load = useCallback(
    (signal: AbortSignal) => measurementUnitsApi.list(query, signal),
    [query],
  );
  const result = useAsyncResource(load);
  return (
    <FormDialog open title="Chọn đơn vị tính" size="md" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <TextField
          label="Tìm đơn vị tính"
          placeholder="Nhập tên đơn vị…"
          value={query.search}
          maxLength={200}
          onChange={(event) => setQuery({ ...query, search: event.target.value, page: 1 })}
        />
        {result.status === 'loading' ? (
          <p role="status" className="text-body text-fg-secondary">
            Đang tìm đơn vị…
          </p>
        ) : null}
        {result.status === 'error' ? (
          <Alert
            tone="warning"
            action={
              <Button type="button" variant="ghost" onClick={result.reload}>
                Thử lại
              </Button>
            }
          >
            {b2bErrorMessage(result.error)}
          </Alert>
        ) : null}
        {result.status === 'success' && result.data?.items.length === 0 ? (
          <p className="text-body text-fg-secondary">
            Không tìm thấy đơn vị phù hợp. Thử từ khóa khác.
          </p>
        ) : null}
        <ul className="max-h-72 overflow-y-auto" aria-label="Đơn vị có thể chọn">
          {result.status === 'success'
            ? result.data?.items.map((unit) => (
                <li key={unit.measurementUnitId}>
                  <button
                    type="button"
                    aria-pressed={id === unit.measurementUnitId}
                    className="flex min-h-11 w-full items-center justify-between rounded-lg px-3 py-2 text-left text-body hover:bg-subtle focus-visible:ring-2 focus-visible:ring-focus"
                    onClick={() => {
                      onChange(unit.measurementUnitId, unit.name);
                      onClose();
                    }}
                  >
                    {unit.name}
                    {id === unit.measurementUnitId ? <span aria-hidden="true">✓</span> : null}
                  </button>
                </li>
              ))
            : null}
        </ul>
        {result.data && result.data.totalCount > result.data.pageSize ? (
          <Pagination
            page={result.data.page}
            totalPages={Math.ceil(result.data.totalCount / result.data.pageSize)}
            totalCount={result.data.totalCount}
            onPageChange={(page) => setQuery({ ...query, page })}
          />
        ) : null}
        <div className="flex justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              onChange('', '');
              onClose();
            }}
          >
            Bỏ chọn
          </Button>
          <Button type="button" variant="outline" onClick={onClose}>
            Đóng
          </Button>
        </div>
      </div>
    </FormDialog>
  );
}
