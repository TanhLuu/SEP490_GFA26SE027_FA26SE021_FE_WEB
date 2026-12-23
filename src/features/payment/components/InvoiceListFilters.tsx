import { useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '@/shared/ui';
import {
  ClearFiltersButton,
  FilterSelect,
  ListToolbar,
  SearchInput,
} from '@/shared/ui/ListToolbar';
import { isCalendarDate } from '@/shared/utils/vietnamDate';
import { periodPresets, type InvoicePeriod } from '../model/invoicePeriod';
import type { InvoiceListState } from '../model/useInvoiceListState';

/** Applies only complete dates, so typing a year digit by digit does not reload the list each time. */
function DateField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  return (
    <label className="inline-flex h-10 items-center gap-1.5 text-[13.5px] text-fg-secondary">
      {label}
      <input
        type="date"
        aria-label={label}
        value={draft}
        onChange={(event) => {
          const next = event.target.value;
          setDraft(next);
          if (isCalendarDate(next) && next >= '2000' && next !== value) onChange(next);
        }}
        onBlur={() => setDraft(value)}
        className="h-10 rounded-[10px] border border-border bg-surface px-2 text-[13.5px] text-fg"
      />
    </label>
  );
}

function PeriodFilter({
  period,
  onChange,
}: {
  period: InvoicePeriod | null;
  onChange: (fromDate: string, toDate: string) => void;
}) {
  const presets = periodPresets();
  const selected = period
    ? (presets.find((p) => p.fromDate === period.fromDate && p.toDate === period.toDate)?.value ??
      'custom')
    : '';
  return (
    <>
      <FilterSelect
        label="Ngày phát hành"
        value={selected}
        options={[
          ['', 'Mọi lúc'],
          ...presets.map((preset) => [preset.value, preset.label] as const),
          ...(selected === 'custom' ? [['custom', 'Tự chọn'] as const] : []),
        ]}
        onChange={(value) => {
          const preset = presets.find((option) => option.value === value);
          if (preset || value === '') onChange(preset?.fromDate ?? '', preset?.toDate ?? '');
        }}
      />
      {period ? (
        <>
          <DateField
            key={`from-${period.fromDate}`}
            label="Từ ngày"
            value={period.fromDate}
            onChange={(value) => onChange(value, period.toDate)}
          />
          <DateField
            key={`to-${period.toDate}`}
            label="Đến ngày"
            value={period.toDate}
            onChange={(value) => onChange(period.fromDate, value)}
          />
        </>
      ) : null}
    </>
  );
}

/** Search box of an invoice list; the text applies when submitted. */
function InvoiceSearch({
  value,
  placeholder,
  onSubmit,
}: {
  value: string;
  placeholder: string;
  onSubmit: (value: string) => void;
}) {
  const [text, setText] = useState(value);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit(text.trim());
  };
  return (
    <form
      role="search"
      aria-label="Tìm hóa đơn"
      onSubmit={submit}
      className="flex min-w-0 flex-[1_1_340px] items-center gap-2"
    >
      <SearchInput
        label="Tìm hóa đơn"
        placeholder={placeholder}
        value={text}
        maxLength={100}
        onChange={setText}
      />
      <Button type="submit" variant="outline">
        Tìm
      </Button>
    </form>
  );
}

/** Search, period and page-specific filters above an invoice list. */
export function InvoiceListFilters({
  state,
  placeholder,
  children,
  end,
}: {
  state: InvoiceListState;
  placeholder: string;
  children?: ReactNode;
  end?: ReactNode;
}) {
  return (
    <ListToolbar>
      <InvoiceSearch
        key={state.search}
        value={state.search}
        placeholder={placeholder}
        onSubmit={(search) => state.filter({ search })}
      />
      {children}
      <PeriodFilter
        period={state.period}
        onChange={(fromDate, toDate) => state.filter({ fromDate, toDate })}
      />
      {state.active ? <ClearFiltersButton onClick={state.clear} /> : null}
      {end ? <div className="ml-auto">{end}</div> : null}
    </ListToolbar>
  );
}
