import { Icon } from '@/shared/ui';
import type { Permission } from '../api/governanceApi';
import { groupPermissions, requiredRead } from '../model/permissionGroups';

/**
 * Permissions as one row per object (Tin tức, Sự kiện…) with toggle chips. Choosing a "Quản lý"/"Cập nhật"
 * permission also chooses the matching "Xem" one; clearing that "Xem" clears the permissions that need it.
 */
export function PermissionPicker({
  permissions,
  selected,
  onChange,
  canToggle = () => true,
  disabled = false,
}: {
  permissions: readonly Permission[];
  selected: readonly string[];
  onChange: (next: string[]) => void;
  /** Whether this actor may change the permission (it can always be unchecked when already chosen). */
  canToggle?: (code: string) => boolean;
  disabled?: boolean;
}) {
  const shown = new Set(permissions.map((p) => p.code));
  const needed = new Set(
    selected.map(requiredRead).filter((code): code is string => !!code && shown.has(code)),
  );
  const editable = (code: string) => !disabled && (selected.includes(code) || canToggle(code));
  const options = permissions.filter((p) => editable(p.code));

  function add(codes: Iterable<string>) {
    const next = new Set(selected);
    for (const code of codes) {
      next.add(code);
      const read = requiredRead(code);
      if (read && shown.has(read) && (next.has(read) || canToggle(read))) next.add(read);
    }
    return [...next];
  }
  function remove(codes: readonly string[]) {
    return selected.filter((code) => {
      if (codes.includes(code)) return false;
      const read = requiredRead(code);
      return !read || !codes.includes(read);
    });
  }

  return (
    <div className="@container overflow-hidden rounded-lg border border-border">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-subtle/50 px-4 py-2 text-sm">
        <span className="text-fg-secondary">
          Đã chọn <strong className="text-fg tabular-nums">{selected.length}</strong> /{' '}
          {permissions.length} quyền · rê chuột vào quyền để xem mô tả
        </span>
        <div className="flex gap-1">
          <button
            type="button"
            disabled={options.length === 0}
            onClick={() => onChange(add(options.map((p) => p.code)))}
            className="rounded-md px-2.5 py-1 font-medium text-primary hover:bg-primary-subtle disabled:opacity-50"
          >
            Chọn tất cả
          </button>
          <button
            type="button"
            disabled={disabled || selected.length === 0}
            onClick={() => onChange(remove(options.map((p) => p.code)))}
            className="rounded-md px-2.5 py-1 font-medium text-fg-secondary hover:bg-subtle disabled:opacity-50"
          >
            Bỏ chọn
          </button>
        </div>
      </div>
      <div className="divide-y divide-border">
        {groupPermissions(permissions).map((group) => {
          const groupOptions = group.permissions.filter((p) => editable(p.code));
          const chosen = group.permissions.filter((p) => selected.includes(p.code)).length;
          const all =
            groupOptions.length > 0 && groupOptions.every((p) => selected.includes(p.code));
          return (
            <fieldset
              key={group.label}
              className="grid gap-x-4 gap-y-2 px-4 py-3 @xl:grid-cols-[12rem_minmax(0,1fr)]"
            >
              <legend className="sr-only">{group.label}</legend>
              <div className="flex items-center gap-2.5 self-start pt-1.5">
                {group.permissions.length > 1 ? (
                  <input
                    type="checkbox"
                    className="size-4 shrink-0 accent-primary"
                    aria-label={`Chọn tất cả quyền ${group.label}`}
                    checked={all}
                    disabled={groupOptions.length === 0}
                    ref={(input) => {
                      if (input) input.indeterminate = chosen > 0 && !all;
                    }}
                    onChange={() =>
                      onChange(
                        all
                          ? remove(groupOptions.map((p) => p.code))
                          : add(groupOptions.map((p) => p.code)),
                      )
                    }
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
                  {chosen}/{group.permissions.length}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {group.permissions.map((p) => {
                  const checked = selected.includes(p.code);
                  const enabled = editable(p.code);
                  const companion = checked && needed.has(p.code);
                  return (
                    <label
                      key={p.code}
                      title={p.description ?? undefined}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary/40 ${
                        checked
                          ? 'border-primary bg-primary-subtle text-primary'
                          : 'border-border bg-surface text-fg hover:border-fg-muted'
                      } ${enabled ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'}`}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={checked}
                        disabled={!enabled}
                        onChange={(event) =>
                          onChange(event.target.checked ? add([p.code]) : remove([p.code]))
                        }
                      />
                      {checked ? <Icon name="check" className="-ml-0.5 size-3.5 shrink-0" /> : null}
                      {p.name}
                      {companion ? (
                        <span className="text-[11px] font-normal opacity-80">· đi kèm</span>
                      ) : null}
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
          <h3 className="pt-1 text-sm font-semibold text-fg">
            {group.label}{' '}
            <span className="font-medium text-fg-muted tabular-nums">
              ({group.permissions.length})
            </span>
          </h3>
          <ul className="flex flex-wrap gap-2">
            {group.permissions.map((p) => (
              <li
                key={p.code}
                title={p.description ?? undefined}
                className="rounded-full border border-border bg-subtle/50 px-3 py-1.5 text-sm font-medium text-fg"
              >
                {p.name}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
