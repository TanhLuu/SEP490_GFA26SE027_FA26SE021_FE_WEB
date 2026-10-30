import { useResource } from '@/shared/hooks/useResource';
import { isSupportedPaymentAmount } from '@/features/payment/model/paymentAttempt';
import { useState, useId, type ReactNode } from 'react';
import { Alert, Button, FormDialog, TextField, TextAreaField, Icon } from '@/shared/ui';
import { formatMoney } from '@/shared/utils/formatMoney';
import { text, type Row } from '@/shared/types/records';
import type { AllowanceField } from '../model/allowanceContracts';

export interface MembershipPackageEditorDialogProps {
  tenantId: string;
  open: boolean;
  editing: Row | null | undefined; // null = new, Row = edit, undefined = closed
  fields: AllowanceField[];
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
  tenantId,
  open,
  editing,
  fields,
  busy = false,
  feedback,
  onClose,
  onSave,
}: MembershipPackageEditorDialogProps) {
  const cap = useResource<{ maxQuestionsPerMemberMonth: number }>(
    `/company-membership/api/association/tenants/${encodeURIComponent(tenantId)}/ai-question-limit`,
  );
  const maximum = cap.data?.maxQuestionsPerMemberMonth;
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

  const [limits, setLimits] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      fields.map((field) => [
        field.fieldName,
        editing?.[field.fieldName] == null ? '' : String(editing[field.fieldName]),
      ]),
    ),
  );

  const [validationError, setValidationError] = useState<string>();
  // Metadata can arrive after the dialog opens; never turn saved limits into blank values.
  const limitText = (fieldName: string) =>
    limits[fieldName] ?? (editing?.[fieldName] == null ? '' : String(editing[fieldName]));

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

    if (!fields.length || maximum === undefined) {
      setValidationError('Chưa tải được cấu hình hạn mức. Vui lòng thử lại trước khi lưu.');
      return;
    }
    const allowances: Row = {};
    for (const field of fields) {
      const raw = limitText(field.fieldName).trim();
      const value = raw === '' ? null : Number(raw);
      if (value !== null && (!Number.isSafeInteger(value) || value < 0)) {
        setValidationError(`${field.name}: nhập số nguyên không âm hoặc để trống.`);
        return;
      }
      if (field.fieldName === 'aiQuestionsPerMonth' && value !== null && value > maximum) {
        setValidationError(`Lượt hỏi AI không được vượt ${maximum} theo gói của hiệp hội.`);
        return;
      }
      allowances[field.fieldName] = value;
    }
    setValidationError(undefined);

    const payload: Row = {
      code: code.trim(),
      name: name.trim(),
      description: description.trim() || null,
      price: numericPrice,
      billingCycle,
      ...allowances,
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

        <div className="space-y-4 rounded-xl border border-border bg-subtle/50 p-4 sm:p-5">
          <h3 className="text-h4 font-semibold text-fg">Hạn mức sử dụng</h3>
          <p className="text-caption text-fg-secondary">
            Hạn mức theo tháng không thay đổi khi gói thu phí theo năm.
          </p>
          {!fields.length ? (
            <Alert>Chưa tải được cấu hình hạn mức. Vui lòng đóng và mở lại sau.</Alert>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2">
            {fields.map((field) => (
              <TextField
                key={field.fieldName}
                label={field.name}
                type="number"
                min={0}
                step={1}
                value={limitText(field.fieldName)}
                disabled={busy}
                hint={`${field.description} ${field.hint}${field.fieldName === 'aiQuestionsPerMonth' ? (maximum === undefined ? ' Đang kiểm tra hạn mức SaaS…' : ` Tối đa ${maximum} theo gói của hiệp hội.`) : ''}`}
                onChange={(event) =>
                  setLimits((previous) => ({ ...previous, [field.fieldName]: event.target.value }))
                }
              />
            ))}
          </div>
        </div>

        {/* DIALOG FOOTER */}
        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          <Button variant="ghost" disabled={busy} onClick={onClose}>
            Hủy
          </Button>
          <Button
            type="submit"
            loading={busy}
            disabled={busy || !fields.length || maximum === undefined}
          >
            {isEdit ? 'Lưu thay đổi' : 'Tạo gói hội viên'}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
