import { ReportSupportProblem } from '@/features/support';
import { useRefreshTenantColors, useSavedTenantColors } from '../model/tenantColorContext';
import { useTenantDisplayName, useTenantHomeHref, useTenantLogoUrl } from '../model/tenantHome';
import { tenantColorStyle } from '../model/tenantColors';
import { useTenantPermission } from '../model/useTenantPermission';
import { useCallback, useState, type FormEvent, type ReactNode } from 'react';
import {
  ActionFeedbackAlert,
  platformApi,
  useResourceAction,
  type TenantBranding,
  type TenantProfile,
} from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Button,
  LoadingBlock,
  PageHeader,
  Panel,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { LandingSettingsPanel } from '../components/LandingSettingsPanel';
import { TenantVerifiedInfoPanel } from '../components/TenantVerifiedInfoPanel';
import { WithTenant, WorkspaceError } from '../components/WorkspaceStates';
import { WORKSPACE_ERRORS } from '../model/tenantScope';
import { ConfirmDialog } from '@/shared/ui';
import { BrandImage } from '@/shared/ui/BrandImage';
import { portalUrls } from '@/core/tenantSite';
import { DetailTabs } from '@/shared/ui/DetailTabs';
import { BrandingImageField } from '../components/BrandingImageField';

const optional = (value: string) => (value.trim() ? value.trim() : null);

/** The association's page on BizConnect (`<subdomain>.<base domain>`); Super Admin assigns the subdomain. */

/**
 * The association's profile: verified identity and contact values are read-only and change through
 * a request that Super Admin approves; only the description is edited freely here.
 */
type ProfileResource = ReturnType<typeof useAsyncResource<TenantProfile>>;

function ProfileForm({ tenantId, profile }: { tenantId: string; profile: ProfileResource }) {
  const canEdit = useTenantPermission('TENANT_PROFILE_UPDATE');
  const action = useResourceAction(profile.reload);
  const [description, setDescription] = useState<string | null>(null);
  const [error, setError] = useState<string | undefined>();

  if (profile.status === 'error' && !profile.data) {
    return <WorkspaceError error={profile.error} onRetry={profile.reload} />;
  }
  if (!profile.data) return <LoadingBlock />;

  const current = description ?? profile.data.description ?? '';

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const expectedUpdatedAt = profile.data?.updatedAt;
    if (!canEdit || !expectedUpdatedAt) return;
    const next = current.trim().length > 4000 ? 'Giới thiệu tối đa 4.000 ký tự.' : undefined;
    setError(next);
    if (next) return;
    await action.execute(
      (signal) =>
        platformApi.updateTenantProfile(
          tenantId,
          { expectedUpdatedAt, description: optional(current) },
          signal,
        ),
      {
        success: 'Đã lưu phần giới thiệu.',
        onSuccess: (value) => {
          profile.setData(() => value);
          setDescription(null);
        },
        reloadOnSuccess: false,
        errors: WORKSPACE_ERRORS,
      },
    );
  }

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <TenantVerifiedInfoPanel tenantId={tenantId} profile={profile.data} />
      <div className="min-w-0">
        <Panel title="Giới thiệu" description="Đoạn mô tả hiện trên trang giới thiệu của hiệp hội.">
          <form
            noValidate
            onSubmit={handleSubmit}
            data-profile-save-form
            className="flex flex-col gap-3"
          >
            <ActionFeedbackAlert feedback={action.feedback} />
            <fieldset disabled={!canEdit || action.pending} className="flex flex-col gap-3">
              <TextAreaField
                label="Nội dung giới thiệu"
                name="description"
                hint="Tối đa 4.000 ký tự; mỗi lần lưu được ghi vào lịch sử thay đổi."
                maxLength={4000}
                error={error}
                rows={6}
                value={current}
                onChange={(event) => setDescription(event.target.value)}
              />
              <p className="text-caption text-fg-muted">
                Cập nhật lần cuối: {formatDateTime(profile.data.updatedAt)}
              </p>
            </fieldset>
          </form>
        </Panel>
      </div>
    </div>
  );
}

