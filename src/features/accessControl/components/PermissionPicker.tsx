import { useId } from 'react';
import type { Permission } from '../api/governanceApi';
import { groupPermissions, requiredRead } from '../model/permissionGroups';

/**
 * Permissions grouped by object (Tin tức, Sự kiện…), each with what it allows. Choosing a "Quản lý"/"Cập nhật"
 * permission also chooses the matching "Xem" one; clearing that "Xem" clears the permissions that need it.
 */
export function PermissionPicker({
  permissions,
  selected,
  onChange,
  disabled = false,
}: {
  permissions: readonly Permission[];
  selected: readonly string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const codes = permissions.map((p) => p.code);
  const needed = new Set(selected.map(requiredRead));

  function add(added: readonly string[]) {
    const next = new Set(selected);
    for (const code of added) {
      next.add(code);
      const read = requiredRead(code);
      if (read && codes.includes(read)) next.add(read);
    }
    return [...next];
  }
  const remove = (removed: readonly string[]) =>
    selected.filter(
      (code) => !removed.includes(code) && !removed.includes(requiredRead(code) ?? ''),
    );

  return (
    <div className="@container overflow-hidden rounded-lg border border-border">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-subtle/50 px-4 py-2 text-sm">
        <span className="text-fg-secondary">
          Đã chọn <strong className="text-fg tabular-nums">{selected.length}</strong> /{' '}
          {permissions.length} quyền
        </span>
        <div className="flex gap-1">
          <button
            type="button"
            disabled={disabled || permissions.length === 0}
            onClick={() => onChange(add(codes))}
            className="rounded-md px-2.5 py-1 font-medium text-primary hover:bg-primary-subtle disabled:opacity-50"
          >
            Chọn tất cả
          </button>
          <button
            type="button"
            disabled={disabled || selected.length === 0}
            onClick={() => onChange([])}
            className="rounded-md px-2.5 py-1 font-medium text-fg-secondary hover:bg-subtle disabled:opacity-50"
          >
            Bỏ chọn
          </button>
        </div>
      </div>
      <div className="divide-y divide-border">
        {groupPermissions(permissions).map((group) => {
          const groupCodes = group.permissions.map((p) => p.code);
          const chosen = groupCodes.filter((code) => selected.includes(code)).length;
          const all = chosen === groupCodes.length;
          return (
            <fieldset
              key={group.label}
              className="grid gap-x-4 gap-y-2 px-4 py-3 @xl:grid-cols-[12rem_minmax(0,1fr)]"
            >
              <legend className="sr-only">{group.label}</legend>
              <div className="flex items-center gap-2.5 self-start pt-1.5">
                {groupCodes.length > 1 ? (
                  <input
                    type="checkbox"
                    className="size-4 shrink-0 accent-primary"
                    aria-label={`Chọn tất cả quyền ${group.label}`}
                    checked={all}
                    disabled={disabled}
                    ref={(input) => {
                      if (input) input.indeterminate = chosen > 0 && !all;
                    }}
                    onChange={() => onChange(all ? remove(groupCodes) : add(groupCodes))}
                  />
                ) : (
                  <span className="size-4 shrink-0" aria-hidden="true" />
                )}
                <span className="text-sm font-semibold text-fg">{group.label}</span>
                <span
                  className={`ml-auto rounded-full px-2 text-xs leading-5 font-semibold tabular-nums @xl:ml-0 ${
                    chosen > 0 ? 'bg-primary-subtle text-primary' : 'bg-subtle text-fg-muted'
                  }`}
                >
                  {chosen}/{groupCodes.length}
                </span>
              </div>
              <div className="grid gap-2 @2xl:grid-cols-2">
                {group.permissions.map((p) => {
                  const checked = selected.includes(p.code);
                  const field = `${id}-${p.code}`;
                  return (
                    <label
                      key={p.code}
                      className={`flex items-start gap-2.5 rounded-lg border px-3 py-2 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary/40 ${
                        checked
                          ? 'border-primary bg-primary-subtle'
                          : 'border-border bg-surface hover:border-fg-muted'
                      } ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
                    >
                      <input
                        type="checkbox"
                        className="mt-0.5 size-4 shrink-0 accent-primary"
                        aria-labelledby={`${field}-name`}
                        aria-describedby={p.description ? `${field}-about` : undefined}
                        checked={checked}
                        disabled={disabled}
                        onChange={(event) =>
                          onChange(event.target.checked ? add([p.code]) : remove([p.code]))
                        }
                      />
                      <span className="min-w-0 text-[13px] leading-snug">
                        <span
                          id={`${field}-name`}
                          className={`block text-sm font-medium ${checked ? 'text-primary' : 'text-fg'}`}
                        >
                          {p.name}
                          {checked && needed.has(p.code) ? (
                            <span className="text-[11px] font-normal"> · đi kèm</span>
                          ) : null}
                        </span>
                        {p.description ? (
                          <span id={`${field}-about`} className="block text-fg-secondary">
                            {p.description}
                          </span>
                        ) : null}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          );
        })}
      </div>
    </div>
  );
}

/** Read-only list of a role's permissions, grouped like the picker. */
export function GroupedPermissionList({ permissions }: { permissions: readonly Permission[] }) {
  return (
    <div className="@container divide-y divide-border overflow-hidden rounded-lg border border-border">
      {groupPermissions(permissions).map((group) => (
        <section
          key={group.label}
          aria-label={group.label}
          className="grid gap-x-4 gap-y-2 px-4 py-3 @xl:grid-cols-[12rem_minmax(0,1fr)]"
        >
          <h3 className="text-sm font-semibold text-fg">
            {group.label}{' '}
            <span className="font-medium text-fg-muted tabular-nums">
              ({group.permissions.length})
            </span>
          </h3>
          <ul className="grid gap-x-6 gap-y-2.5 @2xl:grid-cols-2">
            {group.permissions.map((p) => (
              <li key={p.code} className="min-w-0 text-[13px] leading-snug">
                <span className="block text-sm font-medium text-fg">{p.name}</span>
                {p.description ? (
                  <span className="block text-fg-secondary">{p.description}</span>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
