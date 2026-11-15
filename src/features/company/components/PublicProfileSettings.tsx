import { useState } from 'react';
import { type Row, text } from '@/shared/types/records';
import { Alert, Button, CheckboxField } from '@/shared/ui';

const FIELDS = [
  {
    field: 'description',
    flag: 'publicShowDescription',
    input: 'showDescription',
    label: 'Giới thiệu',
  },
  {
    field: 'foundedDate',
    flag: 'publicShowFoundedDate',
    input: 'showFoundedDate',
    label: 'Ngày thành lập',
  },
  { field: 'email', flag: 'publicShowEmail', input: 'showEmail', label: 'Email doanh nghiệp' },
  {
    field: 'phone',
    flag: 'publicShowPhone',
    input: 'showPhone',
    label: 'Số điện thoại doanh nghiệp',
  },
  {
    field: 'address',
    flag: 'publicShowAddress',
    input: 'showAddress',
    label: 'Địa chỉ doanh nghiệp',
  },
] as const;

export function PublicProfileSettings({
  company,
  writable,
  onSave,
  onPreview,
}: {
  company: Row;
  writable: boolean;
  onSave: (values: Row) => Promise<boolean>;
  onPreview: () => void;
}) {
  const initial: Record<string, boolean> = {
    ...Object.fromEntries(
      FIELDS.map(({ field, flag, input }) => [
        input,
        !!text(company, field) && company[flag] === true,
      ]),
    ),
    showRepresentative: company.publicShowRepresentative === true,
  };
  const [values, setValues] = useState(initial);
  const [saved, setSaved] = useState(false);
  const changed =
    FIELDS.some(({ input }) => values[input] !== initial[input]) ||
    values.showRepresentative !== initial.showRepresentative;
  return (
    <form
      className="biz-public-settings space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (!writable || !changed) return;
        setSaved(false);
        void onSave(values).then((success) => {
          if (success) setSaved(true);
        });
      }}
    >
      <Alert>
        Tên doanh nghiệp và ngành nghề luôn hiển thị để nhận diện. Chọn thêm những thông tin bạn
        đồng ý công khai cho khách chưa đăng nhập.
      </Alert>
      <div className="biz-public-options grid gap-3 sm:grid-cols-2">
        {FIELDS.map(({ field, input, label }) => {
          const value = text(company, field);
          return (
            <div key={field} className="biz-public-option rounded-2xl border border-border p-4">
              <CheckboxField
                label={`Công khai ${label.toLocaleLowerCase('vi-VN')}`}
                checked={values[input] ?? false}
                disabled={!writable || !value}
                onChange={(checked) => {
                  setValues({ ...values, [input]: checked });
                  setSaved(false);
                }}
                description={
                  !value ? (
                    'Chưa có dữ liệu. Cập nhật thông tin doanh nghiệp trước khi bật.'
                  ) : field === 'foundedDate' ? (
                    new Date(`${value}T00:00:00+07:00`).toLocaleDateString('vi-VN', {
                      timeZone: 'Asia/Ho_Chi_Minh',
                    })
                  ) : (
                    <span className="break-words whitespace-pre-wrap">{value}</span>
                  )
                }
              />
            </div>
          );
        })}
      </div>
      <CheckboxField
        label="Công khai tên người đại diện trên nền tảng"
        checked={values.showRepresentative ?? false}
        disabled={!writable}
        onChange={(checked) => {
          setValues({ ...values, showRepresentative: checked });
          setSaved(false);
        }}
        description="Chỉ hiện tên tài khoản đang đại diện doanh nghiệp do IAM xác nhận. Không công khai email hay số điện thoại tài khoản; đây không phải xác nhận đại diện pháp luật."
      />
      <p className="text-body text-fg-secondary">
        Mã số thuế, tên pháp lý, email/số điện thoại tài khoản, giấy tờ và lịch sử xét duyệt luôn
        được giữ riêng tư. Thiết lập này không thay đổi quyền SA hoặc hiệp hội xem hồ sơ theo nghiệp
        vụ.
      </p>
      {changed ? (
        <p role="status" className="text-caption text-fg-secondary">
          Bạn có thay đổi chưa lưu. Bản xem trước dùng thiết lập đã lưu.
        </p>
      ) : null}
      {saved ? <Alert tone="success">Đã lưu thiết lập công khai.</Alert> : null}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={!writable || !changed}>
          Lưu thiết lập
        </Button>
        <Button
          variant="outline"
          disabled={company.status !== 'ACTIVE' || changed || !writable}
          onClick={onPreview}
        >
          Xem trước thông tin đã lưu
        </Button>
      </div>
    </form>
  );
}
