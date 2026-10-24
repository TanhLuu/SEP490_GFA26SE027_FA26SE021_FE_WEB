import { isSupportedPaymentAmount } from '@/features/payment/model/paymentAttempt';
import { useState, useId, type ReactNode } from 'react';
import { Alert, Button, FormDialog, TextField, TextAreaField, Icon } from '@/shared/ui';
import { formatMoney } from '@/shared/utils/formatMoney';
import { text, type Row } from '@/shared/types/records';
import {
  PACKAGE_ALLOWANCE_FIELDS,
  hasPackageAllowanceFields,
  type AllowanceField,
} from '../model/packageAllowances';

export interface MembershipPackageEditorDialogProps {
  open: boolean;
  editing: Row | null | undefined; // null = new, Row = edit, undefined = closed
  definitions: AllowanceField[];
  aiQuestionLimit?: number;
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
  aiQuestionLimit,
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

  const [allowances, setAllowances] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      PACKAGE_ALLOWANCE_FIELDS.map((field) => [
        field,
        editing?.[field] == null ? '' : String(editing[field]),
      ]),
    ),
  );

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

    if (!hasPackageAllowanceFields(definitions)) {
      setValidationError('Chưa tải đủ thông tin hạn mức. Vui lòng tải lại trước khi lưu.');
      return;
    }
    for (const def of definitions) {
      const value = allowances[def.fieldName]?.trim() ?? '';
      if (value !== '' && (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)))) {
        setValidationError(`Hạn mức của "${def.name}" phải là số nguyên không âm hợp lệ.`);
        return;
      }
      if (
        def.fieldName === 'aiQuestionsPerMonth' &&
        value !== '' &&
        aiQuestionLimit !== undefined &&
        Number(value) > aiQuestionLimit
      ) {
        setValidationError(
          `Hạn mức câu hỏi AI không được vượt ${aiQuestionLimit} câu hỏi mỗi hội viên/tháng của gói hiệp hội.`,
        );
        return;
      }
    }
    setValidationError(undefined);
    const limits = Object.fromEntries(
      PACKAGE_ALLOWANCE_FIELDS.map((field) => [
        field,
        allowances[field]?.trim() ? Number(allowances[field]) : null,
      ]),
    );

    const payload: Row = {
      code: code.trim(),
      name: name.trim(),
      description: description.trim() || null,
      price: numericPrice,
      billingCycle,
      ...limits,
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

        <div className="rounded-xl border border-border bg-subtle/50 p-4 sm:p-5">
          <div className="mb-4">
            <h3 className="flex items-center gap-2 text-h4 font-semibold text-fg">
              <Icon name="shield" className="h-5 w-5 text-primary" />
              2. Quyền lợi & Hạn mức của gói
            </h3>
            <p className="mt-1 text-caption text-fg-secondary">
              Nhập 0 để tắt quyền lợi. Hạn mức theo tháng được đặt lại theo tháng dương lịch, độc
              lập chu kỳ thu phí tháng/năm.
            </p>
          </div>
          {!hasPackageAllowanceFields(definitions) ? (
            <Alert>Chưa tải đủ thông tin hạn mức. Vui lòng tải lại trước khi lưu.</Alert>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {definitions.map((def) => (
                <div
                  key={def.fieldName}
                  className="rounded-lg border border-border bg-surface p-3.5"
                >
                  <TextField
                    label={`Hạn mức ${def.name}`}
                    type="number"
                    min={0}
                    max={
                      def.fieldName === 'aiQuestionsPerMonth'
                        ? aiQuestionLimit
                        : Number.MAX_SAFE_INTEGER
                    }
                    step={1}
                    disabled={busy}
                    value={allowances[def.fieldName] ?? ''}
                    onChange={(e) =>
                      setAllowances((previous) => ({
                        ...previous,
                        [def.fieldName]: e.target.value,
                      }))
                    }
                    hint={def.hint}
                  />
                  <p className="mt-2 text-caption text-fg-secondary">{def.description}</p>
                  <p className="mt-1 text-caption text-fg-muted">Đơn vị: {def.unit}</p>
                  {def.fieldName === 'aiQuestionsPerMonth' && aiQuestionLimit !== undefined ? (
                    <p className="mt-1 text-caption text-primary">
                      Trần gói hiệp hội: {aiQuestionLimit} câu hỏi/hội viên/tháng.
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* DIALOG FOOTER */}
        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          <Button variant="ghost" disabled={busy} onClick={onClose}>
            Hủy
          </Button>
          <Button
            type="submit"
            loading={busy}
            disabled={busy || !hasPackageAllowanceFields(definitions)}
          >
            {isEdit ? 'Lưu thay đổi' : 'Tạo gói hội viên'}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
