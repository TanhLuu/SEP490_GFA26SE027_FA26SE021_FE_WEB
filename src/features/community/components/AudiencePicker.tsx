import { useState } from 'react';
import { CompanySearch } from './CompanySearch';
import { Alert, Button, SelectField } from '@/shared/ui';
import { AUDIENCE_LABELS } from '../model/labels';
import type { TenantCatalog } from '../model/useTenantCatalog';

export type AudienceKind =
  'ALL_MEMBERS' | 'MEMBERSHIP_TIER' | 'ORGANIZATION_UNIT' | 'COMPANY' | 'ACCOUNT';

/** One selected audience; `audienceId` always comes from a lookup response, never free text. */
export interface AudienceChoice {
  audienceType: AudienceKind;
  audienceId: string | null;
  label: string;
}

interface AudiencePickerProps {
  tenantId: string;
  legend: string;
  types: readonly AudienceKind[];
  value: readonly AudienceChoice[];
  onChange: (next: AudienceChoice[]) => void;
  catalog: TenantCatalog | null;
  disabled?: boolean;
  error?: string;
  /** Display name for choices loaded from the server without a label (resolved from lookups). */
  resolveLabel?: (choice: AudienceChoice) => string;
}

const same = (a: AudienceChoice, b: Pick<AudienceChoice, 'audienceType' | 'audienceId'>) =>
  a.audienceType === b.audienceType &&
  (a.audienceId ?? '').toLowerCase() === (b.audienceId ?? '').toLowerCase();

export function AudiencePicker({
  tenantId,
  legend,
  types,
  value,
  onChange,
  catalog,
  disabled,
  error,
  resolveLabel,
}: AudiencePickerProps) {
  const display = (item: AudienceChoice) => item.label || resolveLabel?.(item) || '—';
  const [kind, setKind] = useState<AudienceKind>(types[0] ?? 'MEMBERSHIP_TIER');
  const [pending, setPending] = useState('');

  function add(choice: AudienceChoice) {
    if (value.some((item) => same(item, choice))) return;
    // ALL_MEMBERS is exclusive in the Backend contract: it replaces, and is replaced by, targets.
    const base =
      choice.audienceType === 'ALL_MEMBERS'
        ? []
        : value.filter((item) => item.audienceType !== 'ALL_MEMBERS');
    onChange([...base, choice]);
    setPending('');
  }

  const tierOptions = (catalog?.tiers ?? [])
    .filter(
      (tier) =>
        !value.some((item) =>
          same(item, { audienceType: 'MEMBERSHIP_TIER', audienceId: tier.tierId }),
        ),
    )
    .map((tier) => ({ value: tier.tierId, label: `${tier.name} (${tier.code})` }));
  const unitOptions = (catalog?.units ?? [])
    .filter((unit) => unit.status === 'ACTIVE')
    .filter(
      (unit) =>
        !value.some((item) =>
          same(item, { audienceType: 'ORGANIZATION_UNIT', audienceId: unit.organizationUnitId }),
        ),
    )
    .map((unit) => ({ value: unit.organizationUnitId, label: unit.name }));

  return (
    <fieldset className="flex flex-col gap-3 rounded-md border border-border p-4">
      <legend className="px-1 text-body font-medium text-fg-secondary">{legend}</legend>
      {value.length === 0 ? (
        <p className="text-body text-fg-muted">Chưa chọn đối tượng nào.</p>
      ) : (
        <ul className="flex flex-wrap gap-2" aria-label="Đối tượng đã chọn">
          {value.map((item) => (
            <li
              key={`${item.audienceType}-${item.audienceId ?? 'all'}`}
              className="inline-flex items-center gap-2 rounded-pill border border-border-strong bg-subtle px-3 py-1 text-body"
            >
              <span>
                <span className="text-fg-secondary">{AUDIENCE_LABELS[item.audienceType]}:</span>{' '}
                {display(item)}
              </span>
              <button
                type="button"
                disabled={disabled}
                aria-label={`Bỏ ${AUDIENCE_LABELS[item.audienceType]} ${display(item)}`}
                className="inline-flex h-6 w-6 items-center justify-center rounded-pill text-fg-secondary hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                onClick={() => onChange(value.filter((other) => !same(other, item)))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      {error ? <p className="text-caption text-danger">{error}</p> : null}
      <div className="grid items-start gap-3 sm:grid-cols-[14rem_1fr]">
        <SelectField
          label="Loại đối tượng"
          value={kind}
          disabled={disabled}
          options={types.map((type) => ({ value: type, label: AUDIENCE_LABELS[type] }))}
          onChange={(event) => {
            setKind(event.target.value as AudienceKind);
            setPending('');
          }}
        />
        <div className="flex flex-col gap-2">
          {kind === 'ALL_MEMBERS' ? (
            <div className="sm:pt-7">
              <Button
                variant="outline"
                disabled={disabled || value.some((item) => item.audienceType === 'ALL_MEMBERS')}
                onClick={() =>
                  add({ audienceType: 'ALL_MEMBERS', audienceId: null, label: 'Tất cả hội viên' })
                }
              >
                Chọn tất cả hội viên đang hoạt động
              </Button>
            </div>
          ) : null}
          {kind === 'MEMBERSHIP_TIER' || kind === 'ORGANIZATION_UNIT' ? (
            <CatalogChoice
              kind={kind}
              options={kind === 'MEMBERSHIP_TIER' ? tierOptions : unitOptions}
              unavailable={
                kind === 'MEMBERSHIP_TIER' ? !!catalog?.tiersError : !!catalog?.unitsError
              }
              loading={!catalog}
              pending={pending}
              disabled={disabled}
              onPending={setPending}
              onAdd={(id, label) => add({ audienceType: kind, audienceId: id, label })}
            />
          ) : null}
          {kind === 'COMPANY' ? (
            <CompanySearch
              tenantId={tenantId}
              disabled={disabled}
              onSelect={(company) =>
                add({
                  audienceType: 'COMPANY',
                  audienceId: company.companyId,
                  label: company.displayName,
                })
              }
            />
          ) : null}
        </div>
      </div>
    </fieldset>
  );
}

function CatalogChoice({
  kind,
  options,
  unavailable,
  loading,
  pending,
  disabled,
  onPending,
  onAdd,
}: {
  kind: 'MEMBERSHIP_TIER' | 'ORGANIZATION_UNIT';
  options: { value: string; label: string }[];
  unavailable: boolean;
  loading: boolean;
  pending: string;
  disabled?: boolean;
  onPending: (value: string) => void;
  onAdd: (id: string, label: string) => void;
}) {
  if (unavailable) {
    return (
      <Alert tone="warning">
        Không tải được danh sách {kind === 'MEMBERSHIP_TIER' ? 'hạng hội viên' : 'đơn vị'}. Tài
        khoản có thể chưa được cấp quyền xem danh mục hội viên.
      </Alert>
    );
  }
  const label = kind === 'MEMBERSHIP_TIER' ? 'Hạng hội viên' : 'Đơn vị';
  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="min-w-[14rem] flex-1">
        <SelectField
          label={label}
          value={pending}
          disabled={disabled || loading}
          placeholder={loading ? 'Đang tải…' : options.length ? 'Chọn…' : 'Không còn mục để chọn'}
          options={options}
          onChange={(event) => onPending(event.target.value)}
        />
      </div>
      <Button
        variant="outline"
        disabled={disabled || !pending}
        onClick={() => {
          const option = options.find((item) => item.value === pending);
          if (option) onAdd(option.value, option.label);
        }}
      >
        Thêm
      </Button>
    </div>
  );
}
