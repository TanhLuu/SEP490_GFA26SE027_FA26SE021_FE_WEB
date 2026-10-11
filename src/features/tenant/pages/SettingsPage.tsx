import { useTenantPermission } from '../model/useTenantPermission';
import { useCallback, useState, type FormEvent } from 'react';
import {
  ActionFeedbackAlert,
  entitlementSourceLabel,
  platformApi,
  SETTING_VALUE_TYPES,
  settingValueTypeLabel,
  useResourceAction,
  type EffectiveFeature,
  type TenantSetting,
  type TenantSettingValueType,
} from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  Button,
  DataTable,
  LoadingBlock,
  PageHeader,
  Panel,
  SelectField,
  StatusBadge,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { WithTenant, WorkspaceError } from '../components/WorkspaceStates';
import { WORKSPACE_ERRORS } from '../model/tenantScope';

/** Mirrors TenantSetting guards: secrets are never stored as settings. */
const SENSITIVE_FRAGMENTS = [
  'password',
  'secret',
  'token',
  'credential',
  'api_key',
  'apikey',
  'card_number',
  'payment_credential',
];

function validateSetting(key: string, value: string, type: TenantSettingValueType) {
  const errors: { key?: string; value?: string } = {};
  const normalized = key.trim().toLowerCase();
  if (!key.trim()) errors.key = 'Vui lòng nhập khóa cấu hình.';
  else if (key.trim().length > 120) errors.key = 'Khóa tối đa 120 ký tự.';
  else if (normalized.startsWith('feature.')) {
    errors.key = 'Khóa “feature.*” được dành riêng; dùng mục Tính năng ở trên.';
  } else if (SENSITIVE_FRAGMENTS.some((fragment) => normalized.includes(fragment))) {
    errors.key = 'Không lưu mật khẩu, khóa bí mật hay thông tin thanh toán trong cấu hình.';
  }
  if (!value) errors.value = 'Vui lòng nhập giá trị.';
  else if (type === 'BOOLEAN' && !/^(true|false)$/i.test(value))
    errors.value = 'Giá trị phải là true hoặc false.';
  else if (type === 'NUMBER' && !/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(value.trim()))
    errors.value = 'Giá trị phải là số.';
  else if (type === 'JSON') {
    try {
      JSON.parse(value);
    } catch {
      errors.value = 'Giá trị phải là JSON hợp lệ.';
    }
  }
  return errors;
}

function FeaturePreferences({ tenantId }: { tenantId: string }) {
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.featureSettings(tenantId, signal),
    [tenantId],
  );
  const settings = useAsyncResource(loader);
  const action = useResourceAction(settings.reload);

  async function toggle(feature: EffectiveFeature) {
    const enabled = !feature.tenantEnabled;
    await action.execute(
      (signal) => platformApi.setFeaturePreference(tenantId, feature.code, enabled, signal),
      {
        success: enabled ? `Đã bật “${feature.name}”.` : `Đã tắt “${feature.name}”.`,
        errors: {
          conflict:
            'Không thể đổi: hiệp hội chưa hoạt động, không có kỳ đăng ký hiệu lực hoặc gói không bao gồm tính năng này.',
        },
      },
    );
  }

  if (settings.status === 'error' && !settings.data) {
    return <WorkspaceError error={settings.error} onRetry={settings.reload} />;
  }
  if (!settings.data) return <LoadingBlock rows={3} />;

  return (
    <div className="flex flex-col gap-4">
      <ActionFeedbackAlert feedback={action.feedback} />
      {!settings.data.tenantOperational ? (
        <Alert tone="warning">
          Hiệp hội hiện không hoạt động nên mọi tính năng đều tạm ngừng, dù gói có bao gồm.
        </Alert>
      ) : null}
      {settings.data.features.length === 0 ? (
        <p className="text-body text-fg-secondary">Gói hiện tại không khai báo tính năng nào.</p>
      ) : (
        <DataTable<EffectiveFeature>
          caption="Tính năng của hiệp hội"
          rows={settings.data.features}
          rowKey={(row) => row.featureId}
          columns={[
            {
              header: 'Tính năng',
              cell: (row) => (
                <div>
                  <p className="font-medium">{row.name}</p>
                  <p className="text-caption text-fg-muted">{entitlementSourceLabel(row.source)}</p>
                </div>
              ),
            },
            {
              header: 'Gói cho phép',
              hideOnMobile: true,
              cell: (row) => (
                <StatusBadge
                  label={row.platformEnabled ? 'Có' : 'Không'}
                  tone={row.platformEnabled ? 'success' : 'neutral'}
                />
              ),
            },
            {
              header: 'Đang dùng',
              cell: (row) => (
                <StatusBadge
                  label={
                    row.operationalEnabled
                      ? 'Đang hoạt động'
                      : row.tenantEnabled
                        ? 'Chưa hoạt động'
                        : 'Đã tắt'
                  }
                  tone={
                    row.operationalEnabled ? 'success' : row.tenantEnabled ? 'warning' : 'neutral'
                  }
                />
              ),
            },
            {
              header: 'Thao tác',
              align: 'right',
              cell: (row) =>
                row.source === 'BASIC' ? (
                  <span className="text-caption text-fg-muted">Có sẵn</span>
                ) : row.tenantEnabled ? (
                  <Button
                    variant="ghost"
                    disabled={action.pending}
                    onClick={() => void toggle(row)}
                  >
                    Tắt
                  </Button>
                ) : (
                  <Button
                    variant="ghost"
                    disabled={action.pending || !row.platformEnabled}
                    title={
                      row.platformEnabled ? undefined : 'Gói hiện tại không bao gồm tính năng này'
                    }
                    onClick={() => void toggle(row)}
                  >
                    Bật
                  </Button>
                ),
            },
          ]}
        />
      )}
      <p className="text-caption text-fg-muted">
        Đánh giá lúc {formatDateTime(settings.data.evaluatedAt)}
      </p>
    </div>
  );
}

