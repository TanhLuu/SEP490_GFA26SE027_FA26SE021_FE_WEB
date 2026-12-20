import { useId, useState } from 'react';
import { Button, FormDialog } from '@/shared/ui';

/** Adds a table; its cells are then edited directly in the editor. The actions stay below the scrolling grid. */
export function ArticleTableDialog({
  initial,
  onSave,
  onClose,
}: {
  initial: string[][];
  onSave: (cells: string[][]) => void;
  onClose: () => void;
}) {
  const formId = useId();
  const [cells, setCells] = useState(initial);
  const [columns, setColumns] = useState(initial[0]?.length || 2);
  const [rows, setRows] = useState(Math.max(1, initial.length - 1));
  const [error, setError] = useState('');
  const visible = Array.from({ length: rows + 1 }, (_, row) =>
    Array.from({ length: columns }, (_, col) => cells[row]?.[col] ?? ''),
  );
  const setCell = (row: number, col: number, text: string) => {
    setError('');
    setCells((current) => {
      const next = current.map((items) => [...items]);
      while (next.length <= row) next.push([]);
      const items = next[row] ?? [];
      items[col] = text;
      next[row] = items;
      return next;
    });
  };
  const selectClass =
    'mt-1 w-full border border-border bg-surface p-2 text-fg focus:outline-primary';
  return (
    <FormDialog
      open
      title="Thêm bảng"
      dismissOnBackdrop={false}
      onClose={onClose}
      description="Chọn số dòng, số cột rồi nhập trực tiếp vào từng ô. Dòng đầu là tiêu đề cột."
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" form={formId}>
            Chèn bảng
          </Button>
        </div>
      }
    >
      <form
        id={formId}
        className="space-y-4"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          if (visible.some((row) => row.some((cell) => /[|\r\n]/.test(cell)))) {
            setError('Nội dung ô không được chứa dấu | hoặc xuống dòng.');
            return;
          }
          onSave(visible);
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <label className="text-body font-medium">
            Số cột
            <select
              className={selectClass}
              value={columns}
              onChange={(e) => setColumns(Number(e.target.value))}
            >
              {Array.from({ length: Math.max(8, initial[0]?.length ?? 0) }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1}
                </option>
              ))}
            </select>
          </label>
          <label className="text-body font-medium">
            Số dòng nội dung
            <select
              className={selectClass}
              value={rows}
              onChange={(e) => setRows(Number(e.target.value))}
            >
              {Array.from({ length: Math.max(20, initial.length - 1) }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div
          className="overflow-x-auto rounded-md border border-border"
          onKeyDown={(event) => {
            if (
              event.key !== 'Enter' ||
              !(event.target instanceof HTMLInputElement) ||
              event.nativeEvent.isComposing
            )
              return;
            event.preventDefault();
            const fields = Array.from(event.currentTarget.querySelectorAll('input'));
            fields[fields.indexOf(event.target) + 1]?.focus();
          }}
        >
          <table className="w-full border-collapse text-body">
            <caption className="sr-only">Nội dung bảng</caption>
            <thead>
              <tr>
                {visible[0]?.map((cell, col) => (
                  <th key={col} className="border border-border bg-subtle p-2">
                    <input
                      aria-label={`Tiêu đề cột ${col + 1}`}
                      placeholder={`Cột ${col + 1}`}
                      value={cell}
                      className="min-w-32 w-full rounded-md border border-border bg-surface p-2 text-fg focus:outline-primary"
                      onChange={(e) => setCell(0, col, e.target.value)}
                    />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.slice(1).map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((cell, col) => (
                    <td key={col} className="border border-border p-2">
                      <input
                        aria-label={`Dòng ${rowIndex + 1}, cột ${col + 1}`}
                        value={cell}
                        className="min-w-32 w-full rounded-md border border-border bg-surface p-2 text-fg focus:outline-primary"
                        onChange={(e) => setCell(rowIndex + 1, col, e.target.value)}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-caption text-fg-secondary">
          Bấm Tab hoặc Enter để sang ô tiếp theo. Các ô ngoài số dòng/cột đã chọn sẽ không được lưu.
        </p>
        {error ? (
          <p role="alert" className="text-caption text-danger">
            {error}
          </p>
        ) : null}
      </form>
    </FormDialog>
  );
}
