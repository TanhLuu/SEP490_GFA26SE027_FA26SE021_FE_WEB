import { useState } from 'react';
import { Button, SelectField, TextField } from '@/shared/ui';
import type { CategoryResponse, ContentQuery } from '../model/contracts';

export function ArticleFilters({
  categories,
  onApply,
}: {
  categories: CategoryResponse[];
  onApply: (query: Omit<ContentQuery, 'page' | 'pageSize'>) => void;
}) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        onApply({
          search: search.trim() || undefined,
          categoryId: category || undefined,
          publishedFrom: from ? new Date(`${from}T00:00:00+07:00`).toISOString() : undefined,
          publishedTo: to ? new Date(`${to}T23:59:59.999+07:00`).toISOString() : undefined,
        });
      }}
    >
      <TextField
        label="Tìm tiêu đề"
        value={search}
        maxLength={200}
        onChange={(e) => setSearch(e.target.value)}
      />
      <SelectField
        label="Danh mục"
        placeholder="Tất cả"
        value={category}
        options={categories.map((c) => ({ value: c.categoryId, label: c.name }))}
        onChange={(e) => setCategory(e.target.value)}
      />
      <details className="w-full">
        <summary className="cursor-pointer text-body text-fg-secondary">Lọc theo ngày đăng</summary>
        <div className="mt-3 flex flex-wrap gap-3">
          <TextField
            label="Đăng từ ngày"
            type="date"
            value={from}
            max={to || undefined}
            onChange={(e) => setFrom(e.target.value)}
          />
          <TextField
            label="Đến ngày"
            type="date"
            value={to}
            min={from || undefined}
            onChange={(e) => setTo(e.target.value)}
          />
        </div>
      </details>
      <Button type="submit">Tìm</Button>
      <Button
        variant="ghost"
        onClick={() => {
          setSearch('');
          setCategory('');
          setFrom('');
          setTo('');
          onApply({});
        }}
      >
        Đặt lại
      </Button>
    </form>
  );
}