const COLOR = /^#[0-9a-fA-F]{6}$/;

type BrandingValues = Record<'primaryColor' | 'secondaryColor', string>;

function toBranding(branding: TenantBranding): BrandingValues {
  return {
    primaryColor: branding.primaryColor ?? '',
    secondaryColor: branding.secondaryColor ?? '',
  };
}

function ColorField({
  label,
  name,
  value,
  error,
  onChange,
}: {
  label: string;
  name: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex items-end gap-3">
      <div className="min-w-0 flex-1">
        <TextField
          label={label}
          name={name}
          maxLength={20}
          placeholder="#2563EB"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          error={error}
        />
      </div>
      <input
        type="color"
        aria-label={`Chọn ${label.toLowerCase()}`}
        value={COLOR.test(value) ? value : '#ffffff'}
        onChange={(event) => onChange(event.target.value.toUpperCase())}
        className="mb-0.5 h-11 w-12 shrink-0 cursor-pointer rounded-sm border border-border-strong bg-surface"
      />
    </div>
  );
}

function BrandingForm({ tenantId }: { tenantId: string }) {
  const canEdit = useTenantPermission('TENANT_BRANDING_UPDATE');
  const refreshColors = useRefreshTenantColors();
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.tenantBranding(tenantId, signal),
    [tenantId],
  );
  const branding = useAsyncResource(loader);
  const action = useResourceAction(branding.reload);
  const [values, setValues] = useState<BrandingValues | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof BrandingValues, string>>>({});
  const [removing, setRemoving] = useState<'logo' | 'favicon' | null>(null);
  const [imagePending, setImagePending] = useState<'logo' | 'favicon' | null>(null);

  if (branding.status === 'error' && !branding.data) {
    return <WorkspaceError error={branding.error} onRetry={branding.reload} />;
  }
  if (!branding.data) return <LoadingBlock />;

  const savedBranding = branding.data;
  const current = values ?? toBranding(branding.data);
  const set = (field: keyof BrandingValues, value: string) =>
    setValues({ ...current, [field]: value });

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const expectedUpdatedAt = branding.data?.updatedAt;
    if (!canEdit || !expectedUpdatedAt) return;
    const color = (value: string) =>
      value.trim() && !COLOR.test(value.trim()) ? 'Nhập mã màu dạng #RRGGBB.' : undefined;
    const next = {
      primaryColor: color(current.primaryColor),
      secondaryColor: color(current.secondaryColor),
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    await action.execute(
      (signal) =>
        platformApi.updateTenantBranding(
          tenantId,
          {
            expectedUpdatedAt,
            primaryColor: optional(current.primaryColor),
            secondaryColor: optional(current.secondaryColor),
          },
          signal,
        ),
      {
        success: 'Đã lưu nhận diện thương hiệu.',
        errors: WORKSPACE_ERRORS,
        onSuccess: (value) => {
          branding.setData(() => value);
          refreshColors?.();
          window.dispatchEvent(new Event('tenant-branding-changed'));
          setValues(null);
        },
        reloadOnSuccess: false,
      },
    );
  }

  async function changeImage(kind: 'logo' | 'favicon', file?: File) {
    if (!canEdit || action.pending || !branding.data) return;
    setImagePending(kind);
    const expected = branding.data.updatedAt;
    try {
      await action.execute(
        (signal) =>
          file
            ? kind === 'logo'
              ? platformApi.uploadTenantLogo(tenantId, file, expected, signal)
              : platformApi.uploadTenantFavicon(tenantId, file, expected, signal)
            : kind === 'logo'
              ? platformApi.deleteTenantLogo(tenantId, expected, signal)
              : platformApi.deleteTenantFavicon(tenantId, expected, signal),
        {
          success: file ? 'Đã cập nhật ảnh hiệp hội.' : 'Đã xóa ảnh hiệp hội.',
          errors: WORKSPACE_ERRORS,
          reloadOnSuccess: false,
          onSuccess: (value) => {
            branding.setData(() => value);
            refreshColors?.();
            window.dispatchEvent(new Event('tenant-branding-changed'));
            setRemoving(null);
          },
        },
      );
    } finally {
      setImagePending(null);
    }
  }

  return (
    <>
      <form
        noValidate
        onSubmit={handleSubmit}
        data-profile-save-form
        className="flex flex-col gap-5"
      >
        <ActionFeedbackAlert feedback={action.feedback} />
        <fieldset disabled={!canEdit || action.pending} className="flex flex-col gap-5">
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <div className="grid grid-cols-2 gap-4">
              {(['logo', 'favicon'] as const).map((kind) => (
                <BrandingImageField
                  key={kind}
                  favicon={kind === 'favicon'}
                  url={
                    (kind === 'favicon' ? savedBranding.faviconUrl : savedBranding.logoUrl) ?? null
                  }
                  disabled={!canEdit || action.pending}
                  pending={imagePending === kind && action.pending}
                  onUpload={(file) => void changeImage(kind, file)}
                  onDelete={() => setRemoving(kind)}
                  onInvalid={(message) => action.setFeedback({ tone: 'danger', message })}
                />
              ))}
            </div>
            <div className="flex flex-col gap-4">
              <ColorField
                label="Màu chủ đạo"
                name="primaryColor"
                value={current.primaryColor}
                error={errors.primaryColor}
                onChange={(value) => set('primaryColor', value)}
              />
              <ColorField
                label="Màu phụ"
                name="secondaryColor"
                value={current.secondaryColor}
                error={errors.secondaryColor}
                onChange={(value) => set('secondaryColor', value)}
              />
              <p className="text-caption text-fg-secondary">
                Màu chỉ áp dụng trên các trang thuộc tên miền riêng của hiệp hội. Các trang ở tên
                miền chính dùng màu mặc định BizConnect. Để trống để dùng màu BizConnect; hệ thống
                điều chỉnh sắc độ để chữ và nút dễ đọc.
              </p>
              <p className="text-caption text-fg-muted">
                Cập nhật lần cuối: {formatDateTime(branding.data.updatedAt)}
              </p>
            </div>
          </div>
        </fieldset>
      </form>
      <ConfirmDialog
        open={removing !== null}
        title={removing === 'favicon' ? 'Xóa biểu tượng trang?' : 'Xóa logo hiệp hội?'}
        description="Ảnh hiện tại sẽ được gỡ. Bạn có thể tải ảnh mới sau đó."
        confirmLabel="Xóa ảnh"
        busy={action.pending}
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          if (removing) void changeImage(removing);
        }}
      />
    </>
  );
}

