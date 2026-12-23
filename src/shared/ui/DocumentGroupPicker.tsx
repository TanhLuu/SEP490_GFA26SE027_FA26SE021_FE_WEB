import { CheckboxField } from './FormControls';

export interface DocumentChoice {
  code: string;
  name: string;
  mandatory: boolean;
}

/**
 * Documents to ask for, in two groups. One request holds one group only, because the group decides what happens at the
 * deadline: choosing a document of one group locks the other until the choice is cleared.
 */
export function DocumentGroupPicker({
  items,
  value,
  onChange,
  locked = [],
}: {
  items: DocumentChoice[];
  value: string[];
  onChange: (value: string[]) => void;
  /** Codes that stay selected. */
  locked?: string[];
}) {
  const chosen = items.filter((item) => value.includes(item.code));
  const groups = [
    { mandatory: true, title: 'Giấy tờ bắt buộc' },
    { mandatory: false, title: 'Giấy tờ không bắt buộc' },
  ].map((group) => ({
    ...group,
    items: items.filter((item) => item.mandatory === group.mandatory),
    closed: chosen.some((item) => item.mandatory !== group.mandatory),
  }));
  return (
    <div className="flex flex-col gap-3">
      {groups
        .filter((group) => group.items.length > 0)
        .map((group) => (
          <div
            key={group.title}
            role="group"
            aria-label={group.title}
            className="flex flex-col gap-2 rounded-lg border border-border p-3"
          >
            <p className="text-caption font-semibold text-fg-secondary">{group.title}</p>
            {group.closed ? (
              <p className="text-caption text-fg-muted">
                Mỗi yêu cầu chỉ gồm một nhóm giấy tờ. Bỏ chọn nhóm kia để chọn nhóm này.
              </p>
            ) : null}
            {group.items.map((item) => {
              const checked = value.includes(item.code);
              return (
                <CheckboxField
                  key={item.code}
                  label={item.name}
                  checked={checked}
                  // A document already chosen in the wrong group can still be cleared.
                  disabled={locked.includes(item.code) || (group.closed && !checked)}
                  onChange={(next) =>
                    onChange(
                      next ? [...value, item.code] : value.filter((code) => code !== item.code),
                    )
                  }
                />
              );
            })}
          </div>
        ))}
    </div>
  );
}
