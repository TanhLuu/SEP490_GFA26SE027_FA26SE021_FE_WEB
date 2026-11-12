import { useCallback, useState, type FormEvent } from 'react';
import { platformApi } from '@/features/platform';
import { normalizeError } from '@/core/errors';
import type { TenantLanding } from '@/core/tenantSite';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, CheckboxField, ErrorBlock, LoadingBlock, Panel, TextAreaField } from '@/shared/ui';

type Flags = Pick<
  TenantLanding,
  'showMemberCount' | 'showPackages' | 'showEvents' | 'showNews' | 'showFeaturedMembers'
>;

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

/** The association chooses what its public portal page (`<subdomain>.<base domain>`) shows. */
export function LandingSettingsPanel({ tenantId }: { tenantId: string }) {
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.tenantLanding<TenantLanding>(tenantId, signal),
    [tenantId],
  );
  const settings = useAsyncResource(loader);
  const [draft, setDraft] = useState<(Flags & { tagline: string }) | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const save = useSubmitAction(
    (signal, body: Flags & { tagline: string | null; expectedVersion: number | null }) =>
      platformApi.saveTenantLanding<TenantLanding>(tenantId, body, signal),
  );
  if (!settings.data)
    return settings.error ? (
      <ErrorBlock error={settings.error} onRetry={settings.reload} />
    ) : (
      <LoadingBlock />
    );
  const current = settings.data;
  const value = draft ?? { ...current, tagline: current.tagline ?? '' };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    const outcome = await save.run({
      tagline: value.tagline.trim() || null,
      showMemberCount: value.showMemberCount,
      showPackages: value.showPackages,
      showEvents: value.showEvents,
      showNews: value.showNews,
      showFeaturedMembers: value.showFeaturedMembers,
      // The first save creates the association's own settings in place of the platform defaults.
      expectedVersion: current.isDefault ? null : current.version,
    });
    if (outcome.status === 'success') {
      setDraft(null);
      setNotice({ tone: 'success', text: 'Đã lưu cài đặt trang giới thiệu.' });
      settings.reload();
    } else if (outcome.status === 'error') {
      const error = normalizeError(outcome.error);
      setNotice({
        tone: 'danger',
        text:
          error.status === 409
            ? 'Cài đặt vừa được người khác thay đổi. Hãy tải lại rồi thử lại.'
            : error.status === 403
              ? 'Bạn không có quyền chỉnh nhận diện thương hiệu của hiệp hội.'
              : 'Không lưu được cài đặt. Vui lòng kiểm tra và thử lại.',
      });
    }
  }

  return (
    <Panel
      title="Trang giới thiệu của hiệp hội"
      description={
        current.isDefault
          ? 'Đang dùng cài đặt mặc định của nền tảng. Trang hiển thị khi mở bằng cổng riêng (subdomain) của hiệp hội.'
          : 'Trang hiển thị khi mở bằng cổng riêng (subdomain) của hiệp hội.'
      }
    >
      <form
        noValidate
        onSubmit={(event) => void submit(event)}
        data-profile-save-form
        data-dirty={draft !== null}
        className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]"
      >
        <div className="flex flex-col gap-3">
          <TextAreaField
            label="Câu giới thiệu ngắn"
            hint="Hiện dưới tên hiệp hội ở đầu trang; tối đa 200 ký tự."
            maxLength={200}
            rows={4}
            value={value.tagline}
            onChange={(event) => setDraft({ ...value, tagline: event.target.value })}
          />
          {notice ? <Alert tone={notice.tone}>{notice.text}</Alert> : null}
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
      </form>
    </Panel>
  );
}