type ProfileTab = 'info' | 'branding' | 'landing';

const PROFILE_TABS = [
  { id: 'info', label: 'Thông tin hiệp hội' },
  { id: 'branding', label: 'Nhận diện thương hiệu' },
  { id: 'landing', label: 'Trang giới thiệu' },
] as const;

/**
 * Header of the profile page: the association's name on its saved colors (a live preview of the
 * public page), with the section tabs and page actions underneath.
 */
function AddressLine({ url }: { url: string | null }) {
  const [copied, setCopied] = useState(false);
  if (!url)
    return (
      <p className="mt-1.5 text-sm text-white/75">
        Chưa có địa chỉ riêng. Super Admin cấp địa chỉ trang giới thiệu cho hiệp hội.
      </p>
    );
  const text = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
  return (
    <p className="mt-1 flex min-w-0 flex-wrap items-center gap-2 text-sm">
      <span className="text-white/70">Địa chỉ trang:</span>
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="truncate rounded-md bg-white/12 px-2 py-0.5 font-medium text-white hover:bg-white/20"
      >
        {text}
      </a>
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard?.writeText(url).then(() => setCopied(true));
        }}
        className="text-xs font-semibold text-white/80 underline-offset-2 hover:text-white hover:underline"
      >
        {copied ? 'Đã sao chép' : 'Sao chép'}
      </button>
    </p>
  );
}

