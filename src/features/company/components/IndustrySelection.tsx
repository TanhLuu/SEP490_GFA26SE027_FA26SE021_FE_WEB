import { Button } from '@/shared/ui';
import { IndustryPicker } from './IndustryPicker';

type SelectedIndustry = { industryId: string; name: string };

export function IndustrySelection({
  value,
  disabled,
  onChange,
}: {
  value: SelectedIndustry[];
  disabled: boolean;
  onChange: (value: SelectedIndustry[]) => void;
}) {
  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-4">
      <legend className="text-h3 font-semibold">Ngành nghề</legend>
      <p className="text-caption text-fg-secondary">
        Chọn từ danh mục hệ thống, tối đa 20 ngành. Các ngành đã chọn sẽ được dùng lại sau khi hồ sơ
        được duyệt.
      </p>
      {value.length ? (
        <ul className="space-y-2">
          {value.map((industry) => (
            <li
              key={industry.industryId}
              className="flex items-center justify-between gap-3 rounded-lg border border-border p-3"
            >
              <span>{industry.name}</span>
              <Button
                type="button"
                variant="ghost"
                disabled={disabled}
                onClick={() =>
                  onChange(value.filter((item) => item.industryId !== industry.industryId))
                }
              >
                Bỏ ngành {industry.name}
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      <IndustryPicker
        onChange={(industry) => {
          if (industry && !value.some((item) => item.industryId === industry.industryId))
            onChange([...value, industry]);
        }}
        excludeIds={value.map((item) => item.industryId)}
        disabled={disabled || value.length >= 20}
      />
    </fieldset>
  );
}
