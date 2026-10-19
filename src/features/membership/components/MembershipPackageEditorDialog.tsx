import { isSupportedPaymentAmount } from '@/features/payment/model/paymentAttempt';
import { useState, useId, type ReactNode } from 'react';
import { Alert, Button, FormDialog, TextField, TextAreaField, Icon } from '@/shared/ui';
import { formatMoney } from '@/shared/utils/formatMoney';
import { rows, text, type Row } from '@/shared/types/records';
import type { BenefitDefinition, BenefitLimit } from '../model/benefitContracts';

interface BenefitChoice {
  included: boolean;
  unlimited: boolean;
  limit: string;
}

export interface MembershipPackageEditorDialogProps {
  open: boolean;
  editing: Row | null | undefined; // null = new, Row = edit, undefined = closed
  definitions: BenefitDefinition[];
  busy?: boolean;
  feedback?: ReactNode;
  onClose: () => void;
  onSave: (data: Row) => Promise<void> | void;
}

function slugifyCode(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // remove diacritics
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function MembershipPackageEditorDialog({
  open,
  editing,
  definitions,
  busy = false,
  feedback,
  onClose,
  onSave,
}: MembershipPackageEditorDialogProps) {
  const isEdit = Boolean(editing);
  const formId = useId();

  // Basic Info state
  const [name, setName] = useState(() => (editing ? text(editing, 'name') : ''));
  const [code, setCode] = useState(() => (editing ? text(editing, 'code') : ''));
  const [isCodeAuto, setIsCodeAuto] = useState(() => !editing);
  const [description, setDescription] = useState(() =>
    editing ? (editing.description ? String(editing.description) : '') : '',
  );
  const [price, setPrice] = useState(() => (editing ? String(editing.price ?? '') : ''));
  const [billingCycle, setBillingCycle] = useState<'MONTHLY' | 'YEARLY'>(() =>
    editing?.billingCycle === 'MONTHLY' ? 'MONTHLY' : 'YEARLY',
  );

  // Benefits state
  const [benefitChoices, setBenefitChoices] = useState<Record<string, BenefitChoice>>(() => {
    const existingLimits = rows(editing?.benefitLimits ?? []) as unknown as BenefitLimit[];
    const map: Record<string, BenefitChoice> = {};

    definitions.forEach((def) => {
      const existing = existingLimits.find((l) => l.benefitCode === def.code);
      if (existing) {
        map[def.code] = {
          included: existing.included === true,
          unlimited: existing.limitValue === null,
          limit: existing.limitValue == null ? '' : String(existing.limitValue),
        };
      } else {
        // Defaults when creating new
        const isUnlimited = def.defaultWhenUnset === 'UNLIMITED';
        map[def.code] = {
          included: isUnlimited,
          unlimited: true,
          limit: '',
        };
      }
    });

    return map;
  });

  const [validationError, setValidationError] = useState<string>();

  // Handlers
  const handleNameChange = (val: string) => {
    setName(val);
    if (isCodeAuto && !isEdit) {
      setCode(slugifyCode(val));
    }
  };

  const handleCodeChange = (val: string) => {
    setIsCodeAuto(false);
    setCode(val.toUpperCase().replace(/\s+/g, '-'));
  };

  const numericPrice = Number(price);
  const isPriceValid = isSupportedPaymentAmount(numericPrice);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      setValidationError('Vui lòng nhập tên gói hội viên.');
      return;
    }
    if (!code.trim()) {
      setValidationError('Vui lòng nhập mã gói hội viên.');
      return;
    }
    if (!price || !isPriceValid) {
      setValidationError('Giá gói phải là số nguyên từ 1.000 đến 50.000.000 đồng.');
      return;
    }

    // Validate benefit limits
    for (const def of definitions) {
      const choice = benefitChoices[def.code];
      if (choice?.included && !choice.unlimited) {
        const val = Number(choice.limit);
        if (choice.limit.trim() === '' || isNaN(val) || !Number.isSafeInteger(val) || val < 0) {
          setValidationError(`Hạn mức của "${def.name}" phải là số nguyên không âm hợp lệ.`);
          return;
        }
      }
    }

    setValidationError(undefined);

    const benefitLimits = definitions.map((def) => {
      const choice = benefitChoices[def.code] ?? {
        included: def.defaultWhenUnset === 'UNLIMITED',
        unlimited: true,
        limit: '',
      };
      return {
        benefitCode: def.code,
        included: choice.included,
        limitValue: !choice.included || choice.unlimited ? null : Number(choice.limit),
      };
    });

    const payload: Row = {
      code: code.trim(),
      name: name.trim(),
      description: description.trim() || null,
      price: numericPrice,
      billingCycle,
      benefitLimits,
    };

    await onSave(payload);
  };

  return (
    <FormDialog
      open={open}
      title={
        isEdit && editing ? `Sửa gói hội viên: ${text(editing, 'name')}` : 'Tạo gói hội viên mới'
      }
      description="Thiết lập biểu phí, chu kỳ thanh toán và các quyền lợi đặc quyền của gói hội viên."
      busy={busy}
      onClose={onClose}
    >
      <form id={formId} noValidate onSubmit={handleSubmit} className="flex flex-col gap-6">
        {feedback}
        {validationError ? <Alert tone="danger">{validationError}</Alert> : null}

        {/* SECTION 1: THÔNG TIN GÓI */}
        <div className="rounded-xl border border-border bg-subtle/50 p-4 sm:p-5">
          <h3 className="mb-4 flex items-center gap-2 text-h4 font-semibold text-fg">
            <Icon name="payments" className="h-5 w-5 text-primary" />
            1. Thông tin chung
          </h3>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <TextField
                label="Tên gói hội viên"
                required
                placeholder="Ví dụ: Hội viên Tiêu chuẩn, Hội viên Vàng, VIP..."
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                hint="Tên hiển thị công khai để doanh nghiệp lựa chọn khi gia nhập."
              />
            </div>

            <div>
              <TextField
                label="Mã gói (Code)"
                required
                placeholder="Ví dụ: HOIVIEN-GOLD"
                value={code}
                disabled={isEdit}
                onChange={(e) => handleCodeChange(e.target.value)}
                hint={
                  isEdit
                    ? 'Mã gói không thể thay đổi sau khi tạo.'
                    : 'Tự động tạo từ tên gói hoặc tự nhập.'
                }
              />
            </div>

            <div>
              <label className="mb-1 block text-body font-medium text-fg">
                Chu kỳ thu phí <span className="text-danger">*</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isEdit}
                  onClick={() => setBillingCycle('YEARLY')}
                  className={`flex flex-col items-center justify-center rounded-lg border p-2.5 text-center text-body transition-colors ${
                    billingCycle === 'YEARLY'
                      ? 'border-primary bg-primary/10 font-semibold text-primary shadow-sm'
                      : 'border-border bg-surface text-fg-secondary hover:bg-subtle'
                  } ${isEdit ? 'cursor-not-allowed opacity-75' : ''}`}
                >
                  <span>Theo năm</span>
                  <span className="text-caption text-fg-muted font-normal">(12 tháng / kỳ)</span>
                </button>
                <button
                  type="button"
                  disabled={isEdit}
                  onClick={() => setBillingCycle('MONTHLY')}
                  className={`flex flex-col items-center justify-center rounded-lg border p-2.5 text-center text-body transition-colors ${
                    billingCycle === 'MONTHLY'
                      ? 'border-primary bg-primary/10 font-semibold text-primary shadow-sm'
                      : 'border-border bg-surface text-fg-secondary hover:bg-subtle'
                  } ${isEdit ? 'cursor-not-allowed opacity-75' : ''}`}
                >
                  <span>Theo tháng</span>
                  <span className="text-caption text-fg-muted font-normal">(Từng tháng một)</span>
                </button>
              </div>
              {isEdit ? (
                <p className="mt-1 text-caption text-fg-muted">
                  Chu kỳ được cố định sau khi phát hành để đảm bảo kỳ hội viên đã đăng ký.
                </p>
              ) : null}
            </div>

            <div className="sm:col-span-2">
              <TextField
                label="Phí hội viên mỗi kỳ (VNĐ)"
                required
                type="number"
                min={1000}
                max={50000000}
                step={1}
                placeholder="Nhập số tiền phí, ví dụ: 10000000"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                hint="Phí mỗi chu kỳ; số nguyên từ 1.000 đến 50.000.000 đồng."
              />
              {isPriceValid ? (
                <div className="mt-2 rounded-lg bg-primary/10 border border-primary/20 px-3 py-2 text-body font-medium text-primary">
                  👉 Mức phí niêm yết: <strong>{formatMoney(numericPrice)} VNĐ</strong> /{' '}
                  {billingCycle === 'YEARLY' ? 'năm' : 'tháng'}
                </div>
              ) : null}
            </div>

            <div className="sm:col-span-2">
              <TextAreaField
                label="Mô tả gói hội viên"
                rows={3}
                placeholder="Mô tả mục tiêu, đối tượng doanh nghiệp phù hợp hoặc các điểm nổi bật của gói này..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* SECTION 2: QUYỀN LỢI & HẠN MỨC */}
        <div className="rounded-xl border border-border bg-subtle/50 p-4 sm:p-5">
          <div className="mb-4">
            <h3 className="flex items-center gap-2 text-h4 font-semibold text-fg">
              <Icon name="shield" className="h-5 w-5 text-primary" />
              2. Quyền lợi & Hạn mức của gói
            </h3>
            <p className="mt-1 text-caption text-fg-secondary">
              Tích chọn các quyền lợi doanh nghiệp được hưởng khi mua gói. Với mỗi quyền lợi, bạn có
              thể thiết lập không giới hạn hoặc chỉ định số lượng tối đa mỗi kỳ.
            </p>
          </div>

          {definitions.length === 0 ? (
            <Alert>Hệ thống hiện chưa có danh mục quyền lợi nào được định nghĩa.</Alert>
          ) : (
            <div className="flex flex-col gap-3">
              {definitions.map((def) => {
                const choice = benefitChoices[def.code] ?? {
                  included: def.defaultWhenUnset === 'UNLIMITED',
                  unlimited: true,
                  limit: '',
                };
                const isOffered = def.status === 'ACTIVE';

                return (
                  <div
                    key={def.code}
                    className={`rounded-lg border p-3.5 transition-all ${
                      choice.included
                        ? 'border-primary/40 bg-surface shadow-xs'
                        : 'border-border bg-surface/60 opacity-80'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <label className="flex items-start gap-3 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          className="mt-1 h-4 w-4 rounded border-border text-primary focus:ring-primary"
                          checked={choice.included}
                          disabled={!isOffered || busy}
                          onChange={(e) => {
                            setBenefitChoices((prev) => ({
                              ...prev,
                              [def.code]: { ...choice, included: e.target.checked },
                            }));
                          }}
                        />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-fg">{def.name}</span>
                            <span className="rounded bg-subtle px-1.5 py-0.5 text-xs text-fg-secondary font-mono">
                              Đơn vị: {def.unit}
                            </span>
                          </div>
                          {def.description ? (
                            <p className="mt-0.5 text-caption text-fg-secondary">
                              {def.description}
                            </p>
                          ) : null}
                          {!isOffered ? (
                            <p className="mt-1 text-caption text-warning font-medium">
                              ⚠️ Quyền lợi này đã ngừng mở rộng từ catalog hệ thống.
                            </p>
                          ) : null}
                        </div>
                      </label>
                    </div>

                    {choice.included ? (
                      <div className="mt-3 ml-7 flex flex-wrap items-center gap-4 border-t border-border/60 pt-3">
                        <span className="text-caption font-semibold text-fg-secondary">
                          Hạn mức kỳ:
                        </span>
                        <label className="flex items-center gap-1.5 text-body text-fg cursor-pointer">
                          <input
                            type="radio"
                            name={`limit-mode-${def.code}`}
                            checked={choice.unlimited}
                            disabled={!isOffered || busy}
                            onChange={() => {
                              setBenefitChoices((prev) => ({
                                ...prev,
                                [def.code]: { ...choice, unlimited: true, limit: '' },
                              }));
                            }}
                          />
                          <span>Không giới hạn</span>
                        </label>

                        <label className="flex items-center gap-1.5 text-body text-fg cursor-pointer">
                          <input
                            type="radio"
                            name={`limit-mode-${def.code}`}
                            checked={!choice.unlimited}
                            disabled={!isOffered || busy}
                            onChange={() => {
                              setBenefitChoices((prev) => ({
                                ...prev,
                                [def.code]: {
                                  ...choice,
                                  unlimited: false,
                                  limit: choice.limit || '10',
                                },
                              }));
                            }}
                          />
                          <span>Giới hạn số lượng</span>
                        </label>

                        {!choice.unlimited ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              aria-label={`Hạn mức ${def.name}`}
                              min="0"
                              step="1"
                              disabled={!isOffered || busy}
                              placeholder="Nhập số"
                              value={choice.limit}
                              onChange={(e) => {
                                setBenefitChoices((prev) => ({
                                  ...prev,
                                  [def.code]: { ...choice, limit: e.target.value },
                                }));
                              }}
                              className="w-24 rounded-md border border-border bg-surface px-2.5 py-1 text-body text-fg focus:border-primary focus:outline-hidden focus:ring-1 focus:ring-primary"
                            />
                            <span className="text-body text-fg-muted">
                              {def.unit} / {billingCycle === 'YEARLY' ? 'năm' : 'tháng'}
                            </span>
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* DIALOG FOOTER */}
        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          <Button variant="ghost" disabled={busy} onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" loading={busy} disabled={busy}>
            {isEdit ? 'Lưu thay đổi' : 'Tạo gói hội viên'}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
