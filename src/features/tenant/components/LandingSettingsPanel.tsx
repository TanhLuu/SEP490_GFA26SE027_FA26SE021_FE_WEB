import { useCallback, useState } from 'react';
import { ActionFeedbackAlert, platformApi, useResourceAction } from '@/features/platform';
import type { TenantLanding } from '@/core/tenantSite';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { CheckboxField, LoadingBlock, Panel, TextAreaField } from '@/shared/ui';
import { useUnsavedTab, type RegisterUnsaved } from '../model/profileTabs';
import { WORKSPACE_ERRORS } from '../model/tenantScope';
import { useTenantPermission } from '../model/useTenantPermission';
import { WorkspaceError } from './WorkspaceStates';

type Flags = Pick<
  TenantLanding,
  'showMemberCount' | 'showPackages' | 'showEvents' | 'showNews' | 'showFeaturedMembers'
>;
type Draft = Flags & { tagline: string };

const SECTIONS: { key: keyof Flags; label: string; description: string }[] = [
  {
    key: 'showPackages',
    label: 'Gói hội viên & quyền lợi',
    description: 'Các gói đang mở bán, giá và hạn mức quyền lợi.',
  },
  {
    key: 'showEvents',
    label: 'Sự kiện sắp tới',
    description: 'Chỉ sự kiện có chế độ hiển thị Công khai.',
  },
  { key: 'showNews', label: 'Tin tức', description: 'Chỉ bài viết Công khai đã xuất bản.' },
  {
    key: 'showFeaturedMembers',
    label: 'Hội viên tiêu biểu',
    description: 'Chỉ doanh nghiệp đặt hồ sơ ở chế độ Công khai.',
  },
  {
    key: 'showMemberCount',
    label: 'Số hội viên đang hoạt động',
    description: 'Tổng số doanh nghiệp hội viên đang hoạt động.',
  },
];

const differs = (draft: Draft, saved: TenantLanding) =>
  draft.tagline.trim() !== (saved.tagline ?? '') ||
  SECTIONS.some(({ key }) => draft[key] !== saved[key]);

/** The association chooses what its public page (`<subdomain>.<base domain>`) shows. */
export function LandingSettingsPanel({
  tenantId,
  register,
}: {
  tenantId: string;
  register: RegisterUnsaved;
}) {
  const canEdit = useTenantPermission('TENANT_BRANDING_UPDATE');
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.tenantLanding<TenantLanding>(tenantId, signal),
    [tenantId],
  );
  const settings = useAsyncResource(loader);
  const action = useResourceAction(settings.reload);
  const [draft, setDraft] = useState<Draft | null>(null);
  const unsaved =
    canEdit && draft !== null && settings.data !== null && differs(draft, settings.data);
  useUnsavedTab('landing', register, unsaved, save);

  async function save() {
    if (!draft || !settings.data) return false;
    const { isDefault, version } = settings.data;
    const saved = await action.execute(
      (signal) =>
        platformApi.saveTenantLanding<TenantLanding>(
          tenantId,
          {
            tagline: draft.tagline.trim() || null,
            showMemberCount: draft.showMemberCount,
            showPackages: draft.showPackages,
            showEvents: draft.showEvents,
            showNews: draft.showNews,
            showFeaturedMembers: draft.showFeaturedMembers,
            // The first save creates the association's own settings in place of the platform defaults.
            expectedVersion: isDefault ? null : version,
          },
          signal,
        ),
      {
        errors: WORKSPACE_ERRORS,
        reloadOnSuccess: false,
        onSuccess: (value) => {
          settings.setData(() => value);
          setDraft(null);
        },
      },
    );
    return saved !== undefined;
  }

  if (settings.status === 'error' && !settings.data)
    return <WorkspaceError error={settings.error} onRetry={settings.reload} />;
  if (!settings.data) return <LoadingBlock />;
  const current = settings.data;
  const value = draft ?? { ...current, tagline: current.tagline ?? '' };

  return (
    <Panel
      title="Trang giới thiệu của hiệp hội"
      description={
        current.isDefault
          ? 'Đang dùng cài đặt mặc định của nền tảng. Chọn phần hiện trên trang công khai ở địa chỉ riêng của hiệp hội.'
          : 'Chọn phần hiện trên trang công khai ở địa chỉ riêng của hiệp hội.'
      }
    >
      <fieldset
        disabled={!canEdit || action.pending}
        className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]"
      >
        <div className="flex flex-col gap-3">
          <ActionFeedbackAlert feedback={action.feedback} />
          <TextAreaField
            label="Câu giới thiệu ngắn"
            hint="Hiện dưới tên hiệp hội ở đầu trang; tối đa 200 ký tự."
            maxLength={200}
            rows={4}
            value={value.tagline}
            onChange={(event) => setDraft({ ...value, tagline: event.target.value })}
          />
        </div>
        {/* Two columns of switches keep the tab within one screen. */}
        <div className="grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2">
          {SECTIONS.map((section, index) => (
            <div
              key={section.key}
              className={`bg-surface ${index === SECTIONS.length - 1 && SECTIONS.length % 2 ? 'sm:col-span-2' : ''}`}
            >
              <CheckboxField
                variant="switch"
                label={section.label}
                description={section.description}
                checked={value[section.key]}
                onChange={(checked) => setDraft({ ...value, [section.key]: checked })}
              />
            </div>
          ))}
        </div>
      </fieldset>
    </Panel>
  );
}
