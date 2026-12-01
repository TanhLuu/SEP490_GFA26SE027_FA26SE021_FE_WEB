import { writeFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { buildXlsx } from '@/shared/utils/xlsxWorkbook';

test('An invoice workbook is a valid ZIP with the sheet, Vietnamese text and numbers', async () => {
  const blob = buildXlsx({
    name: 'Hóa đơn thu phí',
    heading: [['Hóa đơn thu phí'], ['Trạng thái', 'Tất cả']],
    columns: ['Số hóa đơn', 'Doanh nghiệp', 'Tổng tiền (VND)'],
    rows: [
      ['INV-1', 'Công ty <A> & B', 7000],
      ['INV-2', 'Ký tự\u0007lạ', 1500000],
    ],
  });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const out = process.env.XLSX_OUT;
  if (out) writeFileSync(out, bytes);
  expect([...bytes.slice(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04]);
  const content = new TextDecoder().decode(bytes);
  expect(content).toContain('xl/worksheets/sheet1.xml');
  expect(content).toContain('Công ty &lt;A&gt; &amp; B');
  expect(content).toContain('<v>1500000</v>');
  expect(content).not.toContain('\u0007');
});