function GeneralSettings({ tenantId }: { tenantId: string }) {
  const canEdit = useTenantPermission('TENANT_SETTING_UPDATE');
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.tenantSettings(tenantId, signal),
    [tenantId],
  );
  const settings = useAsyncResource(loader);
  const action = useResourceAction(settings.reload);
  const [key, setKey] = useState('');
  const [value, setValue] = useState('');
  const [type, setType] = useState<TenantSettingValueType>('STRING');
  const [errors, setErrors] = useState<{ key?: string; value?: string }>({});

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canEdit) return;
    const next = validateSetting(key, value, type);
    setErrors(next);
    if (next.key || next.value) return;
    const result = await action.execute(
      (signal) =>
        platformApi.upsertTenantSetting(tenantId, key.trim(), { value, valueType: type }, signal),
      { success: 'Đã lưu cấu hình.', errors: WORKSPACE_ERRORS },
    );
    if (result) {
      setKey('');
      setValue('');
    }
  }

  function edit(setting: TenantSetting) {
    setKey(setting.settingKey);
    setValue(setting.settingValue);
    setType(setting.valueType);
    setErrors({});
  }

  return (
    <div className="flex flex-col gap-5">
      <ActionFeedbackAlert feedback={action.feedback} />
      {settings.status === 'error' && !settings.data ? (
        <WorkspaceError error={settings.error} onRetry={settings.reload} />
      ) : !settings.data ? (
        <LoadingBlock rows={2} />
      ) : settings.data.length === 0 ? (
        <p className="text-body text-fg-secondary">Chưa có cấu hình nào.</p>
      ) : (
        <DataTable<TenantSetting>
          caption="Cấu hình chung"
          rows={settings.data.filter(
            (item) => !item.settingKey.toLowerCase().startsWith('feature.'),
          )}
          rowKey={(row) => row.tenantSettingId}
          columns={[
            {
              header: 'Khóa',
              cell: (row) => <span className="font-mono text-caption">{row.settingKey}</span>,
            },
            {
              header: 'Giá trị',
              cell: (row) => <span className="break-all">{row.settingValue}</span>,
            },
            {
              header: 'Kiểu',
              hideOnMobile: true,
              cell: (row) => settingValueTypeLabel(row.valueType),
            },
            {
              header: 'Thao tác',
              align: 'right',
              cell: (row) =>
                canEdit ? (
                  <Button variant="ghost" onClick={() => edit(row)}>
                    Sửa
                  </Button>
                ) : null,
            },
          ]}
        />
      )}
      {canEdit ? (
        <form
          noValidate
          onSubmit={handleSubmit}
          className="flex flex-col gap-4 rounded-md border border-border p-4"
        >
          <p className="text-body font-semibold text-fg">Thêm hoặc cập nhật cấu hình</p>
          <div className="grid gap-4 md:grid-cols-2">
            <TextField
              label="Khóa"
              name="settingKey"
              required
              maxLength={120}
              value={key}
              onChange={(event) => setKey(event.target.value)}
              error={errors.key}
            />
            <SelectField
              label="Kiểu giá trị"
              name="settingType"
              options={SETTING_VALUE_TYPES.map((item) => ({
                value: item,
                label: settingValueTypeLabel(item),
              }))}
              value={type}
              onChange={(event) => setType(event.target.value as TenantSettingValueType)}
            />
          </div>
          <TextAreaField
            label="Giá trị"
            name="settingValue"
            required
            rows={2}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            error={errors.value}
          />
          <div>
            <Button type="submit" loading={action.pending}>
              Lưu cấu hình
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}

/** `/association/settings`: feature preferences (within the Platform entitlement) and settings. */
export function TenantSettingsPage() {
  const canConfigure = useTenantPermission('TENANT_FEATURE_CONFIGURE');
  const canReadSettings = useTenantPermission('TENANT_SETTING_READ');
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <PageHeader
        title="Cấu hình hiệp hội"
        description="Bật/tắt tính năng trong phạm vi gói cho phép và quản lý cấu hình chung."
      />
      <WithTenant>
        {(tenantId) => (
          <>
            {canConfigure ? (
              <Panel
                title="Tính năng"
                description="Bạn chỉ có thể bật tính năng mà gói cho phép. Tắt tính năng không thay đổi gói."
              >
                <FeaturePreferences tenantId={tenantId} />
              </Panel>
            ) : null}
            {canReadSettings ? (
              <Panel title="Cấu hình chung">
                <GeneralSettings tenantId={tenantId} />
              </Panel>
            ) : null}
          </>
        )}
      </WithTenant>
    </div>
  );
}