export function PublicPagePreview({
  children,
  subdomain,
}: {
  children?: ReactNode;
  /** The association's subdomain; undefined while unknown (falls back to the home link). */
  subdomain?: string | null;
}) {
  const name = useTenantDisplayName();
  const homeHref = useTenantHomeHref();
  const logo = useTenantLogoUrl();
  const colors = useSavedTenantColors();
  const address =
    subdomain === undefined
      ? /^https?:\/\//.test(homeHref)
        ? homeHref
        : null
      : subdomain
        ? (portalUrls(subdomain)[0] ?? null)
        : null;
  return (
    <section
      aria-label="Trang giới thiệu"
      className="overflow-hidden rounded-[14px] border border-border bg-surface"
    >
      <div
        role="region"
        aria-label="Xem trước màu trang giới thiệu"
        style={tenantColorStyle(colors)}
        className="relative overflow-hidden bg-[color-mix(in_srgb,var(--bc-color-action-primary)_78%,#050b18)] px-5 py-3.5 text-white"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-24 h-56 w-56 rounded-full border border-white/10"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -bottom-28 h-56 w-56 rounded-full bg-white/5"
        />
        <div className="relative flex flex-wrap items-center gap-4">
          <span className="inline-grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-white text-lg font-semibold text-primary">
            <BrandImage
              src={logo}
              authenticated
              alt={`Logo ${name ?? 'hiệp hội'}`}
              className="h-full w-full object-contain p-1.5"
              fallback={(name ?? 'H').trim().charAt(0).toUpperCase()}
            />
          </span>
          <div className="min-w-0 flex-1">
            <p
              className="truncate font-serif text-xl leading-tight"
              title="Xem trước theo màu đã lưu của trang giới thiệu"
            >
              {name ?? 'Hiệp hội của bạn'}
            </p>
            <AddressLine url={address} />
          </div>
        </div>
      </div>
      {children}
    </section>
  );
}

/** `/association/profile`: everything the association shows publicly — profile, branding and its landing page. */
export function TenantProfilePage() {
  return (
    <div className="flex w-full flex-col gap-5">
      <PageHeader
        title="Hồ sơ & trang giới thiệu"
        description="Thông tin đã xác minh, nhận diện thương hiệu và nội dung trang giới thiệu công khai của hiệp hội."
      />
      <WithTenant>{(tenantId) => <ProfileWorkspace tenantId={tenantId} />}</WithTenant>
    </div>
  );
}

function ProfileWorkspace({ tenantId }: { tenantId: string }) {
  const [tab, setTab] = useState<ProfileTab>('info');
  const profile = useAsyncResource(
    useCallback((signal: AbortSignal) => platformApi.tenantProfile(tenantId, signal), [tenantId]),
  );
  function saveAllChanges() {
    document.querySelectorAll<HTMLFormElement>('[data-profile-save-form]').forEach((form) => {
      form.requestSubmit();
    });
  }
  const panel = (id: ProfileTab) => ({
    role: 'tabpanel' as const,
    hidden: tab !== id,
    id: tab === id ? 'profile-tab-panel' : undefined,
    'aria-labelledby': `profile-${id}-tab`,
  });
  return (
    <>
      <PublicPagePreview subdomain={profile.data ? profile.data.subdomain : undefined}>
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <DetailTabs
            tabs={PROFILE_TABS}
            active={tab}
            onSelect={setTab}
            label="Các phần hồ sơ"
            idPrefix="profile"
          />
          <div className="flex flex-wrap items-center gap-2">
            <ReportSupportProblem area="association" />
            <Button type="button" onClick={saveAllChanges}>
              Lưu thay đổi
            </Button>
          </div>
        </div>
      </PublicPagePreview>
      <div {...panel('info')}>
        <ProfileForm tenantId={tenantId} profile={profile} />
      </div>
      <div {...panel('branding')}>
        <Panel
          title="Nhận diện thương hiệu"
          description="Logo, biểu tượng trang và màu dùng trên trang giới thiệu của hiệp hội."
        >
          <BrandingForm tenantId={tenantId} />
        </Panel>
      </div>
      <div {...panel('landing')}>
        <LandingSettingsPanel tenantId={tenantId} />
      </div>
    </>
  );
}
